/** @format */

/* 导出 Word（.docx）：使用 html-to-docx 浏览器构建，把预览正文转换为 Word / WPS / LibreOffice 均可打开的标准 docx。
   vendor/html-to-docx.js 由 node_modules/html-to-docx/dist/index.browser.mjs 经 esbuild 降级到 ES2018 生成，
   以适配项目使用的 webpack 4；运行时按需动态加载，不占用首屏体积。 */

import {
  getPreviewReset,
  getDocumentTitle,
  makeFilename,
  prepareContent,
  downloadBlob
} from './exportHtml'
import { getActiveDocumentContent } from './documents'
import { latexToMathMl, mathMlToOmmlContent } from './ommlConverter'
import { mathPlaceholder, injectOmmlIntoDocx } from './docxMathInject'
import { injectDocxStyles } from './docxStyleInject'
import { extractChartSpecs, buildDataTableHtml } from './chartDataTable'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** A4 纵向页面与 Word 默认页边距（单位 TWIP：1cm ≈ 567） */
const DOC_OPTIONS = {
  orientation: 'portrait',
  pageSize: { width: 11906, height: 16838 },
  margins: {
    top: 1440,
    right: 1800,
    bottom: 1440,
    left: 1800,
    header: 851,
    footer: 992,
    gutter: 0
  },
  font: 'SimSun',
  fontSize: 24,
  table: { row: { cantSplit: true, repeatTableHeader: true } },
  footer: true,
  pageNumber: true,
  lang: 'zh-CN'
}

/** 把 rgb / rgba 转成 Word 可识别的十六进制色值；透明或半透明底色按白底混合 */
function toHexColor(value) {
  if (!value) return ''
  const text = String(value).trim()
  const rgba = text.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/i
  )
  if (rgba) {
    const alpha = rgba[4] === undefined ? 1 : Number(rgba[4])
    if (alpha <= 0.01) return ''
    const blend = channel => Math.round(Number(channel) * alpha + 255 * (1 - alpha))
    return [blend(rgba[1]), blend(rgba[2]), blend(rgba[3])]
      .map(n => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  }
  const hex = text.match(/^#([0-9a-f]{6})$/i)
  return hex ? hex[1].toUpperCase() : ''
}

/** Word 不识别网页自定义字体栈，按 danya 主题映射到系统内置的对应字体 */
function pickWordFont(el) {
  if (/^H[1-6]$/.test(el.tagName)) return 'SimHei'
  if (el.tagName === 'PRE' || el.tagName === 'CODE' || el.closest('pre')) return 'Consolas'
  if (el.tagName === 'STRONG' || el.tagName === 'B') return 'SimHei'
  return 'SimSun'
}

/**
 * html-to-docx 只解析元素的内联 style，不计算 CSS 类样式。
 * 这里按实际预览的 computed style 回填字体、字号、行距、颜色、底色与段间距，
 * 让导出的 Word 与 Markdown 预览保持一致。
 */
function applyPreviewStyles(source, target) {
  const walk = (orig, copy) => {
    if (orig.nodeType === 1 && copy.nodeType === 1) {
      const cs = window.getComputedStyle(orig)
      const props = []
      const size = parseFloat(cs.fontSize)
      const line = parseFloat(cs.lineHeight)

      props.push(`font-family:${pickWordFont(orig)}`)
      if (size > 0) props.push(`font-size:${size}px`)
      if (line > 0 && size > 0) props.push(`line-height:${(line / size).toFixed(3)}`)

      const color = toHexColor(cs.color)
      if (color) props.push(`color:#${color}`)
      const bg = toHexColor(cs.backgroundColor)
      if (bg) props.push(`background-color:#${bg}`)

      if (['left', 'right', 'center', 'justify'].includes(cs.textAlign)) {
        props.push(`text-align:${cs.textAlign}`)
      }
      if (parseFloat(cs.fontWeight) >= 600 || cs.fontWeight === 'bold') {
        props.push('font-weight:bold')
      }
      if (copy.tagName === 'P') {
        const mb = parseFloat(cs.marginBottom)
        if (mb > 0) props.push(`margin-bottom:${mb}px`)
      }
      if (orig.tagName !== 'TABLE') {
        const ml = parseFloat(cs.marginLeft)
        const mr = parseFloat(cs.marginRight)
        if (ml > 0 && ml < 120) props.push(`margin-left:${ml}px`)
        if (mr > 0 && mr < 120) props.push(`margin-right:${mr}px`)
      }
      copy.setAttribute('style', props.join(';'))
    }
    const from = orig.childNodes
    const to = copy.childNodes
    const count = Math.min(from.length, to.length)
    for (let i = 0; i < count; i += 1) walk(from[i], to[i])
  }
  walk(source, target)
}

/** Word 边框线宽单位为 1/8 磅（1px ≈ 0.75pt），缩进单位为 twip（1px = 15twip） */
function pxToBorderSize(px) {
  if (!(px > 0)) return 0
  return Math.max(2, Math.round(px * 6))
}
function pxToTwips(px) {
  return Math.max(0, Math.round(px * 15))
}

/**
 * 从预览 DOM 与导出克隆收集 Word 需要补写的排版信息：
 * 顶层正文段落首行缩进、一级标题下划线、引用块与提示栏左侧色条、三线表线宽。
 * html-to-docx 不支持 text-indent 与段落边框，这里记录后在 document.xml 中注入。
 */
function collectDocxSpec(reset, box) {
  const spec = { items: [] }
  const skipSel = '.vditor-copy, .vditor-preview__action, .vditor-toc, .vditor-copy__svg'
  const origChildren = Array.from(reset.children)
  const boxChildren = Array.from(box.children)
  let bi = 0
  for (let oi = 0; oi < origChildren.length && bi < boxChildren.length; oi++) {
    const orig = origChildren[oi]
    if (orig.matches(skipSel)) continue
    const boxEl = boxChildren[bi]
    bi += 1
    const text = (boxEl.textContent || '').replace(/\s+/g, '')
    if (!text) continue
    const cs = window.getComputedStyle(orig)
    if (orig.tagName === 'P') {
      const indent = parseFloat(cs.textIndent) || 0
      if (indent > 0) spec.items.push({ text, firstLine: pxToTwips(indent) })
    } else if (orig.tagName === 'BLOCKQUOTE') {
      const blw = parseFloat(cs.borderLeftWidth) || 0
      if (blw > 0) {
        spec.items.push({
          prefix: text.slice(0, 24),
          borderLeft: { sz: pxToBorderSize(blw), color: toHexColor(cs.borderLeftColor) || '2E8B74' }
        })
      }
    }
  }
  const h1 = reset.querySelector('h1')
  if (h1) {
    const cs = window.getComputedStyle(h1)
    const w = parseFloat(cs.borderBottomWidth) || 0
    if (w > 0) {
      spec.headingBorder = { sz: pxToBorderSize(w), color: toHexColor(cs.borderBottomColor) || 'B0D3CA' }
    }
  }
  const table = reset.querySelector('table')
  if (table) {
    const th = table.querySelector('thead th') || table.querySelector('th')
    const td = table.querySelector('tbody td') || table.querySelector('td')
    const rows = table.querySelectorAll('tbody tr')
    const lastTd = rows.length ? rows[rows.length - 1].querySelector('td') : td
    const thCs = th ? window.getComputedStyle(th) : null
    const tdCs = td ? window.getComputedStyle(td) : null
    const lastCs = lastTd ? window.getComputedStyle(lastTd) : tdCs
    if (thCs) {
      spec.table = {
        top: pxToBorderSize(parseFloat(thCs.borderTopWidth) || 0),
        headerBottom: pxToBorderSize(parseFloat(thCs.borderBottomWidth) || 0),
        bottom: pxToBorderSize(parseFloat((lastCs || thCs).borderBottomWidth) || 0),
        color: toHexColor(thCs.borderTopColor) || '33383D'
      }
    }
  }
  return spec
}

/** 把 Vditor 的按行包裹 span 还原成带 br 的纯代码行，保证 Word 中逐行换行 */
function normalizeCodeLines(box) {
  box.querySelectorAll('pre').forEach(pre => {
    pre.removeAttribute('style')
    pre.querySelectorAll('code').forEach(code => {
      code.removeAttribute('style')
      code.querySelectorAll('.vditor-code-line').forEach(line => {
        const br = document.createElement('br')
        line.parentNode.insertBefore(br, line.nextSibling)
        while (line.firstChild) line.parentNode.insertBefore(line.firstChild, line)
        line.remove()
      })
      const last = code.lastElementChild
      if (last && last.tagName === 'BR') last.remove()
    })
  })
  // html-to-docx 会给 code 标签固定加浅灰高亮，替换为 span 以保留预览中的代码底色
  box.querySelectorAll('code').forEach(code => {
    const span = document.createElement('span')
    Array.from(code.attributes).forEach(attr => {
      if (attr.name !== 'class' || !/language-/.test(attr.value)) {
        span.setAttribute(attr.name, attr.value)
      }
    })
    while (code.firstChild) span.appendChild(code.firstChild)
    code.parentNode.replaceChild(span, code)
  })
}

/** 从 Markdown 源文提取块级 LaTeX 公式（$$...$$ 与 \[...\]），跳过围栏代码块 */
function extractDisplayLatex(markdown) {
  const cleaned = String(markdown || '').replace(/```[\s\S]*?```/g, '')
  const list = []
  const re = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g
  let match = re.exec(cleaned)
  while (match) {
    const latex = (match[1] || match[2] || '').trim()
    if (latex) list.push(latex)
    match = re.exec(cleaned)
  }
  return list
}

/** 将 KaTeX 渲染的公式替换为纯文本占位符，并记录对应的 OMML 内容 */
function replaceMathWithPlaceholders(box, displayLatex) {
  const items = []
  let displayIndex = 0
  box.querySelectorAll('.katex').forEach(katex => {
    const inlineHolder = katex.closest('.vditor-math[data-math]')
    const displayHolder = katex.closest('.katex-display')
    const displayMode = !!displayHolder
    let latex = inlineHolder ? inlineHolder.getAttribute('data-math') : ''
    if (!latex && displayMode) latex = displayLatex[displayIndex] || ''
    if (displayMode) displayIndex += 1
    if (!latex) return
    const mathMl = latexToMathMl(latex, displayMode)
    const ommlContent = mathMl ? mathMlToOmmlContent(mathMl) : ''
    if (!ommlContent) return
    const placeholder = document.createElement('span')
    placeholder.textContent = mathPlaceholder(items.length)
    items.push({ ommlContent, displayMode })
    katex.parentNode.replaceChild(placeholder, katex)
  })
  return items
}

/** 在图表图片下方追加可编辑的数据表（仅 Word 导出使用） */
function appendChartDataTables(box, markdown) {
  const specs = extractChartSpecs(markdown)
  const nodes = Array.from(
    box.querySelectorAll('img[data-export-chart="echarts"], img.vditor-vega-image')
  )
  let specIdx = 0
  nodes.forEach(img => {
    const vegaHolder = img.closest('.vditor-vega')
    const expected =
      img.getAttribute('data-export-chart') === 'echarts'
        ? 'echarts'
        : vegaHolder
        ? vegaHolder.getAttribute('data-vega-mode') || 'vega-lite'
        : 'vega-lite'
    while (specIdx < specs.length && specs[specIdx].type !== expected) specIdx += 1
    if (specIdx >= specs.length) return
    const tableHtml = buildDataTableHtml(expected, specs[specIdx].spec)
    specIdx += 1
    if (!tableHtml || !img.parentNode) return
    const holder = document.createElement('div')
    holder.innerHTML = tableHtml
    const anchor =
      img.parentElement &&
      (img.parentElement.getAttribute('data-export-chart') ||
        img.parentElement.classList.contains('vditor-vega') ||
        /position\s*:\s*relative/i.test(img.parentElement.getAttribute('style') || ''))
        ? img.parentElement
        : img
    anchor.parentNode.insertBefore(holder, anchor.nextSibling)
  })
}

export async function exportWordDocument() {
  const reset = getPreviewReset()
  if (!reset) throw new Error('未找到渲染预览内容')
  const title = getDocumentTitle(reset)
  const markdown = getActiveDocumentContent()

  // 在克隆时回填预览的内联样式，同时由 prepareContent 从原始 canvas 取图，避免图表变黑
  const bodyHtml = await prepareContent(reset, applyPreviewStyles)
  const box = document.createElement('div')
  box.innerHTML = bodyHtml
  normalizeCodeLines(box)
  const ommlItems = replaceMathWithPlaceholders(box, extractDisplayLatex(markdown))
  // 必须在追加图表数据表之前收集，保证克隆子节点与预览顶层节点一一对应
  const docxSpec = collectDocxSpec(reset, box)
  appendChartDataTables(box, markdown)

  const docxModule = await import('@vendor/html-to-docx')
  const HTMLtoDOCX = docxModule.default || docxModule
  const result = await HTMLtoDOCX(box.innerHTML, null, { ...DOC_OPTIONS, title })
  let blob = result instanceof Blob ? result : new Blob([result], { type: DOCX_MIME })
  blob = await injectDocxStyles(blob, docxSpec)
  blob = await injectOmmlIntoDocx(blob, ommlItems)
  const filename = makeFilename(title, 'docx')
  downloadBlob(filename, blob)
  return { filename, size: blob.size }
}
