/** @format */

/* Vega / Vega-Lite 图表渲染：
   1. preview.transform 中把 ```vega / ```vegalite 代码块转为占位容器；
   2. 预览区出现新占位节点时按需加载 vendor/vega.js（esbuild 打包，兼容 webpack 4）；
   3. 使用 vega-embed 渲染 canvas，再固化为 2x PNG，保证 PDF / Word 导出可用；
   4. 即时渲染 / 所见即所得模式下在代码块下方附加内联图表预览，不改动可编辑源码。 */

const VEGA_LANG_MAP = {
  vega: 'vega',
  vega5: 'vega',
  vl: 'vega-lite',
  vegalite: 'vega-lite',
  'vega-lite': 'vega-lite'
}

let bundlePromise = null

function decodeEntities(text) {
  return String(text)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function escapeAttr(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** 将 Vega / Vega-Lite 代码块替换为待渲染占位符，返回转换后的 HTML */
export function transformVegaBlocks(html) {
  if (typeof html !== 'string' || !html) return html
  return html.replace(/<pre\b[\s\S]*?<\/pre>/gi, pre => {
    const code = pre.match(/<code\b([^>]*)>([\s\S]*?)<\/code>/i)
    if (!code) return pre
    const lang = (code[1].match(/language-([a-z0-9-]+)/i) || [])[1]
    const mode = VEGA_LANG_MAP[(lang || '').toLowerCase()]
    if (!mode) return pre
    const spec = decodeEntities(code[2].replace(/<[^>]+>/g, '')).trim()
    if (!spec) return pre
    return `<div class="vditor-vega" data-vega-mode="${mode}" data-vega-spec="${escapeAttr(
      encodeURIComponent(spec)
    )}"><span class="vditor-vega-loading">正在渲染 Vega 图表...</span></div>`
  })
}

/** 按需加载 vendor/vega.js，只加载一次 */
function loadVegaBundle() {
  if (window.VegaBundle) return Promise.resolve(window.VegaBundle)
  if (!bundlePromise) {
    bundlePromise = import('@vendor/vega')
      .then(() => window.VegaBundle)
      .catch(err => {
        bundlePromise = null
        throw err
      })
  }
  return bundlePromise
}

/** Vega-Lite 默认按字段值自动排序，禁用可避免排序引发的渲染差异 */
function disableAutoSortRecursive(spec) {
  if (!spec || typeof spec !== 'object') return
  if (Array.isArray(spec)) {
    spec.forEach(disableAutoSortRecursive)
    return
  }
  if (spec.encoding && typeof spec.encoding === 'object') {
    Object.keys(spec.encoding).forEach(channel => {
      const field = spec.encoding[channel]
      if (field && typeof field === 'object' && field.sort !== undefined) {
        field.sort = null
      }
    })
  }
  Object.keys(spec).forEach(key => {
    if (key !== 'data' && key !== 'values') disableAutoSortRecursive(spec[key])
  })
}

function getFontFamily() {
  const style = window.getComputedStyle(document.body)
  return style.fontFamily || 'sans-serif'
}

/** 渲染 Vega 配置为 2x PNG data URL */
async function renderSpecToPng(spec, mode, width) {
  const container = document.createElement('div')
  container.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + width + 'px;'
  document.body.appendChild(container)
  try {
    const result = await window.VegaBundle.embed(container, spec, {
      mode,
      actions: false,
      renderer: 'canvas',
      ast: true,
      expr: window.VegaBundle.expressionInterpreter,
      config: {
        background: null,
        font: getFontFamily(),
        view: { stroke: null }
      }
    })
    const canvas = await result.view.toCanvas(2)
    const src = canvas.toDataURL('image/png')
    result.view.finalize()
    return src
  } finally {
    container.remove()
  }
}

function prepareSpec(spec, mode, width) {
  if (mode === 'vega-lite') disableAutoSortRecursive(spec)
  const chartHeight = 260
  if (!spec.width) spec.width = mode === 'vega-lite' ? width - 60 : width
  if (!spec.height) spec.height = chartHeight
  return spec
}

async function renderOne(holder, bundle) {
  const mode = holder.getAttribute('data-vega-mode') || 'vega-lite'
  const encoded = holder.getAttribute('data-vega-spec') || ''
  let spec
  try {
    spec = JSON.parse(decodeURIComponent(encoded))
  } catch (err) {
    holder.innerHTML = `<span class="vditor-vega-error">Vega 图表配置不是有效的 JSON：${escapeAttr(
      err.message
    )}</span>`
    holder.setAttribute('data-vega-processed', 'error')
    return
  }

  const parentWidth = holder.parentElement ? holder.parentElement.getBoundingClientRect().width : 0
  const chartWidth = Math.round(Math.max(320, Math.min(720, (parentWidth || 658) - 48)))
  prepareSpec(spec, mode, chartWidth)

  try {
    const result = await bundle.embed(holder, spec, {
      mode,
      actions: false,
      renderer: 'canvas',
      ast: true,
      expr: bundle.expressionInterpreter,
      config: {
        background: null,
        font: getFontFamily(),
        view: { stroke: null }
      }
    })
    const canvas = await result.view.toCanvas(2)
    const img = document.createElement('img')
    img.className = 'vditor-vega-image'
    img.src = canvas.toDataURL('image/png')
    img.alt = mode === 'vega-lite' ? 'Vega-Lite 图表' : 'Vega 图表'
    img.style.maxWidth = '100%'
    img.style.height = 'auto'
    holder.innerHTML = ''
    holder.appendChild(img)
    result.view.finalize()
    holder.removeAttribute('data-vega-spec')
    holder.setAttribute('data-vega-processed', '1')
  } catch (err) {
    holder.innerHTML = `<span class="vditor-vega-error">Vega 图表渲染失败：${escapeAttr(
      err.message || err
    )}</span>`
    holder.setAttribute('data-vega-processed', 'error')
  }
}

function hashText(text) {
  let h = 0
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0
  }
  return String(h)
}

/** 编辑模式下在 Vega 代码块下方附加内联图表预览，不修改代码块本身 */
async function renderInlinePreviews(root) {
  const editors = Array.from(root.querySelectorAll('.vditor-ir, .vditor-wysiwyg'))
  for (let e = 0; e < editors.length; e += 1) {
    const editor = editors[e]
    if (window.getComputedStyle(editor).display === 'none') continue
    const codes = Array.from(
      editor.querySelectorAll(
        '.vditor-ir__preview > code[class*="language-vega"], .vditor-wysiwyg pre > code[class*="language-vega"]'
      )
    )
    for (let c = 0; c < codes.length; c += 1) {
      const code = codes[c]
      const lang = (code.className.match(/language-([a-z0-9-]+)/i) || [])[1]
      const mode = VEGA_LANG_MAP[(lang || '').toLowerCase()]
      if (!mode) continue
      const text = (code.textContent || '').trim()
      if (!text) continue
      const pre = code.closest('pre') || code.parentElement
      if (!pre || !pre.parentNode) continue
      const hash = hashText(text.replace(/\s+/g, ' '))
      const scope = pre.closest('.vditor-ir__node') || pre.parentNode
      let holder = scope.querySelector('.vditor-vega-inline')
      if (holder && holder.getAttribute('data-vega-inline-hash') === hash) continue
      let spec
      try {
        spec = JSON.parse(text)
      } catch (err) {
        continue
      }
      const width = Math.round(
        Math.max(320, Math.min(720, editor.getBoundingClientRect().width - 96))
      )
      prepareSpec(spec, mode, width)
      if (!holder) {
        holder = document.createElement('div')
        holder.className = 'vditor-vega-inline'
        holder.setAttribute('contenteditable', 'false')
        pre.parentNode.insertBefore(holder, pre.nextSibling)
      }
      holder.setAttribute('data-vega-inline-hash', hash)
      holder.innerHTML = '<span class="vditor-vega-loading">正在渲染 Vega 图表...</span>'
      try {
        const src = await renderSpecToPng(spec, mode, width)
        holder.innerHTML =
          '<img class="vditor-vega-image" alt="Vega 图表" style="max-width:100%;height:auto;">'
        holder.querySelector('img').src = src
      } catch (err) {
        holder.innerHTML = `<span class="vditor-vega-error">Vega 图表渲染失败：${escapeAttr(
          err.message || err
        )}</span>`
      }
    }
  }
}

/** 渲染 root 内所有未处理的 Vega 占位符，导出前可直接 await 保证图表就绪 */
export async function renderVegaInRoot(root) {
  if (!root) return
  const holders = Array.from(root.querySelectorAll('.vditor-vega:not([data-vega-processed])'))
  if (!holders.length) return
  const bundle = await loadVegaBundle()
  for (let i = 0; i < holders.length; i += 1) {
    await renderOne(holders[i], bundle)
  }
}

/** 监听预览区新增节点并自动渲染 Vega 图表 */
export function bindVegaAutoRender(root) {
  if (!root || root.dataset.vegaBound === '1') return
  root.dataset.vegaBound = '1'
  let timer = null
  const trigger = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      // 仅当预览区或编辑区确实存在 Vega 图表时才加载 bundle，避免空文档也预载 1MB+ 脚本
      renderVegaInRoot(root)
        .then(() => renderInlinePreviews(root))
        .catch(err => {
          console.error('Vega 渲染失败', err)
        })
    }, 80)
  }
  trigger()
  const observer = new MutationObserver(trigger)
  observer.observe(root, { childList: true, subtree: true })
  root.__vegaObserver = observer
}
