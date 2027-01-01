/**
 * 代码块复制修正：
 * Vditor 预览区绑定了 copy 事件，会把选区内容重新写入剪贴板。
 * 代码块自带的复制按钮通过隐藏 textarea.select() 复制原文，
 * 事件冒泡到预览区后会被覆盖成空内容，这里在捕获阶段阻止其冒泡。
 *
 * @format
 */

export function bindCodeCopy(root) {
  if (!root || root.dataset.codeCopyBound === '1') return
  root.dataset.codeCopyBound = '1'
  root.addEventListener(
    'copy',
    event => {
      const target = event.target
      if (target && target.closest && target.closest('.vditor-copy')) {
        event.stopPropagation()
      }
    },
    true
  )
}
