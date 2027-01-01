/** @format */

/* AntV Infographic 信息图渲染：
   1. preview.transform 中把 ```infographic 代码块转为占位容器；
   2. 预览区出现新占位节点时按需加载 vendor/infographic.js（esbuild 打包，兼容 webpack 4）；
   3. 使用 Infographic 渲染并固化为 2x PNG，保证 PDF / Word 导出可用；
   4. 即时渲染 / 所见即所得模式下在代码块下方附加内联预览，不改动可编辑源码。 */

const INFO_LANGS = ['infographic', 'antv-infographic']

let bundlePromise = null

function decodeEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function escapeAttr(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isInfoLang(lang) {
  return INFO_LANGS.indexOf(String(lang || '').toLowerCase()) >= 0
}

/** 将 infographic 代码块替换为待渲染占位符，返回转换后的 HTML */
export function transformInfographicBlocks(html) {
  if (typeof html !== 'string' || !html) return html
  return html.replace(/<pre\b[\s\S]*?<\/pre>/gi, pre => {
    const code = pre.match(/<code\b([^>]*)>([\s\S]*?)<\/code>/i)
    if (!code) return pre
    const lang = (code[1].match(/language-([a-z0-9-]+)/i) || [])[1]
    if (!isInfoLang(lang)) return pre
    const syntax = decodeEntities(code[2].replace(/<[^>]+>/g, '')).trim()
    if (!syntax) return pre
    return `<div class="vditor-infographic" data-infographic-spec="${escapeAttr(
      encodeURIComponent(syntax)
    )}"><span class="vditor-infographic-loading">正在渲染信息图...</span></div>`
  })
}

/** 按需加载 vendor/infographic.js，只加载一次 */
export function loadInfographicBundle() {
  if (window.InfographicBundle) return Promise.resolve(window.InfographicBundle)
  if (!bundlePromise) {
    bundlePromise = import('@vendor/infographic')
      .then(() => window.InfographicBundle)
      .catch(err => {
        bundlePromise = null
        throw err
      })
  }
  return bundlePromise
}

/** 将信息图 DSL 渲染为 2x PNG data URL */
async function renderSyntaxToPng(syntax, width, bundle) {
  const api = bundle || (await loadInfographicBundle())
  const container = document.createElement('div')
  container.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + width + 'px;'
  document.body.appendChild(container)
  let instance = null
  try {
    instance = new api.Infographic({
      container,
      width,
      padding: 0
    })
    instance.render(syntax)
    // AntV Infographic 默认给 SVG 加 visibility:hidden，导出前需恢复可见，否则 PNG 为空白
    const svg = container.querySelector('svg')
    if (svg) {
      svg.style.visibility = 'visible'
    }
    return await instance.toDataURL({ type: 'png', dpr: 2 })
  } finally {
    if (instance) {
      try {
        instance.destroy()
      } catch (e) {
        // 忽略销毁异常
      }
    }
    container.remove()
  }
}

function getRenderWidth(root) {
  const parent = root && root.parentElement ? root.parentElement : document.body
  const rect = parent && parent.getBoundingClientRect ? parent.getBoundingClientRect() : null
  return Math.round(Math.max(360, Math.min(720, (rect && rect.width ? rect.width : 658) - 48)))
}

async function renderOne(holder, bundle) {
  const encoded = holder.getAttribute('data-infographic-spec') || ''
  const syntax = decodeURIComponent(encoded)
  const width = getRenderWidth(holder)
  try {
    const src = await renderSyntaxToPng(syntax, width, bundle)
    const img = document.createElement('img')
    img.className = 'vditor-infographic-image'
    img.setAttribute('data-export-chart', 'infographic')
    img.src = src
    img.alt = '信息图'
    img.style.maxWidth = '100%'
    img.style.height = 'auto'
    holder.innerHTML = ''
    holder.appendChild(img)
    holder.removeAttribute('data-infographic-spec')
    holder.setAttribute('data-infographic-processed', '1')
  } catch (err) {
    const msg = String((err && err.message) || err || '未知错误')
    holder.innerHTML = `<span class="vditor-infographic-error">信息图渲染失败：${escapeAttr(
      msg
    )}</span>`
    holder.setAttribute('data-infographic-processed', 'error')
  }
}

function hashText(text) {
  let h = 0
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0
  }
  return String(h)
}

/** 编辑模式下在 infographic 代码块下方附加内联预览，不修改代码块本身 */
async function renderInlinePreviews(root, bundle) {
  const editors = Array.from(root.querySelectorAll('.vditor-ir, .vditor-wysiwyg'))
  for (let e = 0; e < editors.length; e += 1) {
    const editor = editors[e]
    if (window.getComputedStyle(editor).display === 'none') continue
    const codes = Array.from(
      editor.querySelectorAll(
        '.vditor-ir__preview > code[class*="language-infographic"], .vditor-wysiwyg pre > code[class*="language-infographic"]'
      )
    )
    for (let c = 0; c < codes.length; c += 1) {
      const code = codes[c]
      const lang = (code.className.match(/language-([a-z0-9-]+)/i) || [])[1]
      if (!isInfoLang(lang)) continue
      // Vditor 即时渲染把每行包在 .vditor-code-line span 中，textContent 会丢失换行，需用 innerText
      const text = (code.innerText || code.textContent || '').trim()
      if (!text) continue
      const pre = code.closest('pre') || code.parentElement
      if (!pre || !pre.parentNode) continue
      const hash = hashText(text.replace(/\s+/g, ' '))
      const scope = pre.closest('.vditor-ir__node') || pre.parentNode
      let holder = scope.querySelector('.vditor-infographic-inline')
      if (holder && holder.getAttribute('data-infographic-inline-hash') === hash) continue
      const width = Math.round(
        Math.max(360, Math.min(720, editor.getBoundingClientRect().width - 96))
      )
      if (!holder) {
        holder = document.createElement('div')
        holder.className = 'vditor-infographic-inline'
        holder.setAttribute('contenteditable', 'false')
        pre.parentNode.insertBefore(holder, pre.nextSibling)
      }
      holder.setAttribute('data-infographic-inline-hash', hash)
      holder.innerHTML = '<span class="vditor-infographic-loading">正在渲染信息图...</span>'
      try {
        const src = await renderSyntaxToPng(text, width, bundle)
        holder.innerHTML = ''
        const img = document.createElement('img')
        img.className = 'vditor-infographic-image'
        img.src = src
        img.alt = '信息图'
        holder.appendChild(img)
      } catch (err) {
        holder.innerHTML = `<span class="vditor-infographic-error">信息图渲染失败：${escapeAttr(
          String((err && err.message) || err || '未知错误')
        )}</span>`
      }
    }
  }
}

/** 渲染 root 内所有未处理的信息图占位符，导出前可直接 await 保证就绪 */
export async function renderInfographicInRoot(root) {
  if (!root) return
  const holders = Array.from(
    root.querySelectorAll('.vditor-infographic:not([data-infographic-processed])')
  )
  if (!holders.length) return
  const bundle = await loadInfographicBundle()
  for (let i = 0; i < holders.length; i += 1) {
    await renderOne(holders[i], bundle)
  }
}

/** 监听预览区新增节点并自动渲染信息图 */
export function bindInfographicAutoRender(root) {
  if (!root || root.dataset.infographicBound === '1') return
  root.dataset.infographicBound = '1'
  let timer = null
  const trigger = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      // 仅当预览区或编辑区确实存在信息图代码块时才加载 bundle，避免空文档也预载大体积脚本
      renderInfographicInRoot(root)
        .then(() => {
          const hasInline = root.querySelector(
            '.vditor-ir__preview > code[class*="language-infographic"], .vditor-wysiwyg pre > code[class*="language-infographic"]'
          )
          if (!hasInline) return null
          return loadInfographicBundle().then(bundle => renderInlinePreviews(root, bundle))
        })
        .catch(err => {
          console.error('信息图渲染失败', err)
        })
    }, 80)
  }
  trigger()
  const observer = new MutationObserver(trigger)
  observer.observe(root, { childList: true, subtree: true })
  root.__infographicObserver = observer
}
