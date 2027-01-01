/** @format */

import { getExportStyleCss, getTodayStyleCss } from './customStyle'
import { DOC_PAGE_CSS, ensureDocPageStyle } from './docPageStyle'
import { paginateDocument } from './docPaginate'
import { renderVegaInRoot } from './vegaRenderer'
import { renderInfographicInRoot } from './infographicRenderer'

const VDITOR_CONTENT_CSS =
  'https://cdn.jsdmirror.com/npm/vditor@3.4.6/dist/css/content-theme/light.css'
// 必须与项目内打包的 vditor 版本一致：不锁版本会解析到新版 Vditor，重置样式与预览不同
const VDITOR_BASE_CSS = 'https://cdn.jsdmirror.com/npm/vditor@3.4.6/dist/index.css'
const VDITOR_KATEX_CSS = 'https://cdn.jsdmirror.com/npm/vditor@3.4.6/dist/js/katex/katex.min.css'
const VDITOR_HLJS_CSS =
  'https://cdn.jsdmirror.com/npm/vditor@3.4.6/dist/js/highlight.js/styles/github.css'

export function getPreviewReset() {
  const root = document.getElementById('vditor') || document
  return root.querySelector('.vditor-preview > .vditor-reset')
}

function canvasToImg(canvas, cssW, cssH) {
  try {
    const img = document.createElement('img')
    img.src = canvas.toDataURL('image/png')
    img.alt = canvas.getAttribute('aria-label') || '图表'
    // 高分屏下 canvas 位图是 CSS 尺寸的 DPR 倍，必须按 CSS 尺寸标注宽高，
    // 否则导出的图片会放大 DPR 倍并压住下方正文
    const rect = canvas.getBoundingClientRect()
    const width = cssW || Math.round(rect.width || parseFloat(canvas.style.width) || canvas.width)
    const height =
      cssH || Math.round(rect.height || parseFloat(canvas.style.height) || canvas.height)
    if (width > 0 && height > 0) {
      img.setAttribute('width', String(width))
      img.setAttribute('height', String(height))
    }
    img.style.cssText = 'display:block;margin:0 auto;max-width:100%;height:auto;'
    return img
  } catch (e) {
    return null
  }
}

function svgToImg(svg, orig) {
  return new Promise(resolve => {
    try {
      const clone = svg.cloneNode(true)
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')
      const rect = orig ? orig.getBoundingClientRect() : null
      const vb = (clone.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
      let cssW = rect && rect.width > 0 ? Math.round(rect.width) : 0
      let cssH = rect && rect.height > 0 ? Math.round(rect.height) : 0
      if ((!cssW || !cssH) && vb.length === 4) {
        cssW = Math.ceil(vb[2]) || 600
        cssH = Math.ceil(vb[3]) || 300
      }
      if (!cssW || !cssH) {
        cssW = 600
        cssH = 300
      }
      // 百分比宽高在 SVG 数据图中会退化为 300x150，必须写成明确像素值
      let outW = cssW
      let outH = cssH
      if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        // Mermaid 的 foreignObject 文本可能略超 viewBox，四周留出余量避免右缘截断
        const pad = 40
        const scaleX = cssW / vb[2]
        const scaleY = cssH / vb[3]
        clone.setAttribute(
          'viewBox',
          [vb[0] - pad, vb[1] - pad, vb[2] + pad * 2, vb[3] + pad * 2].join(' ')
        )
        outW = Math.round(cssW + pad * 2 * scaleX)
        outH = Math.round(cssH + pad * 2 * scaleY)
      }
      clone.setAttribute('width', String(outW))
      clone.setAttribute('height', String(outH))
      const xml = new XMLSerializer().serializeToString(clone)
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
      const image = new Image()
      image.onload = () => {
        try {
          const dpr = Math.min(2, window.devicePixelRatio || 1)
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(outW * dpr)
          canvas.height = Math.round(outH * dpr)
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
          resolve(canvasToImg(canvas, outW, outH))
        } catch (e) {
          resolve(null)
        }
      }
      image.onerror = () => resolve(null)
      image.src = url
    } catch (e) {
      resolve(null)
    }
  })
}

/** 等待 Mermaid / ECharts 等异步图表渲染完成，避免导出时拿到空白图表或原始代码块 */
async function waitForChartsReady(reset, timeout = 6000) {
  if (!reset || !reset.querySelector) return
  const pendingSelector = [
    'code.language-mermaid',
    'code.language-echarts',
    'code.language-flow',
    'code.language-flowchart',
    'code.language-sequence',
    'code.language-gantt',
    'code.language-mindmap'
  ].join(',')
  const hasPending = () => !!reset.querySelector(pendingSelector)
  if (!hasPending() && !reset.querySelector('canvas')) return
  const start = Date.now()
  let lastChange = Date.now()
  let lastSnapshot = -1
  while (Date.now() - start < timeout) {
    const pending = reset.querySelectorAll(pendingSelector).length
    const canvases = reset.querySelectorAll('canvas').length
    const snapshot = pending * 1000 + canvases
    if (snapshot !== lastSnapshot) {
      lastSnapshot = snapshot
      lastChange = Date.now()
    }
    if (!pending && Date.now() - lastChange > 900) return
    await new Promise(resolve => setTimeout(resolve, 250))
  }
}

/** 清理 Vditor 运行时控件，并把 canvas / mermaid SVG 固化为图片 */
export async function prepareContent(reset, decorateClone) {
  // 导出前补齐尚未完成的 Vega / Vega-Lite 与信息图异步渲染
  await renderVegaInRoot(reset)
  await renderInfographicInRoot(reset)
  await waitForChartsReady(reset)
  // cloneNode 不会复制 canvas 绘图缓冲区，须先从原始 canvas 取图再替换克隆节点
  const origCanvases = Array.from(reset.querySelectorAll('canvas'))
  origCanvases.forEach((canvas, i) => canvas.setAttribute('data-export-canvas-idx', String(i)))
  const origSvgs = Array.from(reset.querySelectorAll('svg'))
  origSvgs.forEach((svg, i) => svg.setAttribute('data-export-svg-idx', String(i)))
  const clone = reset.cloneNode(true)
  origCanvases.forEach(canvas => canvas.removeAttribute('data-export-canvas-idx'))
  origSvgs.forEach(svg => svg.removeAttribute('data-export-svg-idx'))
  if (typeof decorateClone === 'function') decorateClone(reset, clone)
  clone
    .querySelectorAll('.vditor-copy, .vditor-preview__action, .vditor-toc, .vditor-copy__svg')
    .forEach(el => {
      el.remove()
    })
  clone.querySelectorAll('input[type="checkbox"]').forEach(box => {
    box.removeAttribute('disabled')
  })
  clone.querySelectorAll('canvas').forEach(cloneCanvas => {
    const idx = Number(cloneCanvas.getAttribute('data-export-canvas-idx'))
    cloneCanvas.removeAttribute('data-export-canvas-idx')
    const orig = origCanvases[idx]
    const img = orig ? canvasToImg(orig) : null
    if (img) {
      if (
        orig &&
        (orig.hasAttribute('_echarts_instance_') || orig.closest('code.language-echarts'))
      ) {
        img.setAttribute('data-export-chart', 'echarts')
      }
      cloneCanvas.parentNode.replaceChild(img, cloneCanvas)
      // ECharts 容器带有固定 width/height，导出静态图后改为自适应居中
      const box = img.parentElement
      if (
        box &&
        box.tagName === 'DIV' &&
        /position\s*:\s*relative/i.test(box.getAttribute('style') || '')
      ) {
        box.style.width = 'auto'
        box.style.height = 'auto'
        box.style.margin = '0 auto'
        box.style.padding = '0'
        box.style.textAlign = 'center'
      }
    }
  })
  const svgs = Array.from(clone.querySelectorAll('svg'))
  for (const svg of svgs) {
    const idx = Number(svg.getAttribute('data-export-svg-idx'))
    svg.removeAttribute('data-export-svg-idx')
    const parent = svg.parentElement
    if (!parent) continue
    const img = await svgToImg(svg, origSvgs[idx])
    if (img) parent.replaceChild(img, svg)
  }
  return clone.innerHTML
}

async function fetchCss(url) {
  try {
    const res = await fetch(url)
    if (!res.ok) return ''
    return await res.text()
  } catch (e) {
    return ''
  }
}

export function getDocumentTitle(reset) {
  const h1 = reset.querySelector('h1')
  if (h1 && h1.textContent.trim()) return h1.textContent.trim()
  return document.title || 'Markdown 导出'
}

export function makeFilename(title, ext) {
  const safe = (title || '文档').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60)
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(
    now.getHours()
  )}${pad(now.getMinutes())}`
  return `${safe}-${stamp}.${ext}`
}

export function downloadTextFile(filename, content, mime = 'text/html;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 导出页公式与图表统一居中，图表固化后去掉代码块的网格底与滚动条
const EXPORT_CENTER_CSS = `
#export-vditor .vditor-reset > pre:has(> :is(
  code.language-mermaid, code.language-echarts, code.language-flow,
  code.language-flowchart, code.language-sequence, code.language-gantt,
  code.language-pie, code.language-mindmap
)) {
  margin: 1.2em auto;
  padding: 0;
  background: none;
  overflow: visible;
  text-align: center;
}
#export-vditor .vditor-reset > pre:has(> :is(
  code.language-mermaid, code.language-echarts, code.language-flow,
  code.language-flowchart, code.language-sequence, code.language-gantt,
  code.language-pie, code.language-mindmap
)) > code {
  background: none;
  overflow: visible;
  text-align: center;
  white-space: normal;
}
#export-vditor .vditor-reset .katex-display,
#export-vditor .vditor-reset .vditor-math:has(> .katex-display) {
  display: block;
  text-align: center;
  margin: 1em 0;
}
#export-vditor .vditor-reset img {
  display: block;
  margin: 0 auto;
  max-width: 100%;
  height: auto;
}
#export-vditor .vditor-reset pre,
#export-vditor .vditor-reset pre > code {
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  max-width: 100%;
}
`

function collectVditorStyleUrls() {
  const urls = [VDITOR_CONTENT_CSS, VDITOR_BASE_CSS, VDITOR_KATEX_CSS, VDITOR_HLJS_CSS]
  document.querySelectorAll('link[rel="stylesheet"][href*="vditor"]').forEach(link => {
    if (urls.indexOf(link.href) < 0) urls.push(link.href)
  })
  return urls
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** 收集导出页面所需的 Vditor 样式与 danya 正文样式，供独立 HTML 与打印文档复用 */
async function collectStandaloneStyles() {
  const todayCss = getTodayStyleCss()
  const styleUrls = collectVditorStyleUrls()
  const fetched = await Promise.all(styleUrls.map(url => fetchCss(url)))
  const customCss = getExportStyleCss()
  const linkTags = []
  const styleBlocks = []
  fetched.forEach((css, i) => {
    if (css) styleBlocks.push(css)
    else linkTags.push(`<link rel="stylesheet" href="${styleUrls[i]}">`)
  })
  return { todayCss, customCss, linkTags, styleBlocks }
}

/** 合并同一份样式在页面与 CDN 中的重复规则，避免 SVG foreignObject 的样式表过大 */
function dedupeCss(css) {
  const seen = new Set()
  const keep = []
  let depth = 0
  let prevEnd = -1
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1
    else if (css[i] === '}') {
      depth -= 1
      if (depth === 0) {
        const block = css.slice(prevEnd + 1, i + 1)
        prevEnd = i
        const key = block
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\s+/g, ' ')
          .trim()
        if (key && !seen.has(key)) {
          seen.add(key)
          keep.push(block.trim())
        }
      }
    }
  }
  return keep.join('\n')
}

/** 生成包含完整正文样式的独立 HTML 文档，extraCss 用于追加打印等场景专用样式 */
export async function buildStandaloneHtml(extraCss = '') {
  const reset = getPreviewReset()
  if (!reset) throw new Error('未找到渲染预览内容')
  const bodyHtml = await prepareContent(reset)
  const title = getDocumentTitle(reset)
  const { todayCss, customCss, linkTags, styleBlocks } = await collectStandaloneStyles()

  // 预览页根字号为 14px（body,html{font-size:14px}），导出文档同步设置，保证 rem 尺寸（圆角、内边距等）与预览一致
  const baseCss = `
html,body{margin:0;padding:0;background:#fff;}
html{font-size:14px;}
body{font-family:"Times New Roman","Noto Serif SC",serif;}
#export-vditor{max-width:100%;}
#export-vditor .vditor-preview__action{display:none!important;}
`
  const stylesCss = dedupeCss(
    [
      baseCss,
      ...styleBlocks,
      todayCss,
      EXPORT_CENTER_CSS,
      customCss && customCss !== todayCss ? customCss : '',
      extraCss
    ]
      .filter(Boolean)
      .join('\n')
  )
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
${linkTags.join('\n')}
<style>
${stylesCss}
</style>
</head>
<body>
<div id="export-vditor" class="vditor-preview"><div class="vditor-reset">${bodyHtml}</div></div>
</body>
</html>`
  return { title, bodyHtml, html, stylesCss }
}

/** 导出为可离线打开的独立 HTML，完整保留今天调整的 danya 渲染样式与用户自定义样式 */
export async function exportStandaloneHtml() {
  const { title, html } = await buildStandaloneHtml()
  const filename = makeFilename(title, 'html')
  downloadTextFile(filename, html)
  return { filename, html }
}

/** 在隐藏 iframe 中渲染 HTML 并唤起浏览器打印对话框，用户可选择「另存为 PDF」 */
export function printHtmlDocument(html) {
  return new Promise((resolve, reject) => {
    const existed = document.getElementById('vditor-print-frame')
    if (existed) existed.remove()
    const iframe = document.createElement('iframe')
    iframe.id = 'vditor-print-frame'
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText =
      'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'
    document.body.appendChild(iframe)
    let printed = false
    const doPrint = () => {
      if (printed) return
      printed = true
      setTimeout(() => {
        try {
          iframe.contentWindow.focus()
          iframe.contentWindow.print()
          resolve()
        } catch (e) {
          reject(e)
        }
      }, 500)
    }
    iframe.addEventListener('load', doPrint)
    const doc = iframe.contentWindow.document
    doc.open()
    doc.write(html)
    doc.close()
    if (doc.readyState === 'complete') doPrint()
  })
}

const PRINT_PAGE_CSS = `
@page { size: A4; margin: 16mm 18mm; }
@media print {
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  #export-vditor { max-width: none !important; margin: 0 !important; padding: 0 !important; }
  #export-vditor .vditor-preview,
  #export-vditor > .vditor-reset { padding: 0 !important; margin: 0 !important; max-width: none !important; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; page-break-after: avoid; }
  /* 长代码行自动折行，避免浏览器打印时按 pre 的横向滚动区域裁切内容 */
  pre, pre > code {
    white-space: pre-wrap !important;
    word-break: break-word;
    overflow-wrap: anywhere;
    overflow: visible !important;
    max-width: 100% !important;
  }
  pre { break-inside: auto; page-break-inside: auto; }
  table, blockquote, img, .katex-display { break-inside: avoid; page-break-inside: avoid; }
  img, canvas { max-width: 100% !important; height: auto !important; }
  code.language-echarts, code.language-mermaid { max-width: 100% !important; height: auto !important; }
  td, th { overflow-wrap: anywhere; }
}
`

/** 将当前预览内容按 A4 打印排版导出为 PDF（浏览器打印，文字可选、中文不乱码） */
export async function printPreviewAsPdf() {
  const { html } = await buildStandaloneHtml(PRINT_PAGE_CSS)
  await printHtmlDocument(html)
}

/** 打印已分页的纸张预览（PDF 预览所见即所得），由浏览器另存为 PDF */
export async function printPaginatedPages(pagesEl, title) {
  if (!pagesEl) throw new Error('未找到 PDF 预览内容')
  const pagesHtml = pagesEl.outerHTML
  const { todayCss, customCss, linkTags, styleBlocks } = await collectStandaloneStyles()
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title || 'PDF 导出')}</title>
${linkTags.join('\n')}
${styleBlocks.map(css => `<style>\n${css}\n</style>`).join('\n')}
<style>
html{font-size:14px;}
html,body{margin:0;padding:0;background:#fff;}
${todayCss}
</style>
<style>
${DOC_PAGE_CSS}
</style>
${customCss && customCss !== todayCss ? `<style>\n${customCss}\n</style>` : ''}
</head>
<body class="doc-print-body">
${pagesHtml}
</body>
</html>`
  await printHtmlDocument(html)
}

/** 把外部图片内联成 data URL，避免 SVG foreignObject 渲染时外部资源被浏览器拦截 */
async function inlineRemoteImages(html) {
  const box = document.createElement('div')
  box.innerHTML = html
  const imgs = Array.from(box.querySelectorAll('img')).filter(img =>
    /^https?:\/\//i.test(img.getAttribute('src') || '')
  )
  await Promise.all(
    imgs.map(async img => {
      try {
        const res = await fetch(img.src, { mode: 'cors' })
        if (!res.ok) return
        const blob = await res.blob()
        const data = await new Promise(resolve => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => resolve('')
          reader.readAsDataURL(blob)
        })
        if (data) img.setAttribute('src', data)
      } catch (e) {
        /* 网络不可达时保留原地址 */
      }
    })
  )
  return box.innerHTML
}

/** 把 HTML 片段转换为合法 XHTML，供 SVG foreignObject 作为 XML 解析 */
function htmlToXhtml(html) {
  const holder = document.createElement('div')
  holder.innerHTML = html
  const xdoc = document.implementation.createDocument('http://www.w3.org/1999/xhtml', 'div', null)
  const root = xdoc.documentElement
  const copy = (src, dst) => {
    for (const child of src.childNodes) {
      if (child.nodeType === 3) {
        dst.appendChild(xdoc.createTextNode(child.nodeValue || ''))
      } else if (child.nodeType === 1) {
        const el = xdoc.createElementNS('http://www.w3.org/1999/xhtml', child.tagName.toLowerCase())
        for (const attr of child.attributes) el.setAttribute(attr.name, attr.value)
        copy(child, el)
        dst.appendChild(el)
      }
    }
  }
  copy(holder, root)
  return new XMLSerializer().serializeToString(root)
}

/** 用浏览器原生 SVG foreignObject 渲染指定区块，完整支持现代 CSS 与 KaTeX 公式 */
function renderChunkToCanvas(bodyHtml, stylesCss, offsetY, height, scale, width) {
  return new Promise((resolve, reject) => {
    const W = width || 658
    const safeCss = stylesCss.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const xhtml = htmlToXhtml(bodyHtml)
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W +
      '" height="' +
      height +
      '">' +
      '<foreignObject x="0" y="0" width="' +
      W +
      '" height="' +
      height +
      '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' +
      W +
      'px;background:#fff;transform:translateY(-' +
      offsetY +
      'px);">' +
      '<style>' +
      safeCss +
      '</style>' +
      '<div id="export-vditor" class="vditor-preview"><div class="vditor-reset">' +
      xhtml +
      '</div></div></div></foreignObject></svg>'
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(W * scale)
        canvas.height = Math.round(height * scale)
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas)
      } catch (e) {
        reject(e)
      }
    }
    img.onerror = () => reject(new Error('页面渲染失败，请重试'))
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
}

/** 按顶层块边界寻找分页点，避免标题、代码块或图片被拦腰切断 */
function computePageStarts(doc, contentH, totalHeight) {
  const reset = doc.querySelector('.vditor-reset')
  const starts = [0]
  if (!reset) {
    for (let y = contentH; y < totalHeight; y += contentH) starts.push(y)
    return starts
  }
  const bounds = Array.from(reset.children)
    .map(el => ({ top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight }))
    .filter(b => b.bottom > 0)
  let cursor = 0
  while (cursor + contentH < totalHeight) {
    const target = cursor + contentH
    // 若某块跨过页尾，将其整体推到下一页；否则对齐到最近的块边界
    const crossing = bounds.find(b => b.top < target && b.bottom > target)
    let best
    if (crossing && crossing.top > cursor + contentH * 0.35) {
      best = crossing.top
    } else {
      best = target
      for (let i = 0; i < bounds.length; i += 1) {
        const y = bounds[i].bottom
        if (y > cursor + contentH * 0.7 && y <= target) best = y
      }
    }
    starts.push(best)
    cursor = best
  }
  return starts
}

/**
 * 生成文字版 PDF：按 A4 分页排版后调起浏览器打印，在打印对话框选择「另存为 PDF」。
 * 与图片版不同，这份 PDF 的文字可选中、可复制、可在 PDF 软件中编辑。
 */
export async function exportPdfViaPrint() {
  const reset = getPreviewReset()
  if (!reset || !reset.childNodes.length) throw new Error('预览尚未渲染完成，请稍候再试')
  const title = getDocumentTitle(reset)
  const bodyHtml = await prepareContent(reset)
  ensureDocPageStyle()
  const stage = document.createElement('div')
  stage.setAttribute('aria-hidden', 'true')
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:860px;height:0;overflow:visible;'
  const pagesEl = document.createElement('div')
  stage.appendChild(pagesEl)
  document.body.appendChild(stage)
  try {
    const { pageCount } = paginateDocument(pagesEl, bodyHtml, { mode: 'pdf' })
    await printPaginatedPages(pagesEl, title)
    return { filename: makeFilename(title, 'pdf'), pageCount }
  } finally {
    stage.remove()
  }
}

/** 直接生成并下载 PDF 文件（A4 纸张分页，页间保留分隔间距，不唤起浏览器打印对话框） */
export async function exportPdfFile() {
  const reset = getPreviewReset()
  if (!reset || !reset.childNodes.length) throw new Error('预览尚未渲染完成，请稍候再试')
  const [{ default: jsPDF }] = await Promise.all([import('jspdf')])
  const { bodyHtml, title, html, stylesCss } = await buildStandaloneHtml(PRINT_PAGE_CSS)
  const preparedHtml = await inlineRemoteImages(bodyHtml)

  // A4 210×297mm 按 96dpi 对应 794×1123px，内容铺满整页，仅保留少量正文内边距
  const CONTENT_W = 794
  const CONTENT_H = 1123
  const PDF_W = 210
  const PDF_H = 297
  const SCALE = 2
  const pageCss =
    stylesCss +
    '\n#export-vditor{width:794px!important;max-width:none!important;margin:0!important;padding:34px 38px!important;box-sizing:border-box!important;}' +
    '\n#export-vditor > .vditor-reset,#export-vditor .vditor-preview{margin:0!important;padding:0!important;max-width:none!important;}' +
    '\n::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}'

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText =
    'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;background:#fff;'
  document.body.appendChild(iframe)
  try {
    const doc = iframe.contentDocument
    doc.open()
    doc.write(html)
    doc.close()
    const measureStyle = doc.createElement('style')
    measureStyle.textContent = pageCss
    doc.head.appendChild(measureStyle)
    await new Promise(resolve => {
      if (doc.readyState === 'complete') resolve()
      else iframe.addEventListener('load', resolve, { once: true })
    })
    const totalHeight = Math.max(doc.body.scrollHeight, CONTENT_H)
    const starts = computePageStarts(doc, CONTENT_H, totalHeight)
    const pageCount = starts.length
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })

    for (let p = 0; p < pageCount; p += 1) {
      const startY = starts[p]
      const pageH =
        p === pageCount - 1 ? Math.min(CONTENT_H, Math.max(1, totalHeight - startY)) : CONTENT_H
      const canvas = await renderChunkToCanvas(
        preparedHtml,
        pageCss,
        startY,
        pageH,
        SCALE,
        CONTENT_W
      )
      if (p > 0) pdf.addPage()
      pdf.addImage(
        canvas.toDataURL('image/jpeg', 0.92),
        'JPEG',
        0,
        0,
        PDF_W,
        (pageH / CONTENT_H) * PDF_H
      )
    }

    const filename = makeFilename(title, 'pdf')
    pdf.save(filename)
    return { filename, pageCount }
  } finally {
    iframe.remove()
  }
}

/* ------------------------------ 公众号导出 ------------------------------ */

const ALERT_COLORS = {
  note: { bar: '#2563c4', bg: '#edf3fd', icon: 'i' },
  tip: { bar: '#4fa743', bg: '#eef7f0', icon: '✓' },
  important: { bar: '#7c4dcf', bg: '#f3effc', icon: '' },
  warning: { bar: '#dd984d', bg: '#fcfacd', icon: '⚠' },
  caution: { bar: '#cf3f45', bg: '#fcedee', icon: '!' },
  danger: { bar: '#cf3f45', bg: '#fcedee', icon: '!' },
  attention: { bar: '#cf3f45', bg: '#fcedee', icon: '!' },
  custom: { bar: '#e08a2e', bg: '#fff4e6', icon: '★' },
  plain: { bar: '#2e8b74', bg: '#f8f8f8', icon: '' }
}

function mergeStyle(base, extra) {
  return [base, extra].filter(Boolean).join(';')
}

function wechatElementStyle(el, p) {
  const tag = el.tagName.toLowerCase()
  const cls = el.className || ''
  const textColor = p.textColor || '#33383d'
  const headingColor = p.headingColor || '#1f2428'
  const accent = p.accentColor || '#2e8b74'
  const linkColor = p.linkColor || '#2563c4'
  const fontSize = p.fontSize ? `${p.fontSize}px` : '16px'
  const lineHeight = p.lineHeight || '1.78'
  const bodyFont = p.bodyFont || 'Times New Roman, SimSun, 宋体'
  const headingFont = p.headingFont || 'Times New Roman, SimHei, 黑体'
  const indent = p.indent !== '' && p.indent != null ? `${p.indent}em` : '2em'

  const base = `font-family:${bodyFont};font-size:${fontSize};line-height:${lineHeight};color:${textColor};letter-spacing:.03em;word-break:break-word;`

  if (tag === 'h1') {
    return `font-family:${headingFont};font-size:${Math.round(
      parseFloat(fontSize) * 1.8
    )}px;font-weight:700;color:${headingColor};text-align:center;line-height:1.4;margin:1.7em 0 .85em;padding:0 0 .45em;border-bottom:1px solid ${accent}66;`
  }
  if (/^h[2-6]$/.test(tag)) {
    const ratios = { h2: 1.55, h3: 1.35, h4: 1.18, h5: 1.08, h6: 1.02 }
    return `font-family:${headingFont};font-size:${Math.round(
      parseFloat(fontSize) * ratios[tag]
    )}px;font-weight:700;color:${headingColor};text-align:left;line-height:1.45;margin:1.5em 0 .7em;`
  }
  if (tag === 'p') {
    const hasBlock = el.querySelector(
      'img,svg,canvas,pre,table,blockquote,.md-alert,.vditor-chart,.katex-display'
    )
    const noIndent = hasBlock || /md-alert-text/.test(cls) || /^\s*$/.test(el.textContent || '')
    return mergeStyle(
      base,
      `margin:.95em 0;text-align:justify;text-indent:${noIndent ? '0' : indent};`
    )
  }
  if (tag === 'blockquote') {
    const alertMatch = /md-alert-(note|tip|important|warning|caution|danger|attention|custom|plain)/.exec(
      cls
    )
    const altMatch = /\[!([a-z]+)\]/.exec(el.getAttribute('alt') || '')
    const key = alertMatch ? alertMatch[1] : altMatch ? altMatch[1] : ''
    const cfg = ALERT_COLORS[key] || { bar: accent, bg: 'rgba(46,139,116,.065)', icon: '' }
    const isPlain = key === 'plain'
    return mergeStyle(
      base,
      `margin:1.1em 0;padding:${
        isPlain ? '.75rem 1.1rem' : '.75em 1.1em .75em 3.4rem'
      };background:${cfg.bg};border-left:${isPlain ? '3px' : '4px'} solid ${
        cfg.bar
      };border-radius:0 .25rem .25rem 0;text-indent:0;`
    )
  }
  if (tag === 'pre') {
    return `font-family:Consolas,"Courier New",monospace;font-size:${Math.round(
      parseFloat(fontSize) * 0.88
    )}px;line-height:1.6;color:#33383d;background:#e3efe9;border:1px solid #bfd9cd;border-radius:.5rem;padding:1em 1.1em;margin:1.2em 0;overflow-x:auto;white-space:pre;`
  }
  if (tag === 'code') {
    if (el.parentElement && el.parentElement.tagName.toLowerCase() === 'pre') {
      return 'font-family:inherit;font-size:inherit;color:inherit;background:transparent;padding:0;'
    }
    return `font-family:Consolas,"Courier New",monospace;font-size:.88em;background:#f0f3f2;color:${accent};padding:.12em .4em;border-radius:.25rem;`
  }
  if (tag === 'table') {
    return mergeStyle(
      base,
      `border-collapse:collapse;margin:1.4em auto;display:table;width:auto;max-width:100%;text-indent:0;`
    )
  }
  if (tag === 'th' || tag === 'td') {
    return `border-bottom:1px solid #d5dade;padding:.5em .9em;text-align:left;font-size:.92em;`
  }
  if (tag === 'img') {
    return `max-width:100%;height:auto;display:block;margin:.8em auto;border-radius:.375rem;`
  }
  if (tag === 'hr') {
    return `border:0;border-top:1px solid #e7e9e8;width:96%;margin:2.2em auto;`
  }
  if (tag === 'ul' || tag === 'ol') {
    return mergeStyle(base, `margin:.8em 0;padding-left:1.8em;text-indent:0;`)
  }
  if (tag === 'li') {
    return mergeStyle(base, `margin:.35em 0;text-indent:0;`)
  }
  if (tag === 'a') {
    return `color:${linkColor};text-decoration:none;`
  }
  if (tag === 'strong' || tag === 'b') {
    return `font-weight:700;color:${headingColor};`
  }
  if (tag === 'mark') {
    return 'background:#fbf3c6;padding:0 .15em;'
  }
  if (tag === 'section' || tag === 'div' || tag === 'article') {
    return mergeStyle(base, `margin:0;padding:0;text-indent:0;`)
  }
  return ''
}

function inlineWechatNode(node, params, alertIconInserted) {
  const keepAttrs = [
    'src',
    'href',
    'alt',
    'title',
    'width',
    'height',
    'colspan',
    'rowspan',
    'align'
  ]
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.nodeValue || '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const tag = node.tagName.toLowerCase()
  if (/^(script|style|link|meta|iframe|input|button|svg)$/.test(tag)) {
    if (tag === 'input' && node.type === 'checkbox') return node.checked ? '☑ ' : '☐ '
    return ''
  }

  const cls = node.className || ''
  if (/(?:^|\s)vditor-code-line(?:\s|$)/.test(cls)) {
    const lineNo = node.getAttribute('data-line') || ''
    let lineInner = ''
    for (const child of node.childNodes) {
      lineInner += inlineWechatNode(child, params, alertIconInserted)
    }
    const numStyle =
      'display:inline-block;width:2.2em;margin-right:1em;text-align:right;color:#7c8b99;user-select:none;'
    const numHtml = lineNo ? `<span style="${numStyle}">${escapeHtml(lineNo)}</span>` : ''
    return `<span style="display:block;min-height:1.5em;">${numHtml}${lineInner}</span>`
  }
  const style = wechatElementStyle(node, params)
  const attrs = keepAttrs
    .map(name =>
      node.hasAttribute(name) ? ` ${name}="${escapeHtml(node.getAttribute(name))}"` : ''
    )
    .join('')
  const styleAttr = style ? ` style="${escapeHtml(style)}"` : ''

  let inner = ''
  const alertMatch = /md-alert-(note|tip|important|warning|caution|danger|attention|custom|plain)/.exec(
    cls
  )
  const altMatch = /\[!([a-z]+)\]/.exec(node.getAttribute('alt') || '')
  const alertKey = alertMatch ? alertMatch[1] : altMatch ? altMatch[1] : ''
  if (alertKey && !alertIconInserted.has(node)) {
    const cfg = ALERT_COLORS[alertKey] || ALERT_COLORS.plain
    if (cfg.icon) {
      const iconStyle = `display:inline-block;width:1.35em;height:1.35em;line-height:1.35em;text-align:center;border-radius:50%;margin-right:.45em;background:${
        cfg.bar
      };color:#fff;font-size:.85em;font-weight:700;vertical-align:middle;`
      inner += `<span style="${iconStyle}">${cfg.icon}</span>`
      alertIconInserted.add(node)
    }
  }
  for (const child of node.childNodes) {
    inner += inlineWechatNode(child, params, alertIconInserted)
  }
  return `<${tag}${attrs}${styleAttr}>${inner}</${tag}>`
}

/** 生成适配微信公众号编辑器的内联样式 HTML（无 script/style/class 依赖） */
export async function buildWechatFragment() {
  const reset = getPreviewReset()
  if (!reset) throw new Error('未找到渲染预览内容')
  const preparedHtml = await prepareContent(reset)
  const clone = document.createElement('div')
  clone.innerHTML = preparedHtml
  const params = {}
  return inlineWechatNode(clone, params, new WeakSet())
}

export async function copyHtmlToClipboard(html) {
  const plain = html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (navigator.clipboard && window.ClipboardItem) {
    try {
      const item = new window.ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' })
      })
      await navigator.clipboard.write([item])
      return true
    } catch (e) {
      /* 降级到 execCommand */
    }
  }
  const box = document.createElement('div')
  box.innerHTML = html
  box.style.position = 'fixed'
  box.style.left = '-9999px'
  box.style.top = '0'
  document.body.appendChild(box)
  const range = document.createRange()
  range.selectNodeContents(box)
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
  const ok = document.execCommand('copy')
  sel.removeAllRanges()
  document.body.removeChild(box)
  return ok
}

export function getExportSummary() {
  return {
    customCss: getExportStyleCss(),
    presetCss: '',
    todayCssLength: getTodayStyleCss().length
  }
}
