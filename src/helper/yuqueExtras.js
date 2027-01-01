/**
 * 语雀风格扩展工具栏：上下标、行内格式、文字颜色、背景高亮、对齐与清除格式。
 * 所有操作都写入标准 Markdown/HTML 源码，不依赖私有 DOM 状态，
 * 分屏预览、导出 HTML 与公众号均可保持一致。
 *
 * @format
 */

import { buildEmojiPanelHtml, renderEmojiBody, rememberEmoji } from './emojiData'

const svg = paths =>
  `<svg class="yuque-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`

const caret =
  '<svg class="yuque-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg>'

export const YUQUE_EXTRA_ICONS = {
  // 格式刷
  'format-brush': svg(
    '<rect x="4" y="3" width="13" height="7" rx="1.5"/><path d="M11 10v5a2 2 0 0 0 4 0v-2"/><path d="M15 13v4a2 2 0 0 0 4 0v-3"/><path d="M7 6h7"/>'
  ),
  // 查找替换（文档 + 放大镜）
  'find-replace': svg(
    '<path d="M6 3h8l4 4v14H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M14 3v4h4"/><circle cx="10.5" cy="13" r="2.5"/><path d="m12.4 14.9 2.1 2.1"/>'
  ),
  // 插入链接（细线链环）
  'yuque-link': svg(
    '<path d="M10.5 13.5a4.5 4.5 0 0 0 6.8.5l2-2a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3"/><path d="M13.5 10.5a4.5 4.5 0 0 0-6.8-.5l-2 2a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3"/>'
  ),
  // 蓝色尖括号 + 下拉箭头（上标、下标、行内代码）
  'inline-format': `<svg class="yuque-icon yuque-code-marks" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg>${caret}`,
  // A 带红下划线 + 下拉箭头（文字颜色）
  'style-color': `<span class="yuque-a">A</span>${caret}`,
  // 荧光笔带黄下划线 + 下拉箭头（文字背景色）
  'highlight-bg': `<span class="yuque-hl-icon">${svg(
    '<path d="m14 4 6 6-8.5 8.5H5.5V13L14 4Z"/><path d="m12 6 6 6"/>'
  )}<span class="yuque-hl-bar"></span></span>${caret}`,
  // 对齐方式 + 下拉箭头
  align: `${svg('<path d="M4 6h16M4 11h11M4 16h16M4 21h8"/>')}${caret}`,
  // 清除格式（橡皮擦）
  'clear-format': svg(
    '<path d="M4 15.5 12.5 7a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H7l-3-3v-.5Z"/><path d="M9.5 10 17 17.5"/><path d="M8 21h9"/>'
  ),
  // 高亮（倾斜荧光笔）
  highlight: svg(
    '<path d="m9 14 8.5-8.5a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L13 18"/><path d="m9 14-4 4v3h3l4-4"/><path d="M5 21h14"/>'
  ),
  // 插入图片
  'insert-image': svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3.5 3.5 2.5-2.5 5 5"/>'
  ),
  // 行内数学公式 Σ
  'inline-math': svg('<path d="M18 5H6l6 7-6 7h12"/>'),
  // 数学公式块 Σ|
  'math-block': svg('<path d="M16 5H4l6 7-6 7h12"/><path d="M20 4v16"/>'),
  // 插入表格（九宫格）
  'insert-table': svg(
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>'
  ),
  // 提示栏菜单：左侧彩色竖条 + 文本线
  'alert-menu': `<svg class="yuque-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8v8" stroke="#cf3f45" stroke-width="2.4"/><path d="M10.5 9h7M10.5 13h5"/></svg>${caret}`,
  // 折叠标签：浅青色标题栏 + 展开三角
  'fold-tag': svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M4 9h16" stroke="#2e8b74"/><path d="m7 12 3 2.5-3 2.5"/><path d="M13 12.5h5M13 17h4"/>'
  ),
  // 显示行号：三条横线
  'line-number': svg('<path d="M4 7h16M4 12h11M4 17h16"/>'),
  // AI 写作助手：星芒
  'cf-ai': `${svg(
    '<path d="m12 3 1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7z"/><path d="m18.5 16 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'
  )}${caret}`,
  // DeepL 翻译：A 与 文
  'deepl-translate': `${svg(
    '<path d="M3 5h9M7.5 5v12M4 11h7"/><path d="m13.5 19 3.2-8 3.3 8M14.6 16.2h4.2"/>'
  )}${caret}`
}

export const YUQUE_TOOLBAR_ITEMS = [
  {
    name: 'format-brush',
    tip: '格式刷',
    icon: YUQUE_EXTRA_ICONS['format-brush'],
    yuqueAction: 'formatBrush'
  },
  {
    name: 'find-replace',
    tip: '查找替换',
    icon: YUQUE_EXTRA_ICONS['find-replace'],
    yuqueAction: 'findReplace'
  },
  {
    name: 'yuque-link',
    tip: '插入链接',
    icon: YUQUE_EXTRA_ICONS['yuque-link'],
    yuqueAction: 'insertLink'
  },
  {
    name: 'inline-format',
    tip: '上标、下标与行内代码',
    icon: YUQUE_EXTRA_ICONS['inline-format'],
    yuqueAction: 'inlineFormat'
  },
  {
    name: 'style-color',
    tip: '文字颜色',
    icon: YUQUE_EXTRA_ICONS['style-color'],
    yuqueAction: 'styleColor'
  },
  {
    name: 'highlight-bg',
    tip: '文字背景色',
    icon: YUQUE_EXTRA_ICONS['highlight-bg'],
    yuqueAction: 'highlightBg'
  },
  { name: 'align', tip: '对齐方式', icon: YUQUE_EXTRA_ICONS.align, yuqueAction: 'align' },
  {
    name: 'clear-format',
    tip: '清除格式',
    icon: YUQUE_EXTRA_ICONS['clear-format'],
    yuqueAction: 'clearFormat'
  },
  { name: 'highlight', tip: '高亮', icon: YUQUE_EXTRA_ICONS.highlight, yuqueAction: 'highlight' },
  {
    name: 'insert-image',
    tip: '插入图片',
    icon: YUQUE_EXTRA_ICONS['insert-image'],
    yuqueAction: 'insertImage'
  },
  {
    name: 'inline-math',
    tip: '行内数学公式',
    icon: YUQUE_EXTRA_ICONS['inline-math'],
    yuqueAction: 'inlineMath'
  },
  {
    name: 'math-block',
    tip: '数学公式块',
    icon: YUQUE_EXTRA_ICONS['math-block'],
    yuqueAction: 'mathBlock'
  },
  {
    name: 'insert-table',
    tip: '插入表格',
    icon: YUQUE_EXTRA_ICONS['insert-table'],
    yuqueAction: 'insertTable'
  },
  {
    name: 'fold-tag',
    tip: '折叠标签',
    icon: YUQUE_EXTRA_ICONS['fold-tag'],
    yuqueAction: 'foldTag'
  },
  {
    name: 'alert-menu',
    tip: '提示栏',
    icon: YUQUE_EXTRA_ICONS['alert-menu'],
    yuqueAction: 'alertMenu'
  },
  {
    name: 'cf-ai',
    tip: 'AI 写作助手',
    icon: YUQUE_EXTRA_ICONS['cf-ai'],
    yuqueAction: 'cfAi'
  },
  {
    name: 'deepl-translate',
    tip: '翻译',
    icon: YUQUE_EXTRA_ICONS['deepl-translate'],
    yuqueAction: 'deeplTranslate'
  }
]

export const TEXT_COLORS = [
  { label: '默认', color: '' },
  { label: '红色', color: '#c0392b' },
  { label: '橙色', color: '#d35400' },
  { label: '金黄', color: '#a87916' },
  { label: '绿色', color: '#2e7d52' },
  { label: '青色', color: '#0e7490' },
  { label: '蓝色', color: '#2563c4' },
  { label: '紫色', color: '#7c3aed' },
  { label: '灰色', color: '#6b7280' },
  { label: '白色', color: '#ffffff' }
]

// 统一使用 <font style="background-color:#...">，色块颜色与源码颜色一一对应
export const BG_COLORS = [
  { label: '深绿', color: '#2e7d52' },
  { label: '红色', color: '#c0392b' },
  { label: '金黄', color: '#9a6b00' },
  { label: '绿色', color: '#3f7a20' },
  { label: '蓝色', color: '#0272b8' },
  { label: '深灰', color: '#4c4c4c' },
  { label: '青绿', color: '#127a68' },
  { label: '紫色', color: '#7c3aed' },
  { label: '橙色', color: '#d97706' },
  { label: '藏青', color: '#1d4ed8' }
].map(c => Object.assign({}, c, { prefix: `<font style="background-color:${c.color}">` }))

let dropdownEl = null
let dropdownOwner = null
let lastCaret = null
let caretListenerBound = false

function currentEditable() {
  const root = document.getElementById('vditor')
  if (!root) return null
  const candidates = [
    root.querySelector('.vditor-sv'),
    root.querySelector('.vditor-ir > .vditor-reset'),
    root.querySelector('.vditor-wysiwyg > .vditor-reset')
  ]
  return candidates.find(el => el && el.offsetParent !== null) || candidates[0] || null
}

/** 记录编辑区最近一次光标/选区的字符偏移，DOM 重建后仍能原位恢复 */
function captureCaretRange() {
  const editable = currentEditable()
  const sel = window.getSelection && window.getSelection()
  if (!editable || !sel || !sel.rangeCount) return lastCaret
  const range = sel.getRangeAt(0)
  if (!editable.contains(range.startContainer) || !editable.contains(range.endContainer)) {
    return lastCaret
  }
  const before = range.cloneRange()
  before.selectNodeContents(editable)
  before.setEnd(range.startContainer, range.startOffset)
  let probe = ''
  let blockOffset = 0
  let block =
    range.startContainer.nodeType === Node.TEXT_NODE
      ? range.startContainer.parentNode
      : range.startContainer
  while (block && block.parentNode && block.parentNode !== editable) block = block.parentNode
  if (block && editable.contains(block)) {
    const blockPre = range.cloneRange()
    blockPre.selectNodeContents(block)
    blockPre.setEnd(range.startContainer, range.startOffset)
    blockOffset = blockPre.toString().length
    probe = (block.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24)
  }
  lastCaret = {
    start: before.toString().length,
    end: before.toString().length + range.toString().length,
    selectedText: range.toString(),
    probe,
    blockOffset
  }
  return lastCaret
}

export function restoreCaretRange(editable) {
  const caret = lastCaret
  const target = editable || currentEditable()
  if (target && document.activeElement !== target) target.focus()
  if (!target || !caret) return target
  const range = rangeForOffsets(target, caret.start, caret.end)
  if (range) {
    const sel = window.getSelection && window.getSelection()
    if (sel) {
      try {
        sel.removeAllRanges()
        sel.addRange(range)
      } catch (err) {
        // 文档结构异常时保留浏览器默认光标
      }
    }
  }
  return target
}

function closeDropdown() {
  if (dropdownOwner) dropdownOwner.classList.remove('yuque-menu-open')
  if (dropdownEl && dropdownEl.parentNode) dropdownEl.parentNode.removeChild(dropdownEl)
  dropdownEl = null
  dropdownOwner = null
  document.removeEventListener('mousedown', onOutsideClick, true)
  document.removeEventListener('keydown', onEscape, true)
}

function onOutsideClick(event) {
  if (!dropdownEl || !dropdownOwner) return
  if (dropdownEl.contains(event.target) || dropdownOwner.contains(event.target)) return
  closeDropdown()
}

function onEscape(event) {
  if (event.key === 'Escape') closeDropdown()
}

function buildMenu(owner, html, onPick) {
  closeDropdown()
  const toolbar = owner.closest('.vditor-toolbar')
  if (!toolbar) return
  const rect = owner.getBoundingClientRect()
  const barRect = toolbar.getBoundingClientRect()
  const panel = document.createElement('div')
  panel.className = 'vditor-panel vditor-panel--arrow yuque-dropdown'
  panel.innerHTML = html
  panel.addEventListener('mousedown', event => event.stopPropagation())
  panel.addEventListener('click', event => {
    const emojiTab = event.target.closest('[data-emoji-category]')
    if (emojiTab) {
      event.preventDefault()
      event.stopPropagation()
      renderEmojiBody(panel, emojiTab.getAttribute('data-emoji-category'))
      return
    }
    const searchToggle = event.target.closest('[data-emoji-search-toggle]')
    if (searchToggle) {
      event.preventDefault()
      event.stopPropagation()
      const input = panel.querySelector('.yuque-emoji-panel__search')
      if (input) {
        input.hidden = !input.hidden
        if (!input.hidden) {
          input.focus()
        } else {
          input.value = ''
          renderEmojiBody(panel, 'smile')
        }
      }
      return
    }
    const toggle = event.target.closest('[data-yuque-toggle]')
    if (toggle) {
      event.preventDefault()
      event.stopPropagation()
      const target = panel.querySelector('.yuque-dropdown__alert-panel')
      if (target) target.hidden = !target.hidden
      return
    }
    const trigger = event.target.closest('[data-yuque-value]')
    if (!trigger) return
    event.preventDefault()
    event.stopPropagation()
    let value = trigger.getAttribute('data-yuque-value')
    if (
      value === 'link:cancel' ||
      value === 'image:cancel' ||
      value === 'find:cancel' ||
      value === 'math:cancel' ||
      value === 'table:cancel'
    ) {
      closeDropdown()
      return
    }
    if (value.startsWith('find:')) {
      const findInput = panel.querySelector('.yuque-dropdown__find')
      const replaceInput = panel.querySelector('.yuque-dropdown__replace')
      const find = findInput ? findInput.value : ''
      if (!find) {
        if (findInput) findInput.classList.add('is-invalid')
        return
      }
      if (findInput) findInput.classList.remove('is-invalid')
      const caseSensitive = panel.querySelector('.yuque-dropdown__case')
      const regexMode = panel.querySelector('.yuque-dropdown__regex')
      const flags = `${caseSensitive && caseSensitive.checked ? '1' : '0'}|${
        regexMode && regexMode.checked ? '1' : '0'
      }`
      value = `${value}|${encodeURIComponent(find)}|${encodeURIComponent(
        replaceInput ? replaceInput.value : ''
      )}|${flags}`
    }
    if (value === 'image:url' || value === 'link:confirm') {
      const input = panel.querySelector('.yuque-dropdown__url')
      const url = input ? input.value.trim() : ''
      if (!url) {
        if (input) input.classList.add('is-invalid')
        return
      }
      if (value === 'image:url') {
        const altInput = panel.querySelector('.yuque-dropdown__img-alt')
        const widthInput = panel.querySelector('.yuque-dropdown__img-width')
        const alt = altInput ? altInput.value.trim() : ''
        const width = widthInput ? widthInput.value.trim() : ''
        value = `image:${encodeURIComponent(url)}|${encodeURIComponent(alt)}|${encodeURIComponent(
          width
        )}`
      } else {
        const textInput = panel.querySelector('.yuque-dropdown__text')
        const text = textInput ? textInput.value.trim() : ''
        value = `link:${encodeURIComponent(url)}|${encodeURIComponent(text)}`
      }
    }
    if (value === 'math:confirm' || value === 'mathblock:confirm') {
      const input = panel.querySelector('.yuque-dropdown__math')
      const expr = input ? input.value.trim() : ''
      if (!expr) {
        if (input) input.classList.add('is-invalid')
        return
      }
      value = `${value.split(':')[0]}:${encodeURIComponent(expr)}`
    }
    if (value === 'table:confirm') {
      const rowsInput = panel.querySelector('.yuque-dropdown__table-rows')
      const colsInput = panel.querySelector('.yuque-dropdown__table-cols')
      const rows = Number(rowsInput ? rowsInput.value : '')
      const cols = Number(colsInput ? colsInput.value : '')
      const rowsValid = Number.isInteger(rows) && rows >= 1 && rows <= 50
      const colsValid = Number.isInteger(cols) && cols >= 1 && cols <= 26
      if (rowsInput) rowsInput.classList.toggle('is-invalid', !rowsValid)
      if (colsInput) colsInput.classList.toggle('is-invalid', !colsValid)
      if (!rowsValid || !colsValid) return
      const checked = panel.querySelector('input[name="yuque-table-align"]:checked')
      const align = checked ? checked.value : ''
      value = `table:${rows}|${cols}|${align}`
    }
    // 查找替换保持面板常驻，便于连续查找与逐处替换
    if (!value.startsWith('find:')) closeDropdown()
    onPick(value)
  })
  panel.addEventListener('keydown', event => {
    if (panel.querySelector('.yuque-dropdown__find')) {
      if (event.key === 'Enter' && event.target.matches('input')) {
        event.preventDefault()
        const btn = panel.querySelector('[data-yuque-value="find:next"]')
        if (btn) btn.click()
        return
      }
    }
    if (event.key === 'Enter' && event.target.matches('input')) {
      event.preventDefault()
      const confirm = panel.querySelector(
        '[data-yuque-value="link:confirm"], [data-yuque-value="image:url"], [data-yuque-value="math:confirm"], [data-yuque-value="mathblock:confirm"], [data-yuque-value="table:confirm"]'
      )
      if (confirm) confirm.click()
    }
  })
  panel.addEventListener('input', event => {
    if (event.target.classList.contains('yuque-dropdown__find')) {
      event.target.classList.remove('is-invalid')
    }
    if (event.target.classList.contains('yuque-emoji-panel__search')) {
      renderEmojiBody(panel, '', event.target.value)
    }
  })
  toolbar.appendChild(panel)
  const firstInput = panel.querySelector(
    '.yuque-dropdown__url, .yuque-dropdown__find, .yuque-dropdown__math, .yuque-dropdown__table-rows'
  )
  if (firstInput) firstInput.focus()
  const left = Math.min(
    Math.max(8, rect.left - barRect.left + toolbar.scrollLeft - 8),
    toolbar.clientWidth - panel.offsetWidth - 8
  )
  panel.style.left = `${left}px`
  panel.style.top = `${barRect.height}px`
  const arrowLeft = Math.min(
    Math.max(12, rect.left - barRect.left - left + rect.width / 2 - 7),
    panel.offsetWidth - 20
  )
  panel.style.setProperty('--yuque-arrow-left', `${arrowLeft}px`)
  dropdownEl = panel
  dropdownOwner = owner
  owner.classList.add('yuque-menu-open')
  document.addEventListener('mousedown', onOutsideClick, true)
  document.addEventListener('keydown', onEscape, true)
}

function inlineFormatMenu() {
  const inlineItems = [
    { value: 'sup', icon: 'X<sup>2</sup>', label: '上标', glyphClass: '' },
    { value: 'sub', icon: 'X<sub>2</sub>', label: '下标', glyphClass: '' },
    {
      value: 'comment',
      icon: '&lt;!--&gt;',
      label: '注释',
      glyphClass: ' yuque-dropdown__glyph--comment'
    },
    { value: 'inline-code', icon: '&lt;/&gt;', label: '行内代码', glyphClass: '' }
  ]
  return `<div class="yuque-dropdown__group yuque-dropdown__group--large">${inlineItems
    .map(
      item =>
        `<button type="button" class="yuque-dropdown__item yuque-dropdown__item--large" data-yuque-value="${
          item.value
        }"><span class="yuque-dropdown__glyph yuque-dropdown__glyph--large${item.glyphClass}">${
          item.icon
        }</span><span>${item.label}</span></button>`
    )
    .join('')}</div>`
}

const ALERT_COLORS = [
  { type: 'NOTE', label: '说明信息', color: '#2563c4' },
  { type: 'TIP', label: '实用建议', color: '#4fa743' },
  { type: 'WARNING', label: '风险提醒', color: '#dd984d' },
  { type: 'ATTENTION', label: '谨慎事项', color: '#cf3f45' }
]

const ALERT_PLAIN_COLORS = [
  { label: '青绿', color: '#2e8b74' },
  { label: '蓝色', color: '#2563c4' },
  { label: '紫色', color: '#7c4dcf' },
  { label: '橙色', color: '#dd984d' },
  { label: '红色', color: '#cf3f45' }
]

function alertMenu() {
  const glyph = (cls, body) =>
    `<span class="yuque-dropdown__glyph yuque-dropdown__glyph--large"><svg class="yuque-alert-glyph ${cls}" viewBox="0 0 36 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`
  const emphasis = glyph(
    'yuque-alert-glyph--emphasis',
    '<rect x="2" y="3" width="32" height="26" rx="2.5" fill="#fafafa" stroke="#d8dce3"/><path d="M7 8v16" stroke="#cf3f45" stroke-width="3"/><circle cx="13.5" cy="11.5" r="3.6" fill="#cf3f45" stroke="none"/><path d="M13.5 9.8v2.2M13.5 13.6h.01" stroke="#fff" stroke-width="1.4"/><path d="M19.5 10h10M19.5 15h8M19.5 20h10" stroke="#8c95a6"/>'
  )
  const color = glyph(
    'yuque-alert-glyph--color',
    '<rect x="2" y="3" width="32" height="26" rx="2.5" fill="#fafafa" stroke="#d8dce3"/><path d="M6.5 8v16" stroke="#2563c4" stroke-width="2.4"/><path d="M9.5 8v16" stroke="#4fa743" stroke-width="2.4"/><path d="M12.5 8v16" stroke="#dd984d" stroke-width="2.4"/><path d="M17 10h12M17 16h12M17 22h8" stroke="#8c95a6"/>'
  )
  const typeButtons = ALERT_COLORS.map(
    c =>
      `<button type="button" class="yuque-dropdown__alert-chip" data-yuque-value="alert:type:${
        c.type
      }" title="${c.label}"><span class="yuque-dropdown__alert-dot" style="background:${
        c.color
      }"></span>${c.label}</button>`
  ).join('')
  const customButtons = ALERT_PLAIN_COLORS.map(
    c =>
      `<button type="button" class="yuque-dropdown__alert-chip" data-yuque-value="alert:plain:${
        c.color
      }"><span class="yuque-dropdown__alert-dot" style="background:${c.color}"></span>${
        c.label
      }</button>`
  ).join('')
  return `<div class="yuque-dropdown__group yuque-dropdown__group--large yuque-dropdown__group--alert">
      <button type="button" class="yuque-dropdown__item yuque-dropdown__item--large" data-yuque-value="alert:emphasis">${emphasis}<span>强调内容</span></button>
      <button type="button" class="yuque-dropdown__item yuque-dropdown__item--large" data-yuque-value="alert:colors" data-yuque-toggle="alert-colors">${color}<span>彩色提示栏</span></button>
      <div class="yuque-dropdown__alert-panel" hidden>
        <div class="yuque-dropdown__alert-title">彩色提示栏</div>
        <div class="yuque-dropdown__alert-chips">${typeButtons}</div>
        <div class="yuque-dropdown__alert-title">自定义左条颜色</div>
        <div class="yuque-dropdown__alert-chips">${customButtons}</div>
      </div>
    </div>`
}

const CHECK_MARK =
  '<svg class="yuque-dropdown__check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-6.5"/></svg>'

/** 读取当前选区所在的颜色标签，用于像语雀一样标出已选色块 */
function currentColorInfo() {
  const sel = window.getSelection && window.getSelection()
  if (!sel || !sel.rangeCount) return null
  let node = sel.anchorNode
  if (node && node.nodeType === Node.TEXT_NODE) node = node.parentNode
  if (!node || !node.closest) return null
  const fontEl = node.closest('font')
  if (fontEl) {
    const title = (fontEl.getAttribute('title') || '').toLowerCase()
    const style = fontEl.getAttribute('style') || ''
    const m = /background-color:\s*(#[0-9a-f]{3,6})/i.exec(style)
    const titleColors = {
      red: '#c0392b',
      yellow: '#9a6b00',
      green: '#3f7a20',
      blue: '#0272b8',
      gray: '#4c4c4c'
    }
    return { title, color: m ? m[1].toLowerCase() : titleColors[title] || '' }
  }
  const spanEl = node.closest('span[style*="color"]')
  if (spanEl) {
    const m = /color:\s*(#[0-9a-f]{3,6})/i.exec(spanEl.getAttribute('style') || '')
    return { color: m ? m[1].toLowerCase() : '' }
  }
  return null
}

function isActiveSwatch(info, color) {
  return Boolean(info && info.color && info.color.toLowerCase() === color.toLowerCase())
}

function styleColorMenu() {
  const info = currentColorInfo()
  const swatches = TEXT_COLORS.map(c => {
    const active = isActiveSwatch(info, c.color)
    const bg = c.color || '#1f2329'
    return `<button type="button" class="yuque-dropdown__swatch${
      active ? ' is-active' : ''
    }" data-yuque-value="color:${c.color}" title="${c.label}" aria-label="${
      c.label
    }"><span style="background:${bg}">${
      active ? CHECK_MARK : c.color === '#ffffff' ? '白' : ''
    }</span></button>`
  }).join('')
  return `<div class="yuque-dropdown__colors">${swatches}</div>`
}

function bgColorMenu() {
  const info = currentColorInfo()
  const swatches = BG_COLORS.map((c, index) => {
    const colorMatch = /background-color:\s*(#[0-9a-f]{3,6})/i.exec(c.prefix)
    const active = Boolean(info && isActiveSwatch(info, colorMatch ? colorMatch[1] : ''))
    return `<button type="button" class="yuque-dropdown__swatch${
      active ? ' is-active' : ''
    }" data-yuque-value="bg:${index}" title="${c.label}" aria-label="${c.label}"><span class="${
      c.color === '#ffffff' ? 'is-light' : ''
    }" style="background:${c.color}">${active ? CHECK_MARK : ''}</span></button>`
  }).join('')
  return `<div class="yuque-dropdown__colors">${swatches}</div>`
}

function alignMenu() {
  const items = [
    { value: 'left', label: '左对齐', icon: '<path d="M4 6h16M4 11h11M4 16h16M4 21h8"/>' },
    { value: 'center', label: '居中对齐', icon: '<path d="M4 6h16M7 11h10M4 16h16M8 21h8"/>' },
    { value: 'right', label: '右对齐', icon: '<path d="M4 6h16M9 11h11M4 16h16M12 21h8"/>' }
  ]
  return items
    .map(
      item =>
        `<button type="button" class="yuque-dropdown__item" data-yuque-value="align:${
          item.value
        }"><span class="yuque-dropdown__glyph">${svg(item.icon)}</span><span>${
          item.label
        }</span></button>`
    )
    .join('')
}

// AI 写作助手与多模态入口（具体操作由 Main.vue 异步执行）
// 摘要合并为一项：选中文字提炼选区，未选中则总结全文；续写覆盖原「自动补全」，不再单列
// 翻译作为一项收拢在「AI 写作助手」下拉中，不再单独占用工具条位置
const AI_MENU_GROUPS = [
  {
    title: 'AI 写作助手',
    items: [
      { key: 'polish', label: '润色文字', glyph: '✎' },
      { key: 'rewrite', label: '整段重构', glyph: '↻' },
      { key: 'continue', label: '续写内容', glyph: '→' },
      { key: 'summarize', label: '提炼摘要', glyph: '≡' },
      { key: 'title', label: '生成标题', glyph: 'T' },
      { key: 'translate', label: '翻译', glyph: '文' }
    ]
  },
  {
    title: '多模态',
    items: [
      { key: 'image', label: 'AI 生图', glyph: '▣' },
      { key: 'voice', label: '智能会议', glyph: '◉' }
    ]
  }
]

function cfAiMenu() {
  return AI_MENU_GROUPS.map(
    group => `<div class="yuque-dropdown__group yuque-dropdown__group--large">
    <div class="yuque-dropdown__group-title">${group.title}</div>
    ${group.items
      .map(
        item =>
          `<button type="button" class="yuque-dropdown__item yuque-dropdown__item--large" data-yuque-value="ai:${
            item.key
          }"><span class="yuque-dropdown__glyph yuque-dropdown__glyph--large">${
            item.glyph
          }</span><span>${item.label}</span></button>`
      )
      .join('')}
  </div>`
  ).join('')
}

// 翻译菜单只保留目标语言选择；引擎固定为 DeepL 优先、AI 精翻兜底，
// 对应设置统一收拢到「账号与云端设置」（AccountDialog），不在菜单里重复提供入口
// 未指定语种时默认译为简体中文，因此中文排在首位
const TRANSLATE_TARGETS = [
  { code: 'zh', label: '翻译为中文' },
  { code: 'en', label: '翻译为英文' },
  { code: 'ja', label: '翻译为日文' },
  { code: 'ko', label: '翻译为韩文' }
]

function deeplTranslateMenu() {
  return `<div class="yuque-dropdown__group">
      <div class="yuque-dropdown__group-title">翻译目标语言</div>
      ${TRANSLATE_TARGETS.map(
        lang =>
          `<button type="button" class="yuque-dropdown__item" data-yuque-value="translate:auto:${
            lang.code
          }"><span class="yuque-dropdown__glyph">文</span><span>${lang.label}</span></button>`
      ).join('')}
    </div>`
}

function escapeAttr(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function insertLinkMenu(selected) {
  return `<div class="yuque-dropdown__link-form">
      <div class="yuque-dropdown__dialog-head">
        <span>插入链接</span>
        <span class="yuque-dropdown__dialog-actions">
          <button type="button" title="帮助" aria-label="帮助" data-yuque-value="link:cancel">?</button>
          <button type="button" title="关闭" aria-label="关闭" data-yuque-value="link:cancel">×</button>
        </span>
      </div>
      <label class="yuque-dropdown__field"><span>文本(T):</span>
        <input type="text" class="yuque-dropdown__text" placeholder="可选，默认显示链接地址" value="${escapeAttr(
          selected
        )}" aria-label="文本">
      </label>
      <label class="yuque-dropdown__field"><span>地址(U):</span>
        <input type="text" class="yuque-dropdown__url" placeholder="https://..." aria-label="地址">
      </label>
      <div class="yuque-dropdown__actions">
        <button type="button" class="yuque-dropdown__primary" data-yuque-value="link:confirm">确定</button>
        <button type="button" class="yuque-dropdown__secondary" data-yuque-value="link:cancel">取消</button>
      </div>
    </div>`
}

function findReplaceMenu(selected) {
  return `<div class="yuque-dropdown__link-form yuque-dropdown__find-form">
      <div class="yuque-dropdown__dialog-head">
        <span>查找替换</span>
        <span class="yuque-dropdown__dialog-actions">
          <span class="yuque-dropdown__find-status"></span>
          <button type="button" title="关闭" aria-label="关闭" data-yuque-value="find:cancel">×</button>
        </span>
      </div>
      <div class="yuque-dropdown__find-row">
        <label class="yuque-dropdown__field"><span>查找:</span>
          <input type="text" class="yuque-dropdown__find" placeholder="输入查找内容" aria-label="查找" value="${escapeAttr(
            selected || ''
          )}">
        </label>
        <button type="button" class="yuque-dropdown__btn" data-yuque-value="find:next">查找下一个(N) <kbd>F3</kbd></button>
        <button type="button" class="yuque-dropdown__btn" data-yuque-value="find:prev">查找上一个(P) <kbd>Shift+F3</kbd></button>
      </div>
      <div class="yuque-dropdown__find-row">
        <label class="yuque-dropdown__field"><span>替换为:</span>
          <input type="text" class="yuque-dropdown__replace" placeholder="在正则表达式中使用\\1和\\2来向后引用" aria-label="替换">
        </label>
        <button type="button" class="yuque-dropdown__btn" data-yuque-value="find:one">替换</button>
        <button type="button" class="yuque-dropdown__btn" data-yuque-value="find:one-next">替换并查找</button>
        <button type="button" class="yuque-dropdown__btn yuque-dropdown__btn--primary" data-yuque-value="find:all">替换全部</button>
      </div>
      <div class="yuque-dropdown__find-opts">
        <label><input type="checkbox" class="yuque-dropdown__case"> 区分大小写</label>
        <label><input type="checkbox" class="yuque-dropdown__regex"> 正则表达式</label>
        <span class="yuque-dropdown__find-tip">F3 下一个，Shift+F3 上一个，Esc 关闭</span>
      </div>
    </div>`
}

function setFindStatus(text) {
  const el = dropdownEl && dropdownEl.querySelector('.yuque-dropdown__find-status')
  if (el) el.textContent = text || ''
}

function findMatches(md, find, opts) {
  const matches = []
  if (opts.regex) {
    let re
    try {
      re = new RegExp(find, opts.case ? 'g' : 'gi')
    } catch (err) {
      return null
    }
    let m
    while ((m = re.exec(md))) {
      matches.push({ index: m.index, text: m[0] })
      if (!m[0]) re.lastIndex += 1
    }
    return matches
  }
  const hay = opts.case ? md : md.toLowerCase()
  const needle = opts.case ? find : find.toLowerCase()
  let idx = hay.indexOf(needle)
  while (idx >= 0) {
    matches.push({ index: idx, text: md.slice(idx, idx + find.length) })
    idx = hay.indexOf(needle, idx + Math.max(1, find.length))
  }
  return matches
}

function selectFindMatch(vditor, md, match) {
  const editable = restoreCaretRange(getEditable(vditor))
  if (!editable || !match) return
  const walker = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT)
  const nodes = []
  let full = ''
  let node
  while ((node = walker.nextNode())) {
    nodes.push({ node, start: full.length })
    full += node.nodeValue
  }
  const estimated = (match.index / Math.max(1, md.length)) * full.length
  const positions = []
  const needle = match.text
  if (needle) {
    let idx = full.indexOf(needle)
    while (idx >= 0) {
      positions.push(idx)
      idx = full.indexOf(needle, idx + needle.length)
    }
  }
  let pick = positions.length ? positions[0] : Math.min(full.length, Math.round(estimated))
  if (positions.length > 1) {
    let best = Infinity
    positions.forEach(pos => {
      const dist = Math.abs(pos - estimated)
      if (dist < best) {
        best = dist
        pick = pos
      }
    })
  }
  const locate = pos => {
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      if (pos >= nodes[i].start) return { node: nodes[i].node, off: pos - nodes[i].start }
    }
    return null
  }
  const s = locate(pick)
  const e = locate(pick + needle.length)
  if (!s || !e) return
  const range = document.createRange()
  range.setStart(s.node, s.off)
  range.setEnd(e.node, e.off)
  const sel = window.getSelection && window.getSelection()
  if (sel) {
    sel.removeAllRanges()
    sel.addRange(range)
  }
  captureCaretRange()
  const target =
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement
  if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center' })
}

const BRUSH_PATTERNS = [
  { open: /(<font\b[^>]*>)$/i, close: '</font>' },
  { open: /(<span\s+style="[^"]*">)$/i, close: '</span>' },
  { open: /(<sup>)$/i, close: '</sup>' },
  { open: /(<sub>)$/i, close: '</sub>' },
  { open: /(<u>)$/i, close: '</u>' },
  { open: /(<mark>)$/i, close: '</mark>' },
  { open: /(==)$/, close: '==' },
  { open: /(\*\*)$/, close: '**' },
  { open: /(~~)$/, close: '~~' },
  { open: /(`)$/, close: '`' }
]

let brushFormats = null
let brushOwner = null
let brushPersistent = false
let brushBound = false
let brushHintTimer = 0
let brushClickTime = 0

function plainBrushText(text) {
  return (text || '')
    .replace(/<\/?(?:sup|sub|u|mark|font|span|strong|em|b|i|s|del|code)\b[^>]*>/gi, '')
    .replace(/[\u200b]/g, '')
    .replace(/==|\*\*|~~|`/g, '')
}

/** 取选区或光标处最近一层行内格式，可同时取到粗体、颜色等多层组合 */
function detectBrushFormats(vditor, selected) {
  const blocks = activeBlocks(vditor)
  const plain = plainBrushText(selected)
  const positions = []
  if (selected && plain) {
    for (const block of blocks) {
      // 所见即所得模式会在源码标记两侧补零宽字符，检测时先剔除，写回仍按真实 DOM 偏移
      const line = (block.textContent || '').replace(/\u200b/g, '')
      const needle = plainBrushText(selected) || selected
      let idx = line.indexOf(needle)
      while (idx >= 0) {
        positions.push({ line, start: idx, end: idx + needle.length, strict: true })
        idx = line.indexOf(needle, idx + 1)
      }
    }
  } else {
    const caret = currentBlockCaret()
    if (caret) {
      const line = (caret.line || '').replace(/\u200b/g, '')
      const offset = caret.line.slice(0, caret.offset).replace(/\u200b/g, '').length
      positions.push({ line, start: offset, end: offset, strict: false })
    }
  }
  for (const pos of positions) {
    const before = pos.line.slice(Math.max(0, pos.start - 160), pos.start)
    const after = pos.line.slice(pos.end, pos.end + 120)
    const found = []
    if (pos.strict) {
      let restBefore = before
      let restAfter = after
      while (restBefore && restAfter) {
        let hit = null
        for (const pattern of BRUSH_PATTERNS) {
          const m = pattern.open.exec(restBefore)
          if (m && restAfter.startsWith(pattern.close)) {
            hit = { prefix: m[1], suffix: pattern.close, cut: m.index }
            break
          }
        }
        if (!hit) break
        found.push({ index: restBefore.length, prefix: hit.prefix, suffix: hit.suffix })
        restBefore = restBefore.slice(0, hit.cut)
        restAfter = restAfter.slice(hit.suffix.length)
      }
      found.reverse()
    } else {
      for (const pattern of BRUSH_PATTERNS) {
        const openGlobal = new RegExp(pattern.open.source.replace(/\$$/, ''), 'gi')
        let m
        while ((m = openGlobal.exec(before))) {
          const closeInAfter = after.indexOf(pattern.close)
          const closeInBefore = before.lastIndexOf(pattern.close)
          if (
            closeInAfter >= 0 &&
            m.index > closeInBefore &&
            m.index < closeInAfter + before.length
          ) {
            found.push({ index: m.index, prefix: m[1], suffix: pattern.close })
            break
          }
        }
      }
    }
    if (found.length) {
      found.sort((a, b) => a.index - b.index)
      return found.map(item => ({ prefix: item.prefix, suffix: item.suffix }))
    }
  }
  return null
}

/** 当前编辑块内的光标字符偏移（含源码标记，供格式刷定位） */
function currentBlockCaret() {
  const sel = window.getSelection && window.getSelection()
  if (!sel || !sel.rangeCount) return null
  const editable = currentEditable()
  if (!editable || !editable.contains(sel.anchorNode)) return null
  let block =
    sel.anchorNode.nodeType === Node.TEXT_NODE ? sel.anchorNode.parentNode : sel.anchorNode
  while (block && block.parentNode && block.parentNode !== editable) block = block.parentNode
  if (!block || block === editable) return null
  const pre = document.createRange()
  pre.selectNodeContents(block)
  try {
    pre.setEnd(sel.anchorNode, sel.anchorOffset)
  } catch (err) {
    return null
  }
  return { block, line: block.textContent || '', offset: pre.toString().length }
}

/** 选区在某顶层块内的起止字符偏移 */
function selectionOffsets(editable) {
  const sel = window.getSelection && window.getSelection()
  if (!sel || !sel.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!editable.contains(range.startContainer) || !editable.contains(range.endContainer))
    return null
  let block =
    range.startContainer.nodeType === Node.TEXT_NODE
      ? range.startContainer.parentNode
      : range.startContainer
  while (block && block.parentNode && block.parentNode !== editable) block = block.parentNode
  if (!block || block === editable) return null
  const pre = document.createRange()
  pre.selectNodeContents(block)
  pre.setEnd(range.startContainer, range.startOffset)
  const start = pre.toString().length
  const all = document.createRange()
  all.selectNodeContents(block)
  all.setEnd(range.endContainer, range.endOffset)
  const end = all.toString().length
  return { block, start, end, text: range.toString() }
}

function wordRangeAt(block, offset) {
  const line = block.textContent || ''
  const re = /[\u4e00-\u9fa5A-Za-z0-9_]+/g
  let m
  while ((m = re.exec(line))) {
    if (offset >= m.index && offset <= m.index + m[0].length) {
      return { start: m.index, end: m.index + m[0].length, text: m[0] }
    }
  }
  return null
}

function showBrushHint(root, text) {
  const old = root.querySelector('.yuque-brush-hint')
  if (old) old.parentNode.removeChild(old)
  const hint = document.createElement('div')
  hint.className = 'yuque-brush-hint'
  hint.textContent = text
  const toolbar = root.querySelector('.vditor-toolbar')
  if (toolbar) toolbar.appendChild(hint)
  clearTimeout(brushHintTimer)
  brushHintTimer = setTimeout(() => {
    if (hint.parentNode) hint.parentNode.removeChild(hint)
  }, 3200)
}

function setBrushActive(root, owner, active) {
  if (root) root.classList.toggle('vditor-brush-active', active)
  if (owner) owner.classList.toggle('is-active', active)
  if (!active) {
    brushFormats = null
    brushOwner = null
    brushPersistent = false
    const hint = root && root.querySelector('.yuque-brush-hint')
    if (hint && hint.parentNode) hint.parentNode.removeChild(hint)
  }
}

function applyBrushToSelection(vditor, root) {
  if (!brushFormats) return false
  const editable = getEditable(vditor)
  if (!editable) return false
  const info = selectionOffsets(editable)
  if (!info) return false
  let start = info.start
  let end = info.end
  let text = info.text
  if (start === end) {
    const word = wordRangeAt(info.block, start)
    if (!word || !word.text) return false
    start = word.start
    end = word.end
    text = word.text
  }
  const plain = plainBrushText(text)
  if (!plain) return false
  // brushFormats 为外到内顺序，从内向外包裹以还原原始嵌套次序
  const wrapped = brushFormats.reduceRight((acc, fmt) => `${fmt.prefix}${acc}${fmt.suffix}`, plain)
  if (wrapped === text) return false
  const ok = selectAndReplace(editable, info.block, start, end, wrapped)
  if (!ok) return false
  setBrushActive(root, brushOwner, brushPersistent)
  if (!brushPersistent) setBrushActive(root, brushOwner, false)
  else showBrushHint(root, '格式刷继续生效，选择下一段文字套用，按 Esc 退出')
  return true
}

function bindBrushEvents(root, getVditor) {
  if (brushBound || !root) return
  brushBound = true
  const onPick = event => {
    if (!brushFormats) return
    if (event && event.target && event.target.closest && event.target.closest('.vditor-toolbar')) {
      return
    }
    const vditor = typeof getVditor === 'function' ? getVditor() : null
    if (!vditor) return
    setTimeout(() => applyBrushToSelection(vditor, root), 0)
  }
  root.addEventListener('mouseup', onPick)
  root.addEventListener('keyup', event => {
    if (event.key === 'Escape') {
      setBrushActive(root, brushOwner, false)
      return
    }
    if (event.shiftKey || event.key === 'ArrowLeft' || event.key === 'ArrowRight') onPick()
  })
}

function insertImageMenu() {
  return `<div class="yuque-dropdown__link-form">
      <div class="yuque-dropdown__dialog-head">
        <span>插入图片</span>
        <span class="yuque-dropdown__dialog-actions">
          <button type="button" title="关闭" aria-label="关闭" data-yuque-value="image:cancel">×</button>
        </span>
      </div>
      <label class="yuque-dropdown__field"><span>图片地址:</span>
        <input type="text" class="yuque-dropdown__url" placeholder="https://..." aria-label="图片地址">
      </label>
      <label class="yuque-dropdown__field"><span>替代文本:</span>
        <input type="text" class="yuque-dropdown__img-alt" placeholder="alt（可选）" aria-label="替代文本">
      </label>
      <label class="yuque-dropdown__field"><span>宽度(px):</span>
        <input type="text" class="yuque-dropdown__img-width" placeholder="如 100（可选）" aria-label="宽度">
      </label>
      <div class="yuque-dropdown__actions">
        <button type="button" class="yuque-dropdown__primary" data-yuque-value="image:url">确定</button>
        <button type="button" class="yuque-dropdown__secondary" data-yuque-value="image:cancel">取消</button>
      </div>
      <label class="yuque-dropdown__file">选择本地图片<input type="file" accept="image/*" class="yuque-dropdown__file-input"></label>
      <div class="yuque-dropdown__hint"></div>
    </div>`
}

function mathMenu(isBlock, selected) {
  const confirmValue = isBlock ? 'mathblock:confirm' : 'math:confirm'
  const title = isBlock ? '数学公式块' : '行内数学公式'
  return `<div class="yuque-dropdown__link-form">
      <div class="yuque-dropdown__dialog-head">
        <span>${title}</span>
        <span class="yuque-dropdown__dialog-actions">
          <button type="button" title="关闭" aria-label="关闭" data-yuque-value="math:cancel">×</button>
        </span>
      </div>
      <label class="yuque-dropdown__field"><span>公式(L):</span>
        <input type="text" class="yuque-dropdown__math" placeholder="输入 LaTeX 公式，如 E=mc^2" value="${escapeAttr(
          selected
        )}" aria-label="LaTeX 公式">
      </label>
      <div class="yuque-dropdown__actions">
        <button type="button" class="yuque-dropdown__primary" data-yuque-value="${confirmValue}">确定</button>
        <button type="button" class="yuque-dropdown__secondary" data-yuque-value="math:cancel">取消</button>
      </div>
    </div>`
}

function insertTableMenu() {
  const aligns = [
    { value: '', label: '无' },
    { value: 'left', label: '左对齐' },
    { value: 'center', label: '居中' },
    { value: 'right', label: '右对齐' }
  ]
  return `<div class="yuque-dropdown__link-form yuque-dropdown__table-form">
      <div class="yuque-dropdown__dialog-head">
        <span>插入表格</span>
        <span class="yuque-dropdown__dialog-actions">
          <button type="button" title="帮助" aria-label="帮助" data-yuque-value="table:cancel">?</button>
          <button type="button" title="关闭" aria-label="关闭" data-yuque-value="table:cancel">×</button>
        </span>
      </div>
      <div class="yuque-dropdown__table-nums">
        <label class="yuque-dropdown__field"><span>行:</span>
          <input type="number" min="1" max="50" step="1" value="3" class="yuque-dropdown__table-rows" aria-label="行数">
        </label>
        <label class="yuque-dropdown__field"><span>列:</span>
          <input type="number" min="1" max="26" step="1" value="3" class="yuque-dropdown__table-cols" aria-label="列数">
        </label>
      </div>
      <div class="yuque-dropdown__table-hint">行数含表头，第一行为表头</div>
      <div class="yuque-dropdown__table-align">
        <span>对齐:</span>
        ${aligns
          .map(
            item =>
              `<label><input type="radio" name="yuque-table-align" value="${item.value}"${
                item.value === '' ? ' checked' : ''
              }><span>${item.label}</span></label>`
          )
          .join('')}
      </div>
      <div class="yuque-dropdown__actions">
        <button type="button" class="yuque-dropdown__primary" data-yuque-value="table:confirm">确定</button>
        <button type="button" class="yuque-dropdown__secondary" data-yuque-value="table:cancel">取消</button>
      </div>
    </div>`
}

function buildTableMarkdown(rows, cols, align) {
  const cell =
    align === 'left' ? ':---' : align === 'center' ? ':---:' : align === 'right' ? '---:' : '---'
  const makeLine = cells => `| ${cells.join(' | ')} |`
  const lines = [makeLine(Array(cols).fill('')), makeLine(Array(cols).fill(cell))]
  for (let i = 1; i < rows; i += 1) lines.push(makeLine(Array(cols).fill('')))
  return lines.join('\n')
}

/** 将当前光标位置映射到 Markdown 源码字符偏移，供插入表格等块级内容定位 */
function tableSourcePos(mode, md) {
  const caret = lastCaret
  if (!caret) return md.length
  if (mode === 'sv') return Math.min(md.length, caret.start)
  if (caret.probe) {
    const idx = md.indexOf(caret.probe)
    if (idx >= 0) return Math.min(md.length, idx + caret.blockOffset)
  }
  return md.length
}

function getEditable(vditor) {
  const root = document.getElementById('vditor')
  if (!root) return null
  const mode = vditor.getCurrentMode()
  return root.querySelector(
    mode === 'sv'
      ? '.vditor-sv'
      : mode === 'ir'
      ? '.vditor-ir > .vditor-reset'
      : '.vditor-wysiwyg > .vditor-reset'
  )
}

function getSelected(vditor) {
  // 优先取浏览器真实选区：用户在右侧预览区选中文字时，Vditor 内部选区可能为空或为旧值
  const sel = window.getSelection && window.getSelection()
  if (sel && sel.toString()) return sel.toString()
  try {
    const value = vditor.getSelection && vditor.getSelection()
    if (value) return value
  } catch (err) {
    // 某些模式下 Vditor 取选区会抛错
  }
  return ''
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 当前编辑模式下可直接定位源码位置的顶层块 */
function activeBlocks(vditor) {
  const root = document.getElementById('vditor')
  if (!root) return []
  const mode = vditor.getCurrentMode()
  return Array.from(
    root.querySelectorAll(
      mode === 'sv'
        ? '.vditor-sv > [data-block]'
        : mode === 'ir'
        ? '.vditor-ir > .vditor-reset > *'
        : '.vditor-wysiwyg > .vditor-reset > *'
    )
  )
}

function selectAndReplace(editable, block, start, end, replacement) {
  const range = rangeForOffsets(block, start, end)
  if (!range) return false
  if (document.activeElement !== editable) editable.focus()
  const sel = window.getSelection && window.getSelection()
  if (sel) {
    sel.removeAllRanges()
    sel.addRange(range)
  }
  document.execCommand('insertText', false, replacement)
  return true
}

/** 包裹当前选区；无选区时插入一对空标签供继续输入 */
function wrapSelection(vditor, prefix, suffix) {
  const selected = getSelected(vditor)
  const editable = restoreCaretRange(getEditable(vditor))
  if (!editable) return
  document.execCommand('insertText', false, `${prefix}${selected}${suffix}`)
}

/** 插入 HTML 注释；无选区时给出占位文字并选中，便于直接输入 */
function insertComment(vditor) {
  const selected = getSelected(vditor)
  const editable = restoreCaretRange(getEditable(vditor))
  if (!editable) return
  if (selected) {
    document.execCommand('insertText', false, `<!-- ${selected} -->`)
    return
  }
  const placeholder = '注释内容'
  document.execCommand('insertText', false, `<!-- ${placeholder} -->`)
  const sel = window.getSelection && window.getSelection()
  if (!sel || !sel.rangeCount) return
  const container = sel.getRangeAt(0).startContainer
  if (!container || container.nodeType !== Node.TEXT_NODE) return
  const idx = (container.nodeValue || '').lastIndexOf(placeholder)
  if (idx < 0) return
  const range = document.createRange()
  range.setStart(container, idx)
  range.setEnd(container, idx + placeholder.length)
  sel.removeAllRanges()
  sel.addRange(range)
}

function rangeForOffsets(block, start, end) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let node,
    pos = 0,
    s = null,
    e = null
  while ((node = walker.nextNode())) {
    const len = node.nodeValue.length
    if (!s && start <= pos + len) s = { node, off: start - pos }
    if (!e && end <= pos + len) e = { node, off: end - pos }
    pos += len
  }
  if (!s || !e) return null
  const range = document.createRange()
  range.setStart(s.node, Math.min(s.off, s.node.nodeValue.length))
  range.setEnd(e.node, Math.min(e.off, e.node.nodeValue.length))
  return range
}

/** 去掉选区里原有的颜色标签（含普通闭合标签），避免换色后多出 </span> 或 </font> */
function cleanColorText(selected) {
  if (!/<font\b[^>]*>|<span\s+style="color:[^"]*"\s*>/i.test(selected)) return selected
  return selected
    .replace(/<font\b[^>]*>|<\/font>|<span\s+style="color:[^"]*"\s*>/gi, '')
    .replace(/<\/span>/gi, '')
}

/** 文字颜色与背景色：在源码中替换已有的同类包裹标签，右侧预览区选中文字同样生效 */
function wrapInlineColor(vditor, prefix, suffix, openRe, closeTag) {
  const selected = getSelected(vditor)
  const editable = getEditable(vditor)
  if (!selected || !editable) return
  const text = cleanColorText(selected) || selected
  const esc = escapeRegExp(text)
  const open = openRe.source.replace(/\$$/, '')
  const wrapRe = new RegExp(`(?:${open})(${esc})(?:${escapeRegExp(closeTag)})`, 'i')
  const allBlocks = activeBlocks(vditor)
  const sel = window.getSelection && window.getSelection()
  let owner = null
  if (sel && sel.rangeCount && editable.contains(sel.anchorNode)) {
    owner = sel.anchorNode
    if (owner.nodeType === Node.TEXT_NODE) owner = owner.parentNode
    while (owner && owner.parentNode && owner.parentNode !== editable) owner = owner.parentNode
  }
  const prose = []
  const fenced = []
  let inFence = false
  allBlocks.forEach(block => {
    const line = block.textContent || ''
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      fenced.push(block)
    } else if (inFence) {
      fenced.push(block)
    } else {
      prose.push(block)
    }
  })
  // 光标在源码区时优先本行；在预览区时优先正文行，避免误改代码围栏中的示例
  const blocks = owner
    ? [owner, ...prose.filter(b => b !== owner), ...fenced.filter(b => b !== owner)]
    : [...prose, ...fenced]
  for (const block of blocks) {
    const line = block.textContent || ''
    // 选区包含完整标签时，直接定位该段源码
    if (selected !== text) {
      const idx = line.indexOf(selected)
      if (
        idx >= 0 &&
        selectAndReplace(editable, block, idx, idx + selected.length, `${prefix}${text}${suffix}`)
      ) {
        return
      }
    }
    // 选区是渲染文字时，找到包裹它的旧颜色标签整体替换
    const match = wrapRe.exec(line)
    if (
      match &&
      selectAndReplace(
        editable,
        block,
        match.index,
        match.index + match[0].length,
        `${prefix}${text}${suffix}`
      )
    ) {
      return
    }
  }
  // 尚未上色的文字：就地包裹
  for (const block of blocks) {
    const line = block.textContent || ''
    const idx = line.indexOf(text)
    if (
      idx >= 0 &&
      selectAndReplace(editable, block, idx, idx + text.length, `${prefix}${text}${suffix}`)
    ) {
      return
    }
  }
  restoreCaretRange(editable)
  document.execCommand('insertText', false, `${prefix}${text}${suffix}`)
}

/** 替换光标所在段落，保留预览同步与撤销栈 */
function replaceCurrentParagraph(vditor, transform) {
  const editable = getEditable(vditor)
  if (!editable) return
  editable.focus()
  const sel = window.getSelection && window.getSelection()
  if (sel && sel.rangeCount && editable.contains(sel.anchorNode)) {
    let block = sel.anchorNode
    if (block.nodeType === Node.TEXT_NODE) block = block.parentNode
    while (block && block.parentNode && block.parentNode !== editable) block = block.parentNode
    if (block && block.nodeType === Node.ELEMENT_NODE) {
      const line = block.textContent || ''
      const next = transform(line)
      if (next !== line) {
        const range = document.createRange()
        range.selectNodeContents(block)
        sel.removeAllRanges()
        sel.addRange(range)
        document.execCommand('insertText', false, next)
      }
      return
    }
  }
  const value = vditor.getValue()
  const updated = transform(value)
  if (updated !== value) vditor.setValue(updated, false)
}

const ALERT_HEAD_RE = /^\s*(?:\[![A-Z]+(?:\s*\|\s*#[0-9a-f]{3,6})?\]|[!?]>)\s*/i

function alertPrefixFor(value) {
  if (value === 'alert:emphasis') return '!> '
  if (value === 'alert:plain') return '?> '
  if (value.startsWith('alert:type:')) return `[!${value.slice(11)}] `
  if (value.startsWith('alert:plain:')) return `[!plain|${value.slice(12)}] `
  return ''
}

/** 在光标所在行行首插入或替换提示栏标识，支持三模式与多行选区 */
function insertAlertPrefix(vditor, prefix) {
  const mode = vditor.getCurrentMode()
  const md = vditor.getValue() || ''
  const caret = lastCaret
  const hasRange = caret && caret.end > caret.start
  const pos = Math.min(md.length, Math.max(0, hasRange ? caret.start : tableSourcePos(mode, md)))
  const lineStart = md.lastIndexOf('\n', Math.max(0, pos - 1)) + 1
  let next
  if (hasRange) {
    const end = Math.min(md.length, caret.end)
    const afterEnd = md.indexOf('\n', end)
    const endLine = afterEnd < 0 ? md.length : afterEnd
    const lines = md.slice(lineStart, endLine).split('\n')
    next =
      md.slice(0, lineStart) +
      lines
        .map((line, idx) => {
          if (idx > 0 && !line.trim()) return line
          return prefix + line.replace(ALERT_HEAD_RE, '')
        })
        .join('\n') +
      md.slice(endLine)
  } else {
    const afterPos = md.indexOf('\n', pos)
    const lineEnd = afterPos < 0 ? md.length : afterPos
    const line = md.slice(lineStart, lineEnd)
    next = md.slice(0, lineStart) + prefix + line.replace(ALERT_HEAD_RE, '') + md.slice(lineEnd)
  }
  if (next === md) return
  vditor.setValue(next, true)
  if (typeof vditor.renderPreview === 'function') vditor.renderPreview()
  const editable = getEditable(vditor)
  if (!editable) return
  editable.focus()
  const token = prefix.trim()
  const walker = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    const idx = node.nodeValue.indexOf(token)
    if (idx < 0) continue
    const parent = node.parentNode
    const marker = parent && parent.matches && parent.matches('.ir-alert-prefix') ? parent : null
    const range = document.createRange()
    if (marker) {
      const next = marker.nextSibling
      if (next && next.nodeType === Node.TEXT_NODE) {
        const lead = /^[\u200b\s]*/.exec(next.nodeValue)[0].length
        range.setStart(next, lead)
      } else {
        range.setStartAfter(marker)
      }
    } else {
      range.setStart(node, Math.min(node.nodeValue.length, idx + prefix.length))
    }
    range.collapse(true)
    const sel = window.getSelection && window.getSelection()
    if (sel) {
      sel.removeAllRanges()
      sel.addRange(range)
    }
    return
  }
}

export function applyYuqueAction(vditor, action, owner, options) {
  if (!vditor) return
  captureCaretRange()
  if (action === 'formatBrush') {
    const root = document.getElementById('vditor')
    bindBrushEvents(root, () => vditor)
    const now = Date.now()
    const isDouble = Boolean(brushFormats) && now - brushClickTime < 350
    brushClickTime = now
    if (brushFormats) {
      const selected = getSelected(vditor)
      if (selected && applyBrushToSelection(vditor, root)) return
      if (!isDouble) {
        setBrushActive(root, brushOwner, false)
        return
      }
      brushPersistent = true
      showBrushHint(root, '格式刷可连续使用，选择文字套用，按 Esc 退出')
      return
    }
    const formats = detectBrushFormats(vditor, getSelected(vditor))
    if (!formats) {
      showBrushHint(root, '请先选中带格式的文字，或将光标放到带格式文字中')
      return
    }
    brushFormats = formats
    brushOwner = owner
    brushPersistent = isDouble
    setBrushActive(root, owner, true)
    showBrushHint(
      root,
      isDouble ? '格式刷可连续使用，按 Esc 退出' : '格式刷已取格式，选中文字即可套用'
    )
    return
  }
  if (action === 'findReplace') {
    buildMenu(owner, findReplaceMenu(getSelected(vditor)), value => {
      if (!value.startsWith('find:')) return
      const parts = value.split('|')
      const mode = parts[0]
      const find = decodeURIComponent(parts[1] || '')
      const replace = decodeURIComponent(parts[2] || '')
      const opts = { case: parts[3] === '1', regex: parts[4] === '1' }
      if (!find) return
      const md = vditor.getValue() || ''
      const matches = findMatches(md, find, opts)
      if (!matches) {
        setFindStatus('正则表达式无效')
        return
      }
      if (!matches.length) {
        setFindStatus('未找到匹配内容')
        return
      }
      const safeReplace = replace.replace(/\\([1-9])/g, (m, d) => `$${d}`)
      const expandReplacement = text => {
        if (!opts.regex) return replace
        try {
          return text.replace(new RegExp(`^(?:${find})$`, opts.case ? '' : 'i'), safeReplace)
        } catch (err) {
          return replace
        }
      }
      const caret = captureCaretRange()
      const current = caret
        ? Math.min(md.length, caret.start)
        : tableSourcePos(vditor.getCurrentMode(), md)

      if (mode === 'find:all') {
        let next = ''
        let last = 0
        matches.forEach(match => {
          next += md.slice(last, match.index) + expandReplacement(match.text)
          last = match.index + match.text.length
        })
        next += md.slice(last)
        if (next !== md) vditor.setValue(next, false)
        setFindStatus(`已替换 ${matches.length} 处`)
        return
      }

      if (mode === 'find:one' || mode === 'find:one-next') {
        const sel = window.getSelection && window.getSelection()
        const editable = getEditable(vditor)
        const selected = sel && sel.toString() ? sel.toString() : ''
        let target = null
        if (selected && editable && sel.rangeCount && editable.contains(sel.anchorNode)) {
          target = matches.find(
            match =>
              match.text === selected &&
              Math.abs(match.index - current) <= Math.max(find.length, selected.length)
          )
        }
        if (!target) {
          target = matches.find(match => match.index >= current) || matches[matches.length - 1]
        }
        const replacement = expandReplacement(target.text)
        let next = ''
        let last = 0
        let cursor = target.index
        let consumed = false
        matches.forEach(match => {
          if (!consumed && match.index === target.index && match.text === target.text) {
            next += md.slice(last, match.index) + replacement
            cursor = next.length
            last = match.index + match.text.length
            consumed = true
          } else {
            next += md.slice(last, match.index)
            if (!consumed) cursor = next.length
            next += match.text
            last = match.index + match.text.length
          }
        })
        next += md.slice(last)
        if (next !== md) vditor.setValue(next, false)
        setFindStatus('已替换 1 处')
        setTimeout(() => {
          const refresh = vditor.getValue() || ''
          const after = findMatches(refresh, find, opts)
          const follow =
            mode === 'find:one-next'
              ? after.find(match => match.index >= cursor) || after[0]
              : { index: cursor - replacement.length, text: replacement }
          if (follow) {
            selectFindMatch(vditor, refresh, follow)
            const pos = after ? after.indexOf(follow) : -1
            setFindStatus(
              mode === 'find:one-next'
                ? pos >= 0
                  ? `已替换 1 处，当前第 ${pos + 1} / ${after.length} 处`
                  : '已替换 1 处'
                : '已替换 1 处'
            )
          }
        }, 30)
        return
      }

      const forward = mode !== 'find:prev'
      let idx = -1
      if (forward) {
        idx = matches.findIndex(match => match.index > current)
        if (idx < 0) idx = 0
      } else {
        for (let i = matches.length - 1; i >= 0; i -= 1) {
          if (matches[i].index < current) {
            idx = i
            break
          }
        }
        if (idx < 0) idx = matches.length - 1
      }
      selectFindMatch(vditor, md, matches[idx])
      setFindStatus(`第 ${idx + 1} / ${matches.length} 处`)
    })
    return
  }
  if (action === 'inlineFormat') {
    buildMenu(owner, inlineFormatMenu(), value => {
      if (value === 'sup') wrapSelection(vditor, '<sup>', '</sup>')
      else if (value === 'sub') wrapSelection(vditor, '<sub>', '</sub>')
      else if (value === 'inline-code') wrapSelection(vditor, '`', '`')
      else if (value === 'comment') insertComment(vditor)
    })
    return
  }
  if (action === 'alertMenu') {
    buildMenu(owner, alertMenu(), value => {
      const prefix = alertPrefixFor(value)
      if (prefix) insertAlertPrefix(vditor, prefix)
    })
    return
  }
  if (action === 'styleColor') {
    buildMenu(owner, styleColorMenu(), value => {
      if (!value.startsWith('color:')) return
      const color = value.slice(6)
      if (color) {
        wrapInlineColor(
          vditor,
          `<span style="color:${color}">`,
          '</span>',
          /<span\s+style="color:[^"]*">$/i,
          '</span>'
        )
      }
    })
    return
  }
  if (action === 'highlightBg') {
    buildMenu(owner, bgColorMenu(), value => {
      const item = BG_COLORS[Number(value.slice(3))]
      if (item) {
        wrapInlineColor(vditor, item.prefix, '</font>', /<font\b[^>]*>$/i, '</font>')
      }
    })
    return
  }
  if (action === 'align') {
    buildMenu(owner, alignMenu(), value => {
      const align = value.slice(6)
      replaceCurrentParagraph(vditor, line => {
        const trimmed = line.trim()
        if (!trimmed) return line
        const plain = trimmed.replace(/^<p\b[^>]*>|<\/p>$/gi, '')
        return `<p align="${align}">${plain}</p>`
      })
    })
    return
  }
  if (action === 'clearFormat') {
    const selected = getSelected(vditor)
    restoreCaretRange(getEditable(vditor))
    if (selected) {
      const plain = selected
        .replace(/<\/?(?:sup|sub|u|mark|font|span|strong|em|b|i|s|del|code)\b[^>]*>/gi, '')
        .replace(/`/g, '')
      document.execCommand('insertText', false, plain)
    } else {
      replaceCurrentParagraph(vditor, line =>
        line
          .replace(/<\/?(?:p|div)\b[^>]*align="[^"]*"[^>]*>/gi, match =>
            /^<\//.test(match) ? '</p>' : '<p>'
          )
          .replace(/<\/?(?:sup|sub|u|mark|font|span)\b[^>]*>/gi, '')
      )
    }
    return
  }
  if (action === 'highlight') wrapSelection(vditor, '==', '==')
  if (action === 'inlineMath' || action === 'mathBlock') {
    const isBlock = action === 'mathBlock'
    const selected = (getSelected(vditor) || '').replace(/^\$+|\$+$/g, '')
    buildMenu(owner, mathMenu(isBlock, selected), value => {
      const prefix = isBlock ? 'mathblock:' : 'math:'
      if (!value.startsWith(prefix)) return
      const expr = decodeURIComponent(value.slice(prefix.length))
      const md = isBlock ? `$$\n${expr}\n$$` : `$${expr}$`
      const editable = restoreCaretRange(getEditable(vditor))
      if (editable) document.execCommand('insertText', false, md)
    })
    return
  }
  if (action === 'insertLink') {
    buildMenu(owner, insertLinkMenu(getSelected(vditor)), value => {
      if (!value.startsWith('link:')) return
      const parts = value.slice(5).split('|')
      const url = decodeURIComponent(parts[0] || '')
      const text = decodeURIComponent(parts[1] || '') || url
      const safeText = text.replace(/([\[\]])/g, '\\$1')
      const safeUrl = /[()\s]/.test(url) ? `<${url}>` : url
      const md = `[${safeText}](${safeUrl})`
      const editable = restoreCaretRange(getEditable(vditor))
      if (editable) document.execCommand('insertText', false, md)
    })
    return
  }
  if (action === 'insertImage') {
    buildMenu(owner, insertImageMenu(), value => {
      if (!value.startsWith('image:')) return
      const parts = value.slice(6).split('|')
      const url = decodeURIComponent(parts[0] || '')
      const alt = decodeURIComponent(parts[1] || '')
      const width = decodeURIComponent(parts[2] || '')
      const widthAttr = /^\d+$/.test(width) ? ` width="${width}"` : ''
      const md = `<img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}"${widthAttr}>`
      const editable = restoreCaretRange(getEditable(vditor))
      if (editable) document.execCommand('insertText', false, md)
    })
    const fileInput = dropdownEl && dropdownEl.querySelector('.yuque-dropdown__file-input')
    if (fileInput) {
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0]
        if (!file) return
        const hint = dropdownEl && dropdownEl.querySelector('.yuque-dropdown__hint')
        if (file.size > 5 * 1024 * 1024) {
          if (hint) hint.textContent = '请选择 5MB 以内的图片'
          return
        }
        if (options && typeof options.localImageHandler === 'function') {
          closeDropdown()
          options.localImageHandler(file)
          return
        }
        const reader = new FileReader()
        reader.onload = () => {
          const name = file.name.replace(/"/g, '')
          const md = `<img src="${reader.result}" alt="${escapeAttr(name)}">`
          const editable = restoreCaretRange(getEditable(vditor))
          closeDropdown()
          if (editable) document.execCommand('insertText', false, md)
        }
        reader.readAsDataURL(file)
      })
    }
  }
  if (action === 'insertTable') {
    buildMenu(owner, insertTableMenu(), value => {
      if (!value.startsWith('table:')) return
      const parts = value.slice(6).split('|')
      const rows = Number(parts[0] || 1)
      const cols = Number(parts[1] || 0)
      const align = parts[2] || ''
      const mode = vditor.getCurrentMode()
      const md = vditor.getValue()
      const pos = tableSourcePos(mode, md)
      const lineStart = md.lastIndexOf('\n', Math.max(0, pos - 1)) + 1
      let lineEnd = md.indexOf('\n', pos)
      if (lineEnd < 0) lineEnd = md.length
      const isBlankLine = md.slice(lineStart, lineEnd).trim() === ''
      const table = buildTableMarkdown(rows, cols, align)
      let next
      if (isBlankLine) {
        const prefix = lineStart === 0 ? '' : '\n'
        const suffix = lineEnd >= md.length ? '' : '\n'
        next = md.slice(0, lineStart) + prefix + table + suffix + md.slice(lineEnd)
      } else {
        const tail = md.slice(lineEnd).replace(/^\n+/, '')
        next = md.slice(0, lineEnd) + '\n\n' + table + (tail ? `\n\n${tail}` : '')
      }
      vditor.setValue(next, true)
      if (typeof vditor.renderPreview === 'function') vditor.renderPreview()
    })
  }
  if (action === 'emojiPanel') {
    buildMenu(owner, buildEmojiPanelHtml(), value => {
      if (!value.startsWith('emoji:')) return
      const char = decodeURIComponent(value.slice(6))
      const editable = restoreCaretRange(getEditable(vditor))
      if (editable) {
        document.execCommand('insertText', false, char)
        rememberEmoji(char)
      }
    })
    return
  }
  if (action === 'cfAi') {
    buildMenu(owner, cfAiMenu(), value => {
      if (value === 'ai:translate') {
        applyYuqueAction(vditor, 'deeplTranslate', owner, options)
        return
      }
      if (!value.startsWith('ai:')) return
      if (options && typeof options.onCfAiAction === 'function') {
        options.onCfAiAction(
          value.slice(3),
          getSelected(vditor) || (lastCaret && lastCaret.selectedText) || ''
        )
      }
    })
    return
  }
  if (action === 'deeplTranslate') {
    buildMenu(owner, deeplTranslateMenu(), value => {
      if (!value.startsWith('translate:')) return
      const parts = value.slice(10).split(':')
      if (options && typeof options.onDeeplAction === 'function') {
        options.onDeeplAction(
          parts[0],
          parts[1] || 'config',
          getSelected(vditor) || (lastCaret && lastCaret.selectedText) || ''
        )
      }
    })
    return
  }
  if (action === 'foldTag') {
    const mode = vditor.getCurrentMode()
    const md = vditor.getValue() || ''
    const pos = tableSourcePos(mode, md)
    const lineStart = md.lastIndexOf('\n', Math.max(0, pos - 1)) + 1
    let lineEnd = md.indexOf('\n', pos)
    if (lineEnd < 0) lineEnd = md.length
    const isBlankLine = md.slice(lineStart, lineEnd).trim() === ''
    const block =
      '<details>\n    <summary>折叠标签</summary>\n    <p>在这里填写折叠内容</p>\n</details>'
    let next
    if (isBlankLine) {
      const prefix = lineStart === 0 ? '' : '\n'
      const suffix = lineEnd >= md.length ? '' : '\n'
      next = md.slice(0, lineStart) + prefix + block + suffix + md.slice(lineEnd)
    } else {
      const tail = md.slice(lineEnd).replace(/^\n+/, '')
      next = md.slice(0, lineEnd) + '\n\n' + block + (tail ? `\n\n${tail}` : '')
    }
    vditor.setValue(next, true)
    if (typeof vditor.renderPreview === 'function') vditor.renderPreview()
  }
}

export function bindYuqueExtraMenus(root) {
  if (!root) return
  if (!caretListenerBound) {
    document.addEventListener('selectionchange', captureCaretRange)
    document.addEventListener(
      'keydown',
      event => {
        if (event.key !== 'F3') return
        if (!dropdownEl || !dropdownEl.querySelector('.yuque-dropdown__find')) return
        event.preventDefault()
        const btn = dropdownEl.querySelector(
          `[data-yuque-value="find:${event.shiftKey ? 'prev' : 'next'}"]`
        )
        if (btn) btn.click()
      },
      true
    )
    caretListenerBound = true
  }
  root.querySelectorAll('.vditor-toolbar .vditor-toolbar__item').forEach(item => {
    const btn = item.querySelector('.vditor-tooltipped')
    if (!btn) return
    const name = (btn.getAttribute('data-type') || '').trim()
    const extra = YUQUE_TOOLBAR_ITEMS.find(it => it.name === name)
    if (!extra) return
    btn.classList.add('yuque-ext-btn')
    if (btn.querySelector('.yuque-icon, .yuque-a')) return
    const svgEl = btn.querySelector('svg')
    if (svgEl) svgEl.outerHTML = extra.icon
  })
}
