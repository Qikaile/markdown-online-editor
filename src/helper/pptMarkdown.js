/** @format */

/* 将 PPT 预览页的 DOM 反向序列化为 Markdown，实现「PPT 手动编辑，源码自动更新」。
   - 顶层 section 之间用 --- 水平分页
   - 嵌套 section 之间用 -- 垂直分页
   - 支持标题、段落、列表、引用、表格、代码块与图片 */

function inlineToMd(node) {
  if (!node) return ''
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || ''
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const tag = node.tagName.toUpperCase()
  const children = Array.from(node.childNodes)
    .map(inlineToMd)
    .join('')
  if (tag === 'BR') return '\n'
  if (tag === 'STRONG' || tag === 'B') return children.trim() ? `**${children.trim()}**` : ''
  if (tag === 'EM' || tag === 'I') return children.trim() ? `*${children.trim()}*` : ''
  if (tag === 'CODE') return children.trim() ? `\`${children.trim()}\`` : ''
  if (tag === 'A') {
    const href = node.getAttribute('href') || ''
    return children.trim() && href ? `[${children.trim()}](${href})` : children
  }
  if (tag === 'DIV' || tag === 'P') return `\n${children}\n`
  return children
}

function normalizeLines(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function listToMd(el, ordered, indent) {
  const items = Array.from(el.children).filter(child => child.tagName === 'LI')
  return items
    .map((li, index) => {
      const nested = []
      const own = []
      Array.from(li.childNodes).forEach(node => {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node.tagName === 'UL' || node.tagName === 'OL')
        ) {
          nested.push(listToMd(node, node.tagName === 'OL', indent + '  '))
        } else {
          own.push(inlineToMd(node))
        }
      })
      const marker = ordered ? `${index + 1}. ` : '- '
      const head = indent + marker + normalizeLines(own.join('')).replace(/\n+/g, ' ')
      const tail = nested.length ? '\n' + nested.join('\n') : ''
      return head + tail
    })
    .join('\n')
}

function tableToMd(el) {
  const rows = Array.from(el.querySelectorAll('tr'))
  if (!rows.length) return ''
  const cellsOf = row =>
    Array.from(row.children)
      .filter(cell => cell.tagName === 'TH' || cell.tagName === 'TD')
      .map(cell =>
        normalizeLines(inlineToMd(cell))
          .replace(/\|/g, '\\|')
          .replace(/\n+/g, ' ')
      )
  const head = cellsOf(rows[0])
  if (!head.length) return ''
  const body = rows.slice(1).map(cellsOf)
  const lines = ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |']
  body.forEach(cells => {
    while (cells.length < head.length) cells.push('')
    lines.push('| ' + cells.slice(0, head.length).join(' | ') + ' |')
  })
  return lines.join('\n')
}

function blockToMd(el) {
  const tag = el.tagName.toUpperCase()
  if (/^H[1-6]$/.test(tag)) {
    return '#'.repeat(Number(tag[1])) + ' ' + normalizeLines(inlineToMd(el))
  }
  if (tag === 'P' || tag === 'DIV') return normalizeLines(inlineToMd(el))
  if (tag === 'UL') return listToMd(el, false, '')
  if (tag === 'OL') return listToMd(el, true, '')
  if (tag === 'BLOCKQUOTE') {
    const inner = Array.from(el.children)
      .map(blockToMd)
      .filter(Boolean)
      .join('\n\n')
    return normalizeLines(inner)
      .split('\n')
      .map(line => (line ? '> ' + line : '>'))
      .join('\n')
  }
  if (tag === 'PRE') {
    const code = el.querySelector('code')
    const langClass = code ? (code.className.match(/lang(?:uage)?-([a-z0-9+-]+)/i) || [])[1] : ''
    const text = code ? code.textContent || '' : el.textContent || ''
    return '```' + (langClass || '') + '\n' + text.replace(/\s+$/, '') + '\n```'
  }
  if (tag === 'TABLE') return tableToMd(el)
  if (tag === 'IMG') {
    const alt = el.getAttribute('alt') || ''
    const src = el.getAttribute('src') || ''
    return src ? `![${alt}](${src})` : ''
  }
  if (tag === 'HR') return '---'
  return normalizeLines(inlineToMd(el))
}

export function sectionToMarkdown(section) {
  if (!section) return ''
  return Array.from(section.children)
    .filter(el => !el.classList.contains('notes') && !el.classList.contains('slide-number'))
    .map(blockToMd)
    .filter(Boolean)
    .join('\n\n')
}

/** 将 reveal 的 .slides 容器序列化为完整 Markdown 文档 */
export function serializeSlidesToMarkdown(slides) {
  if (!slides) return ''
  const parts = []
  Array.from(slides.children).forEach(child => {
    if (child.tagName !== 'SECTION') return
    const nested = Array.from(child.children).filter(el => el.tagName === 'SECTION')
    if (nested.length) {
      parts.push(
        nested
          .map(sectionToMarkdown)
          .filter(Boolean)
          .join('\n\n--\n\n')
      )
    } else {
      parts.push(sectionToMarkdown(child))
    }
  })
  return (
    parts
      .filter(Boolean)
      .join('\n\n---\n\n')
      .trim() + '\n'
  )
}
