/** @format */

/* 把预览正文按 A4 纸张高度分页，供 PDF / Word 预览与打印导出共用。
   页面高度由 .doc-page 的固定高度决定，超出的块级元素顺延到下一页；
   表格按行拆分并自动重复表头；单个超过整页的块允许该页增高，避免内容被裁切。 */

function createPage(container) {
  const page = document.createElement('div')
  page.className = 'doc-page'
  const body = document.createElement('div')
  body.className = 'vditor-preview doc-page__body'
  const reset = document.createElement('div')
  reset.className = 'vditor-reset'
  body.appendChild(reset)
  const number = document.createElement('div')
  number.className = 'doc-page__number'
  page.appendChild(body)
  page.appendChild(number)
  container.appendChild(page)
  return { page, body, reset, number, full: false }
}

export function paginateDocument(container, html, options = {}) {
  const mode = options.mode === 'word' ? 'word' : 'pdf'
  container.className = `doc-preview-pages doc-preview--${mode}`
  container.innerHTML = ''

  const pages = []
  let current = null

  const newPage = () => {
    current = createPage(container)
    pages.push(current)
    return current
  }

  const isOverflow = () => current.reset.scrollHeight > current.body.clientHeight + 1

  // 单个块超过整页时允许页面增高，并标记该页已写满，后续内容另起一页
  const growPage = () => {
    current.page.style.height = 'auto'
    current.page.style.minHeight = '1123px'
    current.full = true
  }

  newPage()

  const source = document.createElement('div')
  source.innerHTML = html
  const nodes = Array.from(source.childNodes).filter(
    node => node.nodeType !== 3 || (node.nodeValue || '').trim()
  )

  const appendTable = table => {
    current.reset.appendChild(table)
    if (!isOverflow()) return
    current.reset.removeChild(table)
    if (current.reset.childNodes.length) newPage()

    const thead = table.querySelector('thead')
    const tbody = table.querySelector('tbody')
    const rowParent = tbody || table
    const rows = Array.from(rowParent.children).filter(child => child.tagName === 'TR')
    if (!rows.length) {
      current.reset.appendChild(table)
      if (isOverflow()) growPage()
      return
    }

    const buildShell = () => {
      const shell = document.createElement('table')
      if (table.className) shell.className = table.className
      const style = table.getAttribute('style')
      if (style) shell.setAttribute('style', style)
      if (thead) shell.appendChild(thead.cloneNode(true))
      const tb = document.createElement('tbody')
      shell.appendChild(tb)
      current.reset.appendChild(shell)
      return { shell, tb }
    }

    let part = buildShell()
    if (isOverflow()) {
      // 表头本身异常高大时退化为整表放置
      current.reset.removeChild(part.shell)
      current.reset.appendChild(table)
      growPage()
      return
    }

    let index = 0
    while (index < rows.length) {
      const row = rows[index].cloneNode(true)
      part.tb.appendChild(row)
      if (!isOverflow()) {
        index += 1
        continue
      }
      part.tb.removeChild(row)
      if (!part.tb.children.length) {
        // 单行就超过整页：保留在该页并允许增高，后续行另起一页
        part.tb.appendChild(row)
        index += 1
        if (isOverflow()) growPage()
        newPage()
        part = buildShell()
        if (isOverflow()) {
          current.reset.removeChild(part.shell)
          return
        }
        continue
      }
      newPage()
      part = buildShell()
      if (isOverflow()) {
        current.reset.removeChild(part.shell)
        return
      }
    }
    if (part.tb && !part.tb.children.length) current.reset.removeChild(part.shell)
  }

  for (const node of nodes) {
    if (current.full) newPage()

    if (node.nodeType === 3) {
      current.reset.appendChild(node)
      if (!isOverflow()) continue
      if (current.reset.childNodes.length === 1) {
        growPage()
      } else {
        current.reset.removeChild(node)
        newPage()
        current.reset.appendChild(node)
      }
      continue
    }

    if (node.tagName === 'TABLE') {
      appendTable(node)
      continue
    }

    current.reset.appendChild(node)
    if (!isOverflow()) continue
    if (current.reset.childNodes.length === 1) {
      growPage()
    } else {
      current.reset.removeChild(node)
      newPage()
      current.reset.appendChild(node)
      if (isOverflow()) growPage()
    }
  }

  // 去掉末尾多余的空页
  if (pages.length > 1) {
    const last = pages[pages.length - 1]
    if (!last.reset.childNodes.length) {
      last.page.remove()
      pages.pop()
    }
  }

  pages.forEach((item, index) => {
    item.number.textContent = `${index + 1} / ${pages.length}`
  })

  return { pageCount: pages.length, pages }
}
