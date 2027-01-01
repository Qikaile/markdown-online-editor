/**
 * 行内格式开关：下划线与删除线再次点击时取消格式，不重复嵌套标签。
 * 变更统一作用于 Markdown 源码，编辑三模式、预览与导出保持一致。
 *
 * @format
 */

const UNDERLINE_OPEN = '<u>'
const UNDERLINE_CLOSE = '</u>'
const STRIKE_MARK = '~~'
const HIDDEN_MARKER = '.ir-alert-prefix, .ir-html-marker, .ir-mark-marker'

function editableFor(root, mode) {
  if (!root) return null
  if (mode === 'sv') return root.querySelector('.vditor-sv')
  if (mode === 'ir') return root.querySelector('.vditor-ir > .vditor-reset')
  return root.querySelector('.vditor-wysiwyg > .vditor-reset')
}

function domRange(editable) {
  const sel = window.getSelection && window.getSelection()
  if (!editable || !sel || !sel.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!editable.contains(range.startContainer) || !editable.contains(range.endContainer)) {
    return null
  }
  return range
}

function offsetsInEditable(editable, range) {
  const pre = range.cloneRange()
  pre.selectNodeContents(editable)
  pre.setEnd(range.startContainer, range.startOffset)
  const start = pre.toString().length
  return { start, end: start + range.toString().length }
}

function fenceRanges(md) {
  const ranges = []
  const lines = md.split('\n')
  let offset = 0
  let fenceStart = -1
  lines.forEach(line => {
    if (/^\s*(```|~~~)/.test(line)) {
      if (fenceStart < 0) fenceStart = offset
      else {
        ranges.push([fenceStart, offset + line.length])
        fenceStart = -1
      }
    }
    offset += line.length + 1
  })
  if (fenceStart >= 0) ranges.push([fenceStart, md.length])
  return ranges
}

function inRanges(ranges, pos) {
  return ranges.some(([from, to]) => pos >= from && pos < to)
}

function findTextInSource(md, text, fences, hint) {
  if (!text) return -1
  let idx = -1
  let best = -1
  let bestScore = Infinity
  while ((idx = md.indexOf(text, idx + 1)) >= 0) {
    if (inRanges(fences, idx) || inRanges(fences, idx + text.length - 1)) continue
    if (hint === undefined) return idx
    const score = Math.abs(idx - hint)
    if (score < bestScore) {
      best = idx
      bestScore = score
      if (score === 0) return best
    }
  }
  return best
}

/** 源码中所有目标格式的区间：[开标签起, 正文起, 正文止, 闭标签止] */
function formatSpans(md, kind) {
  const spans = []
  if (kind === 'underline') {
    const re = /<u(?:\s[^>]*)?>([\s\S]*?)<\/u>/g
    let m
    while ((m = re.exec(md))) {
      spans.push({
        openStart: m.index,
        innerStart: m.index + m[0].indexOf('>') + 1,
        innerEnd: m.index + m[0].length - UNDERLINE_CLOSE.length,
        closeEnd: m.index + m[0].length,
        open: UNDERLINE_OPEN,
        close: UNDERLINE_CLOSE
      })
    }
    return spans
  }
  // 忽略代码围栏与行内代码中的 ~~（例如位运算或示例标记），只识别真正的删除线
  const inlineCodes = []
  const codeRe = /`+[^`]*`+/g
  let codeMatch
  while ((codeMatch = codeRe.exec(md))) {
    inlineCodes.push([codeMatch.index, codeMatch.index + codeMatch[0].length])
  }
  const skip = fenceRanges(md).concat(inlineCodes)
  const inSkip = pos => skip.some(([from, to]) => pos >= from && pos < to)
  let i = 0
  while (i < md.length) {
    const open = md.indexOf(STRIKE_MARK, i)
    if (open < 0) break
    if (inSkip(open) || md[open + 2] === STRIKE_MARK) {
      i = open + 2
      continue
    }
    let close = md.indexOf(STRIKE_MARK, open + 2)
    while (close >= 0 && (inSkip(close) || md[close - 1] === STRIKE_MARK)) {
      close = md.indexOf(STRIKE_MARK, close + 1)
    }
    if (close < 0) break
    if (md.slice(open + 2, close).indexOf('\n') >= 0) {
      i = open + 2
      continue
    }
    spans.push({
      openStart: open,
      innerStart: open + 2,
      innerEnd: close,
      closeEnd: close + 2,
      open: STRIKE_MARK,
      close: STRIKE_MARK
    })
    i = close + 2
  }
  return spans
}

function matchSpanByText(spans, md, text, nth) {
  if (!text) return spans[nth] || null
  const exact = spans.filter(s => md.slice(s.innerStart, s.innerEnd) === text)
  if (exact.length) return exact[Math.max(0, Math.min(nth, exact.length - 1))]
  const containing = spans.filter(s => md.slice(s.innerStart, s.innerEnd).includes(text))
  if (containing.length) return containing[Math.max(0, Math.min(nth, containing.length - 1))]
  return spans[nth] || null
}

function coverSpan(spans, start, end) {
  return (
    spans.find(s => start >= s.innerStart && end <= s.innerEnd) ||
    spans.find(s => start >= s.openStart && end <= s.closeEnd) ||
    spans.find(s => start >= s.innerStart && start <= s.innerEnd) ||
    null
  )
}

function activeDomFormat(range, kind) {
  let node = range.commonAncestorContainer
  if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement
  const el = node && node.closest ? node : node && node.parentElement
  if (!el) return false
  if (kind === 'underline') {
    return Boolean(el.closest('u, .ir-u-tag'))
  }
  return Boolean(el.closest('del, s, strike, .ir-strike, .ir-strike-tag'))
}

function nthDomFormat(root, kind) {
  const selector =
    kind === 'underline' ? 'u, .ir-u-tag' : 'del, s, strike, .ir-strike, .ir-strike-tag'
  return Array.from(root.querySelectorAll(selector)).length
}

function visibleTextNodes(editable) {
  const walker = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      let p = node.parentElement
      while (p && p !== editable) {
        if (p.matches && p.matches(HIDDEN_MARKER)) return NodeFilter.FILTER_REJECT
        p = p.parentElement
      }
      return NodeFilter.FILTER_ACCEPT
    }
  })
  const nodes = []
  let node
  while ((node = walker.nextNode())) nodes.push(node)
  return nodes
}

function rangeForSourceText(editable, text) {
  const nodes = visibleTextNodes(editable)
  const full = nodes.map(n => n.nodeValue).join('')
  if (!text) {
    if (!nodes.length) return null
    const range = document.createRange()
    range.setStart(nodes[0], 0)
    range.collapse(true)
    return range
  }
  const idx = full.indexOf(text)
  if (idx < 0) return null
  let pos = 0
  let startNode = null
  let startOff = 0
  let endNode = null
  let endOff = 0
  for (const node of nodes) {
    const len = node.nodeValue.length
    if (!startNode && idx <= pos + len) {
      startNode = node
      startOff = idx - pos
    }
    if (idx + text.length <= pos + len) {
      endNode = node
      endOff = idx + text.length - pos
      break
    }
    pos += len
  }
  if (!startNode || !endNode) return null
  const range = document.createRange()
  range.setStart(startNode, startOff)
  range.setEnd(endNode, endOff)
  return range
}

function restoreSelection(root, mode, next, start, end) {
  setTimeout(() => {
    const editable = editableFor(root, mode)
    if (!editable) return
    if (document.activeElement !== editable) editable.focus()
    const text = next.slice(start, end)
    const range = rangeForSourceText(editable, text)
    if (!range) return
    const sel = window.getSelection && window.getSelection()
    if (!sel) return
    try {
      sel.removeAllRanges()
      sel.addRange(range)
    } catch (err) {
      // 文档重建过程中选区可能失效，保留默认光标
    }
  }, 0)
}

function removeSpan(md, span) {
  const cuts = [
    [span.closeEnd - span.close.length, span.closeEnd],
    [span.openStart, span.innerStart]
  ].sort((a, b) => b[0] - a[0])
  let next = md
  cuts.forEach(([from, to]) => {
    next = next.slice(0, from) + next.slice(to)
  })
  return next
}

/**
 * 切换下划线/删除线格式。
 * 返回 true 表示已处理；false 表示未命中可操作选区，由调用方沿用默认行为。
 */
export function applyInlineFormatToggle(vditor, kind, root) {
  if (!vditor || typeof vditor.getValue !== 'function') return false
  const mode = vditor.getCurrentMode()
  const container = root || document.getElementById('vditor')
  const editable = editableFor(container, mode)
  const range = domRange(editable)
  const md = vditor.getValue() || ''
  const fences = fenceRanges(md)
  const spans = formatSpans(md, kind)

  let start = -1
  let end = -1
  let span = null

  if (mode === 'sv') {
    const offsets = offsetsInEditable(editable, range)
    start = offsets.start
    end = offsets.end
    span = coverSpan(spans, start, end)
  } else {
    // 即时渲染 / 所见即所得：可见文本与源码不完全等价
    // 已应用格式时直接按同序号定位源码实例，避免重复文本匹配错位
    const domActive = activeDomFormat(range, kind)
    const selText = range ? range.toString() : ''
    const nth = Math.max(0, Math.min(nthDomFormat(container, kind) - 1, spans.length - 1))
    if (domActive && spans.length) {
      span = matchSpanByText(spans, md, selText, nth)
      start = span.innerStart
      end = span.innerEnd
    } else {
      const idx = findTextInSource(md, selText, fences)
      if (idx >= 0) {
        start = idx
        end = idx + selText.length
        span = coverSpan(spans, start, end)
      }
    }
  }

  if (span) {
    const next = removeSpan(md, span)
    const newStart = span.openStart
    const newEnd = newStart + (span.innerEnd - span.innerStart)
    vditor.setValue(next, false)
    restoreSelection(container, mode, next, newStart, newEnd)
    return true
  }

  if (start < 0 || end < 0 || start === end || inRanges(fences, start)) return false
  // 选区两侧紧贴标记时同样视为已应用格式
  const open = kind === 'underline' ? UNDERLINE_OPEN : STRIKE_MARK
  const close = kind === 'underline' ? UNDERLINE_CLOSE : STRIKE_MARK
  if (md.slice(0, start).endsWith(open) && md.slice(end).startsWith(close)) {
    const next =
      md.slice(0, start - open.length) + md.slice(start, end) + md.slice(end + close.length)
    vditor.setValue(next, false)
    restoreSelection(container, mode, next, start - open.length, end - open.length)
    return true
  }

  const selectedText = md.slice(start, end)
  const next = md.slice(0, start) + open + selectedText + close + md.slice(end)
  vditor.setValue(next, false)
  restoreSelection(container, mode, next, start + open.length, end + open.length)
  return true
}
