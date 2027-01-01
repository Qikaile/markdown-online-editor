/** @format */

/* 主题管理：亮色 / 暗黑，偏好保存在 localStorage，作用于编辑器页面与顶栏 */

export const THEME_KEY = 'vditorTheme'

export function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch (e) {
    /* 隐私模式下 localStorage 可能不可用 */
  }
  return 'light'
}

export function applyTheme(theme) {
  const value = theme === 'dark' ? 'dark' : 'light'
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', value)
  }
  return value
}

export function saveTheme(theme) {
  const value = theme === 'dark' ? 'dark' : 'light'
  try {
    localStorage.setItem(THEME_KEY, value)
  } catch (e) {
    /* 忽略写入失败 */
  }
  return applyTheme(value)
}

export function toggleTheme() {
  return saveTheme(getTheme() === 'dark' ? 'light' : 'dark')
}
