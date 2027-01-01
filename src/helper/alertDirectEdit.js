/**
 * 提示栏直接编辑辅助：
 * 1. 分屏预览中的提示栏只读，点击后定位到左侧源码对应行并聚焦，便于直接修改语法与正文；
 * 2. 所见即所得 / 即时渲染下，标题与图标由 CSS 伪元素绘制，点击这些区域时
 *    把光标落到提示正文开头，避免输入跑到行尾或看似无法输入。
 *
 * @format
 */

const PREVIEW_ALERT = '.md-alert, blockquote[alt="emphasis"]'
const IR_ALERT = '.ir-alert, .ir-alert-line, blockquote[alt="emphasis"]'
const ALERT_HEAD = /^\s*(?:>\s*)?(?:\[![A-Z]+(?:\s*\|\s*#[0-9a-f]{3,6})?\]|[!?]>)/i

function alertLineOffsets(md) {
  const offsets = []
  let offset = 0
  let inFence = false
  md.split('\n').forEach(line => {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    else if (!inFence && ALERT_HEAD.test(line)) offsets.push(offset)
    offset += line.length + 1
  })
  return offsets
}

function caretRangeAtOffset(block, offset) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let node
  let pos = 0
  let found = null
  while ((node = walker.nextNode())) {
    const len = node.nodeValue.length
    if (offset <= pos + len) {
      found = { node, off: Math.max(0, Math.min(len, offset - pos)) }
      break
    }
    pos += len
  }
  if (!found) {
    const range = document.createRange()
    range.selectNodeContents(block)
    range.collapse(false)
    return range
  }
  const range = document.createRange()
  range.setStart(found.node, found.off)
  range.collapse(true)
  return range
}

function setCaret(block, offset, editable) {
  if (!block || !editable) return false
  if (document.activeElement !== editable) editable.focus()
  const selection = window.getSelection && window.getSelection()
  if (!selection) return false
  const range = caretRangeAtOffset(block, offset)
  try {
    selection.removeAllRanges()
    selection.addRange(range)
  } catch (err) {
    return false
  }
  return true
}

function focusAlertInSource(root, vditor, previewAlert) {
  if (!vditor || typeof vditor.getValue !== 'function') return false
  const sv = root.querySelector('.vditor-sv')
  if (!sv) return false
  const alerts = Array.from(root.querySelectorAll(`.vditor-preview ${PREVIEW_ALERT}`))
  const index = alerts.indexOf(previewAlert)
  if (index < 0) return false
  const md = vditor.getValue()
  const offsets = alertLineOffsets(md)
  const targetOffset = offsets[index]
  if (targetOffset === undefined) return false

  const blocks = Array.from(sv.querySelectorAll(':scope > [data-block]'))
  let sum = 0
  for (const block of blocks) {
    const len = (block.textContent || '').length
    if (targetOffset >= sum && targetOffset < sum + len) {
      const local = Math.max(0, targetOffset - sum)
      const rest = (block.textContent || '').slice(local)
      const marker = rest.match(/^\s*(?:>\s*)?(?:\[![^\]]+\]\s*|[!?]>\s*)/)
      const bodyOffset = local + (marker ? marker[0].length : 0)
      const ok = setCaret(block, bodyOffset, sv)
      if (ok) {
        block.classList.remove('sv-alert-target')
        // 触发重排以重新播放高亮
        void block.offsetWidth
        block.classList.add('sv-alert-target')
        setTimeout(() => block.classList.remove('sv-alert-target'), 1200)
        if (block.scrollIntoView) block.scrollIntoView({ block: 'center' })
      }
      return ok
    }
    sum += len
  }
  return false
}

function caretToAlertBodyStart(alertEl, reset) {
  if (!alertEl || !reset) return false
  const prefix = alertEl.querySelector(':scope > .ir-alert-prefix')
  if (document.activeElement !== reset) reset.focus()
  const selection = window.getSelection && window.getSelection()
  if (!selection) return false
  const range = document.createRange()
  if (prefix) range.setStartAfter(prefix)
  else range.setStart(alertEl, 0)
  range.collapse(true)
  try {
    selection.removeAllRanges()
    selection.addRange(range)
  } catch (err) {
    return false
  }
  return true
}

function isAlertChromeClick(event, alertEl) {
  if (event.target !== alertEl && !event.target.classList.contains('ir-alert-prefix')) {
    return false
  }
  const rect = alertEl.getBoundingClientRect()
  const hasLabel = Boolean(alertEl.getAttribute('data-alert-label'))
  const chromeHeight = hasLabel ? 42 : 14
  return event.clientY <= rect.top + chromeHeight
}

function alertBodyEmpty(alertEl) {
  const prefix = alertEl.querySelector(':scope > .ir-alert-prefix')
  const prefixLen = prefix ? (prefix.textContent || '').length : 0
  const text = (alertEl.textContent || '').replace(/^\u200b/, '')
  return text.slice(prefixLen).trim() === ''
}

function caretInHiddenPrefix(alertEl, selection) {
  const prefix = alertEl.querySelector(':scope > .ir-alert-prefix')
  if (!prefix || !selection || !selection.rangeCount) return false
  const node = selection.anchorNode
  if (!node) return false
  if (prefix === node || prefix.contains(node)) return true
  return node === alertEl && selection.anchorOffset === 0
}

export function bindAlertDirectEdit(root, getVditor) {
  if (!root || root.dataset.alertEditBound === '1') return
  root.dataset.alertEditBound = '1'

  root.addEventListener('click', event => {
    const target = event.target
    if (!target || !target.closest) return

    // 分屏预览：点击提示栏定位到对应源码行
    const previewAlert = target.closest(`.vditor-preview ${PREVIEW_ALERT}`)
    if (previewAlert) {
      const vditor = typeof getVditor === 'function' ? getVditor() : null
      if (focusAlertInSource(root, vditor, previewAlert)) event.preventDefault()
      return
    }

    // 所见即所得 / 即时渲染：标题图标区与空提示栏的光标都必须落在隐藏标记之后
    const editableAlert = target.closest(
      `:is(.vditor-ir, .vditor-wysiwyg) > .vditor-reset ${IR_ALERT}`
    )
    if (!editableAlert) return
    const chromeClick = isAlertChromeClick(event, editableAlert)
    const needsFix =
      chromeClick || target.classList.contains('ir-alert-prefix') || alertBodyEmpty(editableAlert)
    if (!needsFix) return
    const reset = editableAlert.closest(':is(.vditor-ir, .vditor-wysiwyg) > .vditor-reset')
    // 等待浏览器与 Vditor 完成默认选区设置后再校正，避免干扰中间文字点击
    setTimeout(() => {
      if (!editableAlert.isConnected) return
      const selection = window.getSelection && window.getSelection()
      if (needsFix || caretInHiddenPrefix(editableAlert, selection)) {
        caretToAlertBodyStart(editableAlert, reset)
      }
    }, 0)
  })
}
