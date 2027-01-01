/** @format */

/* 将 OMML 公式注入 html-to-docx 生成的 .docx：
   先以纯文本占位符随 HTML 生成文档，再解压 word/document.xml 把占位符所在段落替换为
   Word 原生 m:oMath / m:oMathPara，公式即可在 Word / WPS 中双击编辑。 */

import JSZip from 'jszip'

const M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function mathPlaceholder(index) {
  return `[[OMML_INJECT_${index}]]`
}

function replaceToken(xml, token, ommlContent, displayMode) {
  if (!xml.includes(token)) return xml
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (displayMode) {
    const re = new RegExp(
      '<w:p\\b[^>]*>(?:(?!<\\/w:p>)[\\s\\S])*?' + escaped + '(?:(?!<\\/w:p>)[\\s\\S])*?<\\/w:p>',
      'g'
    )
    return xml.replace(
      re,
      `<w:p><m:oMathPara><m:oMath>${ommlContent}</m:oMath></m:oMathPara></w:p>`
    )
  }
  const re = new RegExp(
    '<w:r\\b[^>]*>(?:(?!<\\/w:r>)[\\s\\S])*?' + escaped + '(?:(?!<\\/w:r>)[\\s\\S])*?<\\/w:r>',
    'g'
  )
  return xml.replace(re, `<m:oMath>${ommlContent}</m:oMath>`)
}

/** 用 OMML 内容替换 docx 中的公式占位符，返回新的 Blob */
export async function injectOmmlIntoDocx(blob, items) {
  if (!items || !items.length) return blob
  const zip = await JSZip.loadAsync(blob)
  const docFile = zip.file('word/document.xml')
  if (!docFile) return blob
  let xml = await docFile.async('string')
  if (!/<w:document\b[^>]*xmlns:m=/.test(xml)) {
    xml = xml.replace(/<w:document\b/, `<w:document xmlns:m="${M_NS}"`)
  }
  items.forEach((item, index) => {
    if (!item.ommlContent) return
    xml = replaceToken(xml, mathPlaceholder(index), item.ommlContent, !!item.displayMode)
  })
  zip.file('word/document.xml', xml)
  const out = await zip.generateAsync({ type: 'blob', mimeType: DOCX_MIME, compression: 'DEFLATE' })
  return out instanceof Blob ? out : new Blob([out], { type: DOCX_MIME })
}
