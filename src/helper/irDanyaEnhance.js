/**
 * /* 即时渲染（IR）模式的 danya 视觉增强。
 *    Vditor 3.4.6 的 IR 编辑器以 DOM 作为 Markdown 源码，无法像分屏预览那样通过
 *    preview.transform 替换节点。这里只做不改动文本内容的结构包装：把提示前缀、
 *    ==高亮== 标记和内联 HTML 标记包进展示用 span，DOM2Md 读取 textContent 时
 *    仍得到原始 Markdown，保证编辑与模式切换不丢源码。
 *
 * @format
 */

import { ALERT_MAP, tintWithWhite } from './danyaTransform'

const ALERT_TYPES = Object.keys(ALERT_MAP)
  .join('|')
  .toUpperCase()
const SIMPLE_HEAD = new RegExp(
  `^[ \\t]*\\[!(${ALERT_TYPES})(?:[ \\t]*\\|[ \\t]*(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})))?\\][ \\t]*`,
  'i'
)
const TAG_COLORS = {
  red: '#cf3f45',
  yellow: '#a87916',
  green: '#38843a',
  blue: '#2563c4',
  gray: '#6b7280'
}

function classify(line) {
  if (/^\s*!>/.test(line)) return { kind: 'emphasis', prefix: line.match(/^\s*!>\s*/)[0] }
  if (/^\s*\?>/.test(line)) return { kind: 'plain', prefix: line.match(/^\s*\?>\s*/)[0] }
  const m = line.match(SIMPLE_HEAD)
  if (!m) return null
  const type = m[1].toLowerCase()
  const cfg = ALERT_MAP[type]
  if (!cfg) return null
  const color = m[2] || ''
  return { kind: 'alert', cfg, color, prefix: m[0] }
}

function applyAlertStyle(el, info) {
  el.classList.add('ir-alert')
  if (info.kind === 'emphasis') {
    el.classList.add('ir-alert-emphasis')
    return
  }
  if (info.kind === 'plain') {
    el.classList.add('ir-alert-plain')
    if (info.color) {
      el.style.setProperty('--alert-bar', info.color)
      el.style.setProperty('--alert-bg', tintWithWhite(info.color, 0.08))
    }
    return
  }
  el.classList.add('md-alert', info.cfg.cls)
  if (info.cfg.label) el.setAttribute('data-alert-label', info.cfg.label)
  const iconMap = {
    'md-alert-note': 'i',
    'md-alert-warning': '!',
    'md-alert-caution': '!',
    'md-alert-danger': '!',
    'md-alert-tip': ''
  }
  if (info.cfg.cls === 'md-alert-tip') el.setAttribute('data-alert-icon', 'tip')
  else if (iconMap[info.cfg.cls]) el.setAttribute('data-alert-icon', iconMap[info.cfg.cls])
  if (info.color && info.cfg.noIcon) {
    el.style.setProperty('--alert-bar', info.color)
    el.style.setProperty('--alert-bg', tintWithWhite(info.color, 0.08))
  }
}

/** 记录光标在元素文本流中的字符偏移，增强重排后原位恢复 */
function captureCaretIn(el) {
  const sel = window.getSelection && window.getSelection()
  if (!sel || !sel.rangeCount || !el.contains(sel.anchorNode)) return null
  const range = sel.getRangeAt(0)
  const pre = document.createRange()
  pre.selectNodeContents(el)
  try {
    pre.setEnd(range.startContainer, range.startOffset)
  } catch (err) {
    return null
  }
  return pre.toString().replace(/\u200b/g, '').length
}

function restoreCaretIn(el, offset) {
  if (offset === null || !el) return
  const sel = window.getSelection && window.getSelection()
  if (!sel) return
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let node
  let pos = 0
  while ((node = walker.nextNode())) {
    const clean = (node.nodeValue || '').replace(/\u200b/g, '')
    if (offset <= pos + clean.length) {
      const rel = offset - pos
      let off = 0
      let count = 0
      while (off < node.nodeValue.length && count < rel) {
        if (node.nodeValue[off] !== '\u200b') count += 1
        off += 1
      }
      const range = document.createRange()
      range.setStart(node, Math.min(off, node.nodeValue.length))
      range.collapse(true)
      sel.removeAllRanges()
      sel.addRange(range)
      return
    }
    pos += clean.length
  }
}

function wrapPrefix(parent, prefix) {
  const first = parent.firstChild
  if (!first || first.nodeType !== Node.TEXT_NODE) return false
  if (!first.nodeValue.startsWith(prefix)) return false
  const caret = captureCaretIn(parent)
  const rest = first.nodeValue.slice(prefix.length)
  const marker = document.createElement('span')
  marker.className = 'ir-alert-prefix'
  marker.textContent = prefix
  first.nodeValue = rest
  parent.insertBefore(marker, first)
  restoreCaretIn(parent, caret)
  return true
}

function enhanceSingleLine(el) {
  const text = el.textContent || ''
  const info = classify(text)
  if (!info) return false
  applyAlertStyle(el, info)
  wrapPrefix(el, info.prefix)
  return true
}

function enhanceMultiLineParagraph(p) {
  const text = p.textContent || ''
  if (!text.includes('\n')) return enhanceSingleLine(p)
  const lines = text.split('\n')
  const heads = lines.map(line => classify(line))
  if (!heads.some(Boolean)) return false
  // 含 Vditor 行内节点时只增强首行，避免重建节点破坏行内源码
  if (p.querySelector('[data-type]')) return enhanceSingleLine(p)
  // 预计算每行归属：提示栏首行之后的连续正文行并入同一提示栏框内
  const kinds = []
  lines.forEach((line, idx) => {
    if (heads[idx]) {
      kinds[idx] = 'head'
      return
    }
    let prev = idx - 1
    while (prev >= 0 && kinds[prev] === 'blank') prev -= 1
    if (prev >= 0 && (kinds[prev] === 'head' || kinds[prev] === 'continuation')) {
      if (!line.trim()) kinds[idx] = 'blank'
      else if (/^\s*(?:#{1,6}\s|```|~~~|\||[-*+]\s|\d+\.\s)/.test(line)) kinds[idx] = 'plain'
      else kinds[idx] = 'continuation'
    } else {
      kinds[idx] = 'plain'
    }
  })
  const caret = captureCaretIn(p)
  p.textContent = ''
  let currentInfo = null
  lines.forEach((line, idx) => {
    const kind = kinds[idx]
    const row = document.createElement('span')
    if (kind === 'head') {
      currentInfo = heads[idx]
      row.className = 'ir-alert-line'
      applyAlertStyle(row, currentInfo)
      const marker = document.createElement('span')
      marker.className = 'ir-alert-prefix'
      marker.textContent = currentInfo.prefix
      row.appendChild(marker)
      row.appendChild(document.createTextNode(line.slice(currentInfo.prefix.length)))
    } else if (kind === 'continuation' && currentInfo) {
      row.className = 'ir-alert-line ir-alert-continuation'
      applyAlertStyle(row, currentInfo)
      row.appendChild(document.createTextNode(line))
    } else {
      row.className = 'ir-alert-text-line'
      row.appendChild(document.createTextNode(line))
    }
    p.appendChild(row)
    if (idx < lines.length - 1) p.appendChild(document.createTextNode('\n'))
  })
  Array.from(p.querySelectorAll('.ir-alert-line')).forEach((row, idx, all) => {
    const hasNext = all[idx + 1] && all[idx + 1].classList.contains('ir-alert-continuation')
    const isCont = row.classList.contains('ir-alert-continuation')
    const hasContNext =
      isCont && all[idx + 1] && all[idx + 1].classList.contains('ir-alert-continuation')
    if (hasNext) row.classList.add('ir-alert-group-start')
    if (isCont && !hasContNext) row.classList.add('ir-alert-group-end')
  })
  restoreCaretIn(p, caret)
  return true
}

function enhanceBlockquote(bq) {
  const first = bq.querySelector('p')
  if (!first) return
  const info = classify(first.textContent || '')
  if (!info || info.kind !== 'alert') return
  applyAlertStyle(bq, info)
  wrapPrefix(first, info.prefix)
}

function markerText(node) {
  return (node.textContent || '').replace(/^\u200b/, '')
}

function appendBody(node, wrap) {
  if (node.nodeType === Node.TEXT_NODE && node.nodeValue.startsWith('\u200b')) {
    const body = node.nodeValue.slice(1)
    node.nodeValue = '\u200b'
    if (body) wrap.appendChild(document.createTextNode(body))
    return
  }
  wrap.appendChild(node)
}

function enhanceInline(el, mode) {
  const openRe = /^<(font|span|kbd|u)(\s[^>]*)?>$/
  const holder =
    mode === 'wysiwyg' ? 'span[data-type="html-inline"]' : 'span[data-type="inline-node"]'
  const markerSelector =
    mode === 'wysiwyg'
      ? ':scope > span[data-type="html-inline"] > code[data-type="html-inline"]'
      : ':scope > span[data-type="inline-node"] > code.vditor-ir__marker'
  const markers = Array.from(el.querySelectorAll(markerSelector))
  for (let i = 0; i < markers.length; i++) {
    const open = markerText(markers[i]).match(openRe)
    if (!open) continue
    const tag = open[1]
    const attrs = open[2] || ''
    let closeIdx = -1
    for (let j = i + 1; j < markers.length; j++) {
      if (markerText(markers[j]).trim() === `</${tag}>`) {
        closeIdx = j
        break
      }
    }
    if (closeIdx < 0) continue
    const start = markers[i].closest(holder)
    const end = markers[closeIdx].closest(holder)
    markers[i].classList.add('ir-html-marker')
    markers[closeIdx].classList.add('ir-html-marker')
    // IR 下 Vditor 已把 kbd 渲染为真实 kbd 元素，隐藏标记即可，无需再包一层
    if (tag === 'kbd' && mode === 'ir') {
      i = closeIdx
      continue
    }
    const between = []
    let cur = start.nextSibling
    while (cur && cur !== end) {
      between.push(cur)
      cur = cur.nextSibling
    }
    const wrap = document.createElement('span')
    if (tag === 'font') {
      wrap.className = 'ir-font-tag'
      const title = attrs.match(/title\s*=\s*["']([^"']+)["']/i)
      const style = attrs.match(/style\s*=\s*["']([^"']+)["']/i)
      if (title && TAG_COLORS[title[1].toLowerCase()]) {
        wrap.style.color = TAG_COLORS[title[1].toLowerCase()]
        wrap.style.backgroundColor = tintWithWhite(TAG_COLORS[title[1].toLowerCase()], 0.12)
      }
      if (style && /background-color\s*:\s*#[0-9a-fA-F]{3,6}/i.test(style[1])) {
        const color = style[1].match(/background-color\s*:\s*(#[0-9a-fA-F]{3,6})/i)[1]
        wrap.style.backgroundColor = color
        wrap.style.color = '#ffffff'
      }
    } else if (tag === 'kbd') {
      // 用展示用 span 而非真实 kbd 元素，避免 WYSIWYG 的 DOM2Md 重复输出一层标签
      wrap.className = 'ir-kbd-tag'
    } else if (tag === 'u') {
      wrap.className = 'ir-u-tag'
    } else {
      wrap.className = 'ir-span-alt'
      const alt = attrs.match(/alt\s*=\s*["']([^"']+)["']/i)
      if (alt) wrap.setAttribute('data-alt', alt[1].toLowerCase())
    }
    between.forEach(node => appendBody(node, wrap))
    start.parentNode.insertBefore(wrap, end)
    i = closeIdx
  }
}

function enhanceHighlights(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!/==[^=\s][^=]*?==/.test(node.nodeValue || '')) return NodeFilter.FILTER_REJECT
      let p = node.parentElement
      while (p && p !== root) {
        if (p.classList.contains('ir-alert-prefix') || p.classList.contains('ir-html-marker')) {
          return NodeFilter.FILTER_REJECT
        }
        p = p.parentElement
      }
      return NodeFilter.FILTER_ACCEPT
    }
  })
  const targets = []
  let node
  while ((node = walker.nextNode())) targets.push(node)
  targets.forEach(textNode => {
    const frag = document.createDocumentFragment()
    const re = /==([^=\s][^=]*?[^=\s]|[^=\s])==/g
    let last = 0
    let m
    while ((m = re.exec(textNode.nodeValue))) {
      if (m.index > last)
        frag.appendChild(document.createTextNode(textNode.nodeValue.slice(last, m.index)))
      const wrap = document.createElement('span')
      wrap.className = 'ir-mark'
      const open = document.createElement('span')
      open.className = 'ir-mark-marker'
      open.textContent = '=='
      const body = document.createElement('span')
      body.textContent = m[1]
      const close = document.createElement('span')
      close.className = 'ir-mark-marker'
      close.textContent = '=='
      wrap.appendChild(open)
      wrap.appendChild(body)
      wrap.appendChild(close)
      frag.appendChild(wrap)
      last = m.index + m[0].length
    }
    if (last < textNode.nodeValue.length) {
      frag.appendChild(document.createTextNode(textNode.nodeValue.slice(last)))
    }
    textNode.parentNode.replaceChild(frag, textNode)
  })
}

function textSig(text) {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0
  }
  return `${text.length}-${hash}`
}

function enhanceReset(reset, mode) {
  if (!reset) return
  const flag = mode === 'wysiwyg' ? 'wysDanya' : 'irDanya'
  const inlineFlag = mode === 'wysiwyg' ? 'wysInline' : 'irInline'
  Array.from(reset.children).forEach(el => {
    const sig = textSig(el.textContent || '')
    // 提示栏单行变多行、或多行增删时都需重新分组，因此按内容签名判断是否需要重算
    if (el.dataset[flag] !== sig) {
      el.dataset[flag] = sig
      if (el.tagName === 'P') enhanceMultiLineParagraph(el)
      else if (el.tagName === 'BLOCKQUOTE') enhanceBlockquote(el)
    }
    if (el.dataset[inlineFlag] !== '1' && !el.querySelector('.ir-alert-line')) {
      el.dataset[inlineFlag] = '1'
      if (el.tagName === 'P' || el.tagName === 'BLOCKQUOTE') {
        enhanceInline(el, mode)
        enhanceHighlights(el)
      }
    }
  })
}

export function applyIrDanyaEnhance(root) {
  if (!root) return
  enhanceReset(root.querySelector('.vditor-ir > .vditor-reset'), 'ir')
  enhanceReset(root.querySelector('.vditor-wysiwyg > .vditor-reset'), 'wysiwyg')
}
