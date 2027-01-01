/** @format */

/* Word 导出样式补齐：html-to-docx 只解析部分内联样式（不支持 text-indent、段落边框等），
   在生成的 document.xml 上做一次后处理，让导出文档更贴近 danya 预览：
   1. 西文字体统一为 Times New Roman，中文按正文宋体 / 标题黑体拆分；
   2. 顶层正文段落补首行缩进 2 字符；
   3. 一级标题补青绿细下划线，引用块与提示栏补左侧色条；
   4. 表格改为三线表（去掉竖线与内部行线，仅保留顶线、表头线、底线）。
   所有替换都带兜底：解析失败时返回原始文档，不影响正常导出。 */

import JSZip from 'jszip'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function decodeXml(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (m, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
}

function paragraphText(xml) {
  const pieces = []
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g
  let m
  while ((m = re.exec(xml))) pieces.push(decodeXml(m[1]))
  return pieces.join('')
}

function compact(text) {
  return String(text || '').replace(/\s+/g, '')
}

/** 在段落 pPr 中写入边框与缩进，保持 pPr 子元素的基本顺序 */
function patchParagraph(p, opts) {
  let out = p
  const hasPPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.test(out)
  if (!hasPPr) {
    out = out.replace(/^(<w:p\b[^>]*>)/, '$1<w:pPr></w:pPr>')
  }
  if (opts.borderLeft || opts.borderBottom) {
    const parts = []
    if (opts.borderLeft) {
      const b = opts.borderLeft
      parts.push(
        `<w:left w:val="single" w:sz="${b.sz}" w:space="8" w:color="${b.color}"/>`
      )
    }
    if (opts.borderBottom) {
      const b = opts.borderBottom
      parts.push(
        `<w:bottom w:val="single" w:sz="${b.sz}" w:space="4" w:color="${b.color}"/>`
      )
    }
    const pBdr = `<w:pBdr>${parts.join('')}</w:pBdr>`
    // pBdr 位于 pStyle / numPr 之后，shd / spacing / ind 之前
    out = out.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (all, inner) => {
      const m = inner.match(/^(<w:pStyle\b[^>]*\/>|<w:numPr>[\s\S]*?<\/w:numPr>)*/)
      const head = m ? m[0] : ''
      const rest = inner.slice(head.length)
      return `<w:pPr>${head}${pBdr}${rest}</w:pPr>`
    })
  }
  if (opts.firstLine > 0) {
    if (/<w:ind\b[^>]*\/>/.test(out)) {
      out = out.replace(/<w:ind\b([^>]*)\/>/, (all, attrs) => {
        if (/w:firstLine=/.test(attrs)) return all
        return `<w:ind${attrs} w:firstLine="${opts.firstLine}"/>`
      })
    } else {
      out = out.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (all, inner) => {
        const ind = `<w:ind w:firstLine="${opts.firstLine}"/>`
        const idx = inner.search(/<w:(?:jc|spacing|rPr)\b/)
        if (idx >= 0) return `<w:pPr>${inner.slice(0, idx)}${ind}${inner.slice(idx)}</w:pPr>`
        return `<w:pPr>${inner}${ind}</w:pPr>`
      })
    }
  }
  return out
}

function patchFonts(xml) {
  return xml.replace(/<w:rFonts\b[^>]*\/>/g, tag => {
    const eastAsia = (tag.match(/w:eastAsia="([^"]*)"/) || [])[1] || ''
    const ascii = (tag.match(/w:ascii="([^"]*)"/) || [])[1] || ''
    const cjk = /SimSun|SimHei|宋体|黑体/.test(eastAsia) ? eastAsia : /SimSun|SimHei|宋体|黑体/.test(ascii) ? ascii : ''
    if (!cjk) return tag
    return `<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="${cjk}" w:cs="${cjk}"/>`
  })
}

function patchTables(xml, tableSpec) {
  if (!tableSpec) return xml
  const { top, headerBottom, bottom, color } = tableSpec
  const border = (side, sz) =>
    `<w:${side} w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>`
  const nil = side => `<w:${side} w:val="nil"/>`
  return xml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, tbl => {
    let out = tbl.replace(
      /<w:tblBorders>[\s\S]*?<\/w:tblBorders>/,
      `<w:tblBorders>${nil('top')}${nil('left')}${nil('bottom')}${nil('right')}${nil('insideH')}${nil('insideV')}</w:tblBorders>`
    )
    const rows = out.match(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g) || []
    if (!rows.length) return out
    const total = rows.length
    const newRows = rows.map((row, r) => {
      const newRow = row.replace(/<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g, tc => {
        let cell = tc.replace(/<w:tcBorders>[\s\S]*?<\/w:tcBorders>/, '')
        const parts = [nil('left'), nil('right')]
        if (r === 0 && top > 0) parts.push(border('top', top))
        if (r === 0 && total > 1 && headerBottom > 0) parts.push(border('bottom', headerBottom))
        if (r === total - 1 && bottom > 0) parts.push(border('bottom', bottom))
        const borders = `<w:tcBorders>${parts.join('')}</w:tcBorders>`
        if (/<w:tcPr>/.test(cell)) {
          cell = cell.replace(/<w:tcPr>([\s\S]*?)<\/w:tcPr>/, (all, inner) => {
            const m = inner.match(/^(<w:tcW\b[^>]*\/>|<w:gridSpan\b[^>]*\/>)*/)
            const head = m ? m[0] : ''
            return `<w:tcPr>${head}${borders}${inner.slice(head.length)}</w:tcPr>`
          })
        } else {
          cell = cell.replace(/^(<w:tc\b[^>]*>)/, `$1<w:tcPr>${borders}</w:tcPr>`)
        }
        return cell
      })
      return newRow
    })
    // 逐个替换原始行，避免行文本重复导致全局替换错位
    let idx = 0
    out = out.replace(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g, () => newRows[idx++] || '')
    return out
  })
}

/**
 * @param {Blob} blob html-to-docx 生成的文档
 * @param {object} spec 由 exportWord 从预览 DOM 收集的样式描述
 */
export async function injectDocxStyles(blob, spec) {
  if (!spec) return blob
  try {
    const zip = await JSZip.loadAsync(blob)
    const docFile = zip.file('word/document.xml')
    if (!docFile) return blob
    let xml = await docFile.async('string')

    xml = patchFonts(xml)

    const items = Array.isArray(spec.items) ? spec.items.slice() : []
    const headingBorder = spec.headingBorder
    let cursor = 0
    xml = xml.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, p => {
      const text = paragraphText(p)
      const key = compact(text)
      // 标题段落按样式匹配
      if (headingBorder && /<w:pStyle w:val="Heading1"\/>/.test(p)) {
        return patchParagraph(p, { borderBottom: headingBorder })
      }
      if (!key) return p
      // 按文档顺序查找下一个匹配项（允许少量文本差异，向后查找）
      let matchIdx = -1
      for (let i = cursor; i < items.length && i < cursor + 12; i++) {
        const item = items[i]
        if (item.text === key || (item.prefix && key.startsWith(item.prefix))) {
          matchIdx = i
          break
        }
      }
      if (matchIdx < 0) return p
      const item = items[matchIdx]
      cursor = matchIdx + 1
      return patchParagraph(p, item)
    })

    if (spec.table) xml = patchTables(xml, spec.table)

    zip.file('word/document.xml', xml)
    const out = await zip.generateAsync({ type: 'blob', mimeType: DOCX_MIME, compression: 'DEFLATE' })
    return out instanceof Blob ? out : new Blob([out], { type: DOCX_MIME })
  } catch (e) {
    return blob
  }
}
