/**
 * 语雀风格工具栏：重排顺序、补齐下划线，并替换细线图标。
 * 仅替换按钮内的展示节点，不改 Vditor 内置点击事件与下拉菜单。
 * 扩展下拉与格式按钮由 yuqueExtras.js 提供。
 *
 * @format
 */

import { YUQUE_TOOLBAR_ITEMS } from './yuqueExtras'

const svg = paths =>
  `<svg class="yuque-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`

const letter = (text, style) => `<span class="yuque-letter" style="${style}">${text}</span>`

export const YUQUE_ICONS = {
  emoji: svg(
    '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'
  ),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h2"/>'),
  headings:
    '<span class="yuque-toolbar-text">正文</span><svg class="yuque-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg>',
  bold: letter('B', 'font-weight:700'),
  italic: letter('I', 'font-style:italic'),
  // S/U 与 B/I 保持同一色阶，仅用删除线与下划线区分
  strike: letter('S', 'text-decoration:line-through'),
  underline: letter('U', 'text-decoration:underline'),
  link: svg(
    '<path d="M10.5 13.5a4.5 4.5 0 0 0 6.8.5l2-2a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3"/><path d="M13.5 10.5a4.5 4.5 0 0 0-6.8-.5l-2 2a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3"/>'
  ),
  list: svg(
    '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'
  ),
  'ordered-list': svg(
    '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3.5 5h1.2v4M3 9h2.5"/><path d="M3 15.2c.4-.7 1.8-.7 1.8.2 0 .8-1.8 1.8-1.8 2.8h2.2"/>'
  ),
  check: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 2.8 2.8L16.5 9"/>'),
  outdent: svg('<path d="M11 6h10M11 12h10M11 18h10M3 9l3 3-3 3"/>'),
  indent: svg('<path d="M11 6h10M11 12h10M11 18h10M6 9l3 3-3 3"/>'),
  quote: '<span class="yuque-quote-mark">\u201C</span>',
  line: svg('<path d="M4 12h16"/>'),
  code: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>'),
  'insert-before': svg('<path d="M12 20V8m-4 4 4-4 4 4M4 5h16"/>'),
  'insert-after': svg('<path d="M12 4v12m-4-4 4 4 4-4M4 19h16"/>'),
  table: svg(
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>'
  ),
  fullscreen: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  'edit-mode': svg('<path d="m4 20 4-.8L19 8.2 15.8 5 4.8 16 4 20Z"/><path d="m14 7 3 3"/>')
}

export const UNDERLINE_ITEM = {
  name: 'underline',
  tip: '下划线',
  icon: YUQUE_ICONS.underline
}

const extra = name => YUQUE_TOOLBAR_ITEMS.find(item => item.name === name)

// 全部按钮常驻展示：撤销重做 → 正文与行内格式 → 文字样式 → 段落工具
// → 列表缩进 → 引用与块级 → 插入 → 智能 → 查找与视图模式
// 翻译已合并进「AI 写作助手」下拉，不单独占用常驻位置
export const YUQUE_TOOLBAR = [
  'undo',
  'redo',
  '|',
  'headings',
  'bold',
  'italic',
  'strike',
  UNDERLINE_ITEM,
  '|',
  extra('style-color'),
  extra('highlight-bg'),
  extra('highlight'),
  '|',
  extra('align'),
  extra('clear-format'),
  extra('format-brush'),
  '|',
  'list',
  'ordered-list',
  'check',
  'outdent',
  'indent',
  '|',
  extra('alert-menu'),
  extra('fold-tag'),
  'line',
  extra('inline-format'),
  'code',
  extra('inline-math'),
  extra('math-block'),
  'quote',
  extra('yuque-link'),
  '|',
  'emoji',
  extra('insert-image'),
  extra('insert-table'),
  'insert-before',
  'insert-after',
  '|',
  extra('cf-ai'),
  '|',
  extra('find-replace'),
  'edit-mode'
]

export function applyYuqueToolbarIcons(root) {
  if (!root) return
  const toolbar = root.querySelector('.vditor-toolbar')
  if (!toolbar) return
  toolbar.querySelectorAll('.vditor-toolbar__item').forEach(item => {
    const btn = item.querySelector('.vditor-tooltipped')
    if (!btn) return
    // 文字提示统一为纯中文名称，去掉 Vditor 附带的 <ctrl-...> 快捷键后缀
    const aria = (btn.getAttribute('aria-label') || '').trim()
    const tip = aria.replace(/\s*<[^>]*>\s*/g, '').trim()
    if (tip) btn.setAttribute('data-yuque-tip', tip)
    const name = (btn.getAttribute('data-type') || '').trim()
    if (name === 'emoji') btn.setAttribute('data-yuque-tip', '表情与符号')
    const key = Object.prototype.hasOwnProperty.call(YUQUE_ICONS, name)
      ? name
      : Object.keys(YUQUE_ICONS).find(
          k =>
            btn.querySelector(`svg use[xlink\\:href="#vditor-icon-${k}"]`) ||
            btn.querySelector(`svg use[href="#vditor-icon-${k}"]`)
        )
    if (!key || btn.querySelector('.yuque-icon, .yuque-letter, .yuque-toolbar-text')) return
    const svgEl = btn.querySelector('svg')
    if (svgEl) svgEl.outerHTML = YUQUE_ICONS[key]
  })
}
