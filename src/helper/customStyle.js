/** @format */

/* 导出样式来源：取页面中当前生效的 Typora danya 渲染样式原文，
   仅作用于渲染正文与导出内容，不提供自定义样式入口。 */

const STYLE_TAG_SELECTOR = 'style'
const DARK_SELECTOR_RE = /html\[data-theme=["']?dark["']?\]/
const DANYA_SELECTOR_RE = /#vditor|\.vditor-preview|\.vditor-wysiwyg|\.vditor-ir|#khaleesi|#export-vditor|#write\b|\.md-alert|\.vditor-toc|\.vditor-footnotes|\.vditor-task/
const DANYA_FONT_RE = /Danya Times|KaTeX|Maple Mono|Source Han|Noto Serif|iconfont/i

function looksLikeTodayStyle(text) {
  return (
    /--color-accent\s*:/.test(text) ||
    /--font-latin\s*:/.test(text) ||
    /--size-base\s*:/.test(text) ||
    /KaTeX_AMS/.test(text) ||
    /iconfont/.test(text) ||
    /\.vditor-preview\s*>\s*\.vditor-reset/.test(text) ||
    /:is\(\.vditor-preview/.test(text) ||
    /\.md-alert/.test(text) ||
    /#khaleesi/.test(text)
  )
}

function collectStyleTags() {
  const seen = new Set()
  const chunks = []
  const tags = Array.from(document.querySelectorAll(STYLE_TAG_SELECTOR))
  for (let i = 0; i < tags.length; i++) {
    const text = (tags[i].textContent || '')
      .replace(/@import\s+(?:url\()?["'](?!https?:|\/\/)[^"']+\.css["']\)?\s*;/gi, '')
      .trim()
    if (!text || !looksLikeTodayStyle(text)) continue
    // 暗黑模式样式不进入导出内容
    if (DARK_SELECTOR_RE.test(text)) continue
    const key = text.replace(/\s+/g, ' ').trim()
    if (seen.has(key)) continue
    seen.add(key)
    chunks.push(text)
  }
  return chunks.join('\n').trim()
}

/** 递归提取样式表规则，仅保留 danya 渲染正文相关部分，跳过暗黑模式规则 */
function collectRules(rules, out, seen) {
  if (!rules) return
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i]
    if (rule.cssRules && !rule.selectorText) {
      // @media / @supports 等分组规则：递归过滤后按需保留外层包装
      const inner = []
      collectRules(rule.cssRules, inner, seen)
      if (inner.length) {
        const wrapper = rule.cssText.slice(0, rule.cssText.indexOf('{')).trim()
        const text = `${wrapper} { ${inner.join('\n')} }`
        const key = text.replace(/\s+/g, ' ').trim()
        if (!seen.has(key)) {
          seen.add(key)
          out.push(text)
        }
      }
      continue
    }
    if (rule.type === 5) {
      // @font-face：只保留正文与公式字体
      const family = (rule.style && rule.style.fontFamily) || ''
      if (!DANYA_FONT_RE.test(family)) continue
    } else if (rule.selectorText) {
      const selector = rule.selectorText
      if (DARK_SELECTOR_RE.test(selector)) continue
      if (selector === ':root') {
        // 保留所有自定义属性（含 --quote-bg / --quote-bar-width 这类正文变量），跳过无关根规则
        if (!/--[a-z0-9-]+\s*:/.test(rule.cssText)) continue
      } else if (!DANYA_SELECTOR_RE.test(selector)) {
        continue
      }
    } else {
      continue
    }
    const text = rule.cssText
    const key = text.replace(/\s+/g, ' ').trim()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(text)
  }
}

/**
 * 生产构建会把组件样式抽取为 <link rel="stylesheet">，此时页面没有 <style> 文本。
 * 直接从同源样式表规则中筛选 danya 正文样式，避免导出内容退回 Vditor 默认主题。
 */
function collectStyleSheets() {
  const out = []
  const seen = new Set()
  const sheets = Array.from(document.styleSheets || [])
  for (let i = 0; i < sheets.length; i++) {
    let rules = null
    try {
      rules = sheets[i].cssRules
    } catch (e) {
      // 跨域样式表（CDN）单独抓取，这里跳过
      continue
    }
    if (!rules) continue
    collectRules(rules, out, seen)
  }
  return out.join('\n').trim()
}

/**
 * 读取当前页面中生效的 danya 样式原文。
 * 开发环境下样式在 <style> 标签里，生产构建则抽取为同源 <link> 样式表，两种形式都存在于
 * document.styleSheets 中，统一按规则逐条筛选：既能跳过暗黑模式规则，又不会因为同一个
 * <style> 标签里混有暗黑模式规则而把整份正文样式丢掉。样式表都读不到时再退回 <style> 文本。
 */
export function getTodayStyleCss() {
  const fromSheets = collectStyleSheets()
  if (fromSheets) return fromSheets
  return collectStyleTags()
}

/** 导出时使用的完整正文样式 */
export function getExportStyleCss() {
  return getTodayStyleCss()
}
