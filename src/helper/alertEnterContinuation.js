/**
 * 提示栏多行续写：IR / 所见即所得模式下，在提示栏内容行尾按 Enter 时，
 * 插入临时 <br> 作为软换行占位。浏览器会把随后输入的字符放在 <br> 之前，
 * 因此在 input 捕获阶段把 <br> 移到新输入文字之前，再交给 Vditor 同步：
 * Lute 会把 <p>首行<br>续行</p> 转为源码单换行（"!> 首行\n续行"），
 * irDanyaEnhance 随之把续行合并渲染进同一个提示栏框。
 * 在空续行再次按 Enter 则放行，退出提示栏进入普通段落。
 *
 * @format
 */

const HEAD = /^\s*(\[![A-Z]+(?:\s*\|\s*#[0-9a-f]{3,6})?\]|[!?]>)\s*/i

function editableFor(root, mode) {
  return mode === 'ir'
    ? root.querySelector('.vditor-ir > .vditor-reset')
    : root.querySelector('.vditor-wysiwyg > .vditor-reset')
}

function caretInAlert(root, mode) {
  const editable = editableFor(root, mode)
  const sel = window.getSelection && window.getSelection()
  if (!editable || !sel || !sel.rangeCount || !editable.contains(sel.anchorNode)) return null
  const range = sel.getRangeAt(0)
  let block =
    sel.anchorNode.nodeType === Node.TEXT_NODE ? sel.anchorNode.parentElement : sel.anchorNode
  while (block && block.parentElement !== editable) block = block.parentElement
  if (!block || block.tagName !== 'P') return null
  const text = (block.textContent || '').replace(/\u200b/g, '')
  if (!HEAD.test((text.split('\n')[0] || '').trim()) && !block.querySelector('.ir-alert-line')) {
    return null
  }
  return { block, range }
}

function atEmptyContinuation(block, range) {
  const post = document.createRange()
  post.selectNodeContents(block)
  try {
    post.setStart(range.startContainer, range.startOffset)
  } catch (err) {
    return false
  }
  if (
    post
      .toString()
      .replace(/[\u200b\n]/g, '')
      .trim()
  ) {
    return false
  }
  const node = range.startContainer
  const offset = range.startOffset
  if (
    node.nodeType === Node.TEXT_NODE &&
    offset > 0 &&
    node.nodeValue
      .slice(0, offset)
      .replace(/[\u200b\n]/g, '')
      .trim()
  ) {
    return false
  }
  let prev =
    node.nodeType === Node.TEXT_NODE
      ? offset === 0
        ? node.previousSibling
        : null
      : node.childNodes[offset - 1]
  while (
    prev &&
    prev.nodeType === Node.TEXT_NODE &&
    !prev.nodeValue.replace(/[\u200b\n]/g, '').trim()
  ) {
    prev = prev.previousSibling
  }
  return Boolean(prev && prev.tagName === 'BR')
}

function setCaretAfter(node) {
  const range = document.createRange()
  range.setStartAfter(node)
  range.collapse(true)
  const sel = window.getSelection && window.getSelection()
  if (sel) {
    sel.removeAllRanges()
    sel.addRange(range)
  }
}

function setCaretAtEnd(node) {
  const range = document.createRange()
  range.selectNodeContents(node)
  range.collapse(false)
  const sel = window.getSelection && window.getSelection()
  if (sel) {
    sel.removeAllRanges()
    sel.addRange(range)
  }
}

export function bindAlertEnterContinuation(root, getVditor) {
  if (!root || root.dataset.alertContinueBound === '1') return
  root.dataset.alertContinueBound = '1'

  let pending = null

  root.addEventListener(
    'keydown',
    event => {
      if (
        event.key !== 'Enter' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      ) {
        return
      }
      const vditor = typeof getVditor === 'function' ? getVditor() : null
      if (!vditor || typeof vditor.getCurrentMode !== 'function') return
      const mode = vditor.getCurrentMode()
      if (mode === 'sv') return
      const state = caretInAlert(root, mode)
      if (!state) return
      if (atEmptyContinuation(state.block, state.range)) {
        event.preventDefault()
        event.stopPropagation()
        pending = null
        // 清除空续行的 <br> 占位，在当前提示栏段落之后新建普通段落并进入
        const brs = state.block.querySelectorAll('br')
        if (brs.length) brs[brs.length - 1].remove()
        const next = document.createElement('p')
        next.setAttribute('data-block', '0')
        const placeholder = document.createElement('br')
        next.appendChild(placeholder)
        state.block.parentNode.insertBefore(next, state.block.nextSibling)
        const range = document.createRange()
        range.setStartBefore(placeholder)
        range.collapse(true)
        const sel = window.getSelection && window.getSelection()
        if (sel) {
          sel.removeAllRanges()
          sel.addRange(range)
        }
        return
      }

      event.preventDefault()
      event.stopPropagation()
      const br = document.createElement('br')
      state.range.deleteContents()
      state.range.insertNode(br)
      setCaretAfter(br)
      const baseNode = br.previousSibling
      pending = {
        br,
        baseNode,
        baseLen: baseNode && baseNode.nodeType === Node.TEXT_NODE ? baseNode.nodeValue.length : 0
      }
    },
    true
  )

  root.addEventListener(
    'input',
    () => {
      const state = pending
      pending = null
      if (!state) return
      const { br, baseNode, baseLen } = state
      if (!br.isConnected || !br.parentNode) return
      const node = br.previousSibling
      if (!node || node.nodeType !== Node.TEXT_NODE) return
      const raw = node.nodeValue
      const keep = node === baseNode ? Math.min(baseLen, raw.length) : 0
      const inserted = raw.slice(keep)
      if (!inserted) return
      node.nodeValue = raw.slice(0, keep)
      const tail = document.createTextNode(inserted)
      br.parentNode.insertBefore(tail, br.nextSibling)
      setCaretAtEnd(tail)
    },
    true
  )
}
