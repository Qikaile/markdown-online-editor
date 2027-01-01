/** @format */

const STORAGE_KEY = 'vditor-outline-collapsed'

export function applyOutlineCollapse(root) {
  if (!root) return
  const outline = root.querySelector('.vditor-outline')
  if (!outline) return
  const title = outline.querySelector('.vditor-outline__title')
  if (!title) return

  let collapsed = false
  try {
    collapsed = localStorage.getItem(STORAGE_KEY) === '1'
  } catch (e) {
    collapsed = false
  }

  const sync = () => {
    outline.classList.toggle('vditor-outline--collapsed', collapsed)
    title.setAttribute('role', 'button')
    title.setAttribute('tabindex', '0')
    title.setAttribute('aria-expanded', String(!collapsed))
    const label = collapsed ? '展开大纲' : '折叠大纲'
    title.setAttribute('aria-label', label)
    title.setAttribute('title', label)
  }
  sync()

  if (title.dataset.outlineBound === '1') return
  title.dataset.outlineBound = '1'

  const toggle = () => {
    collapsed = !collapsed
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch (e) {
      /* 隐私模式下忽略存储失败 */
    }
    sync()
  }

  title.addEventListener('click', toggle)
  title.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle()
    }
  })
}
