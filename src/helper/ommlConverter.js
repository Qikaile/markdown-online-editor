/** @format */

/* MathML → Office Open XML Math（OMML）转换器。
   借助预览页已加载的 KaTeX 将 LaTeX 转成 MathML，再映射为 Word 原生可编辑的 m:oMath，
   避免引入体积较大的 MathJax，导出公式在 Word / WPS 中可直接编辑。 */

const M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math'

const BIG_OPERATORS = new Set(['∑', '∏', '∏', '∫', '∬', '∭', '∮', '⋃', '⋂', '⋁', '⋀', '⨁', '⨂'])
const ACCENTS = new Set(['^', '¯', '~', '→', '←', '⇒', '¨', '˙', '˘', '⃗', '⌒'])

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function run(text, style) {
  const pr = style ? `<m:rPr><m:sty m:val="${style}"/></m:rPr>` : ''
  return `<m:r>${pr}<m:t xml:space="preserve">${esc(text)}</m:t></m:r>`
}

function wrap(tag, inner, pr) {
  return `<m:${tag}>${pr || ''}${inner}</m:${tag}>`
}

function childrenOf(node) {
  return Array.from(node.childNodes)
    .filter(child => child.nodeType === 1)
    .map(convertNode)
    .join('')
}

function textOf(node) {
  return (node.textContent || '').trim()
}

function convertNode(node) {
  const tag = node.localName || node.nodeName
  switch (tag) {
    case 'math':
    case 'semantics':
    case 'mrow':
    case 'mstyle':
    case 'mpadded':
    case 'menclose':
    case 'merror':
    case 'mphantom':
      return childrenOf(node)
    case 'annotation':
    case 'annotation-xml':
    case 'maligngroup':
    case 'malignmark':
      return ''
    case 'mi': {
      const variant = node.getAttribute('mathvariant') || ''
      const style = /normal|bold|double-struck|fraktur|script|monospace/i.test(variant)
        ? /bold/i.test(variant)
          ? 'b'
          : 'p'
        : 'i'
      return run(textOf(node), style)
    }
    case 'mn':
    case 'mtext':
    case 'ms':
      return run(textOf(node), 'p')
    case 'mo': {
      const text = textOf(node)
      // 大运算符在 OMML 中由 m:nary 承载，普通情形按正体文本输出
      if (BIG_OPERATORS.has(text)) return run(text, 'p')
      return run(text, 'p')
    }
    case 'mspace': {
      const width = parseFloat(node.getAttribute('width') || '0')
      const spaces = Math.max(0, Math.min(6, Math.round(width * 4)))
      return spaces ? run(' '.repeat(spaces), 'p') : ''
    }
    case 'mfrac': {
      const kids = Array.from(node.children)
      const num = kids[0] ? convertNode(kids[0]) : ''
      const den = kids[1] ? convertNode(kids[1]) : ''
      const pr = '<m:fPr><m:type m:val="bar"/></m:fPr>'
      return wrap('f', `<m:num>${num}</m:num><m:den>${den}</m:den>`, pr)
    }
    case 'msup': {
      const kids = Array.from(node.children)
      return wrap(
        'sSup',
        `<m:e>${kids[0] ? convertNode(kids[0]) : ''}</m:e><m:sup>${
          kids[1] ? convertNode(kids[1]) : ''
        }</m:sup>`
      )
    }
    case 'msub': {
      const kids = Array.from(node.children)
      return wrap(
        'sSub',
        `<m:e>${kids[0] ? convertNode(kids[0]) : ''}</m:e><m:sub>${
          kids[1] ? convertNode(kids[1]) : ''
        }</m:sub>`
      )
    }
    case 'msubsup': {
      const kids = Array.from(node.children)
      return wrap(
        'sSubSup',
        `<m:e>${kids[0] ? convertNode(kids[0]) : ''}</m:e><m:sub>${
          kids[1] ? convertNode(kids[1]) : ''
        }</m:sub><m:sup>${kids[2] ? convertNode(kids[2]) : ''}</m:sup>`
      )
    }
    case 'msqrt': {
      const pr = '<m:radPr><m:degHide m:val="1"/></m:radPr>'
      return wrap('rad', `<m:deg/>${wrap('e', childrenOf(node))}`, pr)
    }
    case 'mroot': {
      const kids = Array.from(node.children)
      return wrap(
        'rad',
        `<m:deg>${kids[1] ? convertNode(kids[1]) : ''}</m:deg><m:e>${
          kids[0] ? convertNode(kids[0]) : ''
        }</m:e>`
      )
    }
    case 'mfenced': {
      const beg = node.getAttribute('open') || '('
      const end = node.getAttribute('close') || ')'
      const pr = `<m:dPr><m:begChr m:val="${esc(beg)}"/><m:endChr m:val="${esc(end)}"/></m:dPr>`
      return wrap('d', wrap('e', childrenOf(node)), pr)
    }
    case 'munder':
    case 'mover':
    case 'munderover': {
      const kids = Array.from(node.children)
      const base = kids[0]
      const baseText = base ? textOf(base) : ''
      const sub = tag !== 'mover' && kids[1] ? convertNode(kids[1]) : ''
      const sup =
        tag !== 'munder' && kids[kids.length - 1] ? convertNode(kids[kids.length - 1]) : ''
      const baseXml = base ? convertNode(base) : ''

      if (tag === 'mover' && ACCENTS.has(baseText)) {
        if (baseText === '¯') {
          return wrap('bar', wrap('e', sup), '<m:barPr><m:pos m:val="top"/></m:barPr>')
        }
        const pr = `<m:accPr><m:chr m:val="${esc(baseText)}"/></m:accPr>`
        return wrap('acc', wrap('e', sup), pr)
      }
      if (sup && !sub) return wrap('limUpp', `<m:e>${baseXml}</m:e><m:lim>${sup}</m:lim>`)
      if (sub && !sup) return wrap('limLow', `<m:e>${baseXml}</m:e><m:lim>${sub}</m:lim>`)
      return wrap(
        'limUpp',
        `<m:e>${wrap(
          'limLow',
          `<m:e>${baseXml}</m:e><m:lim>${sub}</m:lim>`
        )}</m:e><m:lim>${sup}</m:lim>`
      )
    }
    case 'mtable': {
      const rows = Array.from(node.children).filter(el => el.localName === 'mtr')
      const inner = rows
        .map(row => {
          const cells = Array.from(row.children)
            .filter(el => el.localName === 'mtd')
            .map(convertNode)
            .join(run('   ', 'p'))
          return wrap('e', cells || run(' ', 'p'))
        })
        .join('')
      return wrap('eqArr', inner)
    }
    case 'mtr':
    case 'mtd':
      return childrenOf(node)
    default:
      return childrenOf(node)
  }
}

/** 将 MathML 字符串转换为 OMML 片段（不含 m:oMath 外层） */
export function mathMlToOmmlContent(mathMlString) {
  if (!mathMlString) return ''
  const doc = new DOMParser().parseFromString(mathMlString, 'application/xml')
  if (doc.querySelector('parsererror')) return ''
  const root = doc.documentElement
  if (!root) return ''
  return childrenOf(root)
}

/** 将 MathML 字符串包装为 Word 可编辑公式节点 */
export function mathMlToOmml(mathMlString, displayMode) {
  const inner = mathMlToOmmlContent(mathMlString)
  if (!inner) return ''
  const math = `<m:oMath xmlns:m="${M_NS}">${inner}</m:oMath>`
  return displayMode ? `<m:oMathPara xmlns:m="${M_NS}">${math}</m:oMathPara>` : math
}

/** 借助 KaTeX 将 LaTeX 转成 MathML 字符串 */
export function latexToMathMl(latex, displayMode) {
  if (!window.katex || !latex) return ''
  const html = window.katex.renderToString(latex, {
    displayMode: !!displayMode,
    output: 'mathml',
    throwOnError: false,
    strict: 'ignore'
  })
  const match = html.match(/<math\b[\s\S]*?<\/math>/i)
  return match ? match[0] : ''
}
