/** @format */

/* 为渲染代码块添加 Typora danya 风格行号。
   仅处理预览、即时渲染预览与导出所用的只读代码 DOM，不改动可编辑的 Markdown 源码节点。 */

const CHART_LANG = /language-(mermaid|echarts|flow|flowchart|sequence|gantt|pie|mindmap)\b/
const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'wbr'])

// 按换行拆分高亮后的 HTML，跨行未闭合的 span 在新行开头补齐、行尾闭合
function splitHighlightedLines(html) {
  const parts = html.split(/\r?\n/)
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop()
  const lines = []
  let carried = []
  parts.forEach(part => {
    const prefix = carried.map(tag => `<${tag}>`).join('')
    const suffix = carried
      .slice()
      .reverse()
      .map(tag => `</${tag}>`)
      .join('')
    const full = prefix + part
    lines.push(full + suffix)
    const stack = []
    const re = /<\/?([a-zA-Z][\w-]*)(\s[^>]*)?>/g
    let match
    while ((match = re.exec(full))) {
      const tag = match[1].toLowerCase()
      if (match[0].startsWith('</')) {
        const idx = stack.lastIndexOf(tag)
        if (idx >= 0) stack.splice(idx, 1)
      } else if (!match[0].endsWith('/>') && !VOID_TAGS.has(tag)) {
        stack.push(tag)
      }
    }
    carried = stack
  })
  return lines
}

export function applyCodeLineNumbers(pre) {
  if (
    !pre ||
    pre.classList.contains('vditor-ir__marker--pre') ||
    pre.classList.contains('vditor-wysiwyg__pre')
  ) {
    return
  }
  if (pre.closest('[data-type="math-block"], [data-type="html-block"]')) return
  if (pre.getAttribute('data-line-numbers') === '1' && pre.querySelector('.vditor-code-line'))
    return
  const code = pre.querySelector(':scope > code')
  if (!code || !code.innerHTML.trim()) return
  if (CHART_LANG.test(code.className || '')) return
  if (/language-math\b/.test(code.className || '')) return
  if (code.querySelector('.katex, .vditor-math')) return
  const lines = splitHighlightedLines(code.innerHTML)
  if (!lines.length || lines.length > 500) return
  code.innerHTML = lines
    .map((line, i) => `<span class="vditor-code-line" data-line="${i + 1}">${line || ' '}</span>`)
    .join('')
  code.setAttribute('data-line-numbers', '1')
  pre.setAttribute('data-line-numbers', '1')
}

export function applyCodeLineNumbersTo(root) {
  if (!root) return
  root
    .querySelectorAll(
      '.vditor-preview > .vditor-reset pre, .vditor-ir > .vditor-reset pre.vditor-ir__preview, .vditor-wysiwyg > .vditor-reset pre.vditor-wysiwyg__preview'
    )
    .forEach(applyCodeLineNumbers)
}
