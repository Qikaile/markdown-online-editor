/**
 * /* Typora danya 预览增强：
 *    Vditor 3.4.6 的 Lute 不解析 GitHub 提示栏与 ==高亮==，这里在 preview.transform
 *    中补齐，代码块、行内代码与 Vega 图表、信息图占位符不参与转换。
 *
 * @format
 */

import { transformVegaBlocks } from './vegaRenderer'
import { transformInfographicBlocks } from './infographicRenderer'

export const ALERT_MAP = {
  important: { label: 'Important', cls: 'md-alert-important' },
  note: { label: 'Note', cls: 'md-alert-note' },
  info: { label: 'Note', cls: 'md-alert-note' },
  warning: { label: 'Warning', cls: 'md-alert-warning' },
  caution: { label: 'Caution', cls: 'md-alert-caution' },
  danger: { label: 'Attention', cls: 'md-alert-danger' },
  attention: { label: 'Attention', cls: 'md-alert-danger' },
  tip: { label: 'Tip', cls: 'md-alert-tip' },
  success: { label: 'Tip', cls: 'md-alert-tip' },
  custom: { label: '自定义颜色（带图标）', cls: 'md-alert-custom' },
  plain: { label: '', cls: 'md-alert-plain', noIcon: true },
  noicon: { label: '', cls: 'md-alert-plain', noIcon: true },
  clean: { label: '', cls: 'md-alert-plain', noIcon: true }
}

const ALERT_TYPES =
  'IMPORTANT|NOTE|INFO|WARNING|CAUTION|DANGER|ATTENTION|TIP|SUCCESS|CUSTOM|PLAIN|NOICON|CLEAN'
const COLOR_PATTERN = '(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))'
const SIMPLE_HEAD = new RegExp(
  `^\\s*\\[!(${ALERT_TYPES})(?:\\s*\\|\\s*${COLOR_PATTERN})?\\]\\s*`,
  'i'
)

// 将自定义色与白色按 8% 混合，避免使用 html2canvas 不支持的 color-mix()
export function tintWithWhite(color, ratio) {
  const hex = color.replace('#', '')
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map(c => c + c)
          .join('')
      : hex
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#f8f8f8'
  const mix = n => Math.round(parseInt(n, 16) * ratio + 255 * (1 - ratio))
  return `rgb(${mix(full.slice(0, 2))}, ${mix(full.slice(2, 4))}, ${mix(full.slice(4, 6))})`
}

function alertAttrs(cfg, color) {
  if (!cfg.noIcon || !color) return ''
  return ` style="--alert-bar:${color};--alert-bg:${tintWithWhite(color, 0.08)}"`
}

function alertTitle(cfg, type) {
  if (cfg.noIcon || !cfg.label) return ''
  return `<p class="md-alert-text md-alert-text-${type}">${cfg.label}</p>`
}

function transformProse(html) {
  // 同一引用块内连续出现多个 [!TYPE] 段落时，拆成独立引用块
  html = html.replace(/<blockquote>([\s\S]*?)<\/blockquote>/gi, (match, inner) => {
    const paras = inner.match(/<p>[\s\S]*?<\/p>/gi) || []
    if (paras.length < 2 || !paras.some(p => SIMPLE_HEAD.test(p.replace(/^<p>/i, '')))) return match
    const groups = []
    let current = []
    paras.forEach(p => {
      if (current.length && SIMPLE_HEAD.test(p.replace(/^<p>/i, ''))) {
        groups.push(current)
        current = [p]
      } else {
        current.push(p)
      }
    })
    groups.push(current)
    return groups.map(group => `<blockquote>${group.join('')}</blockquote>`).join('')
  })

  // 同一段落中连续出现多个 [!TYPE]、!> 或 ?> 时，先按行拆开，避免后者被前者吞并
  const isTrigger = line => SIMPLE_HEAD.test(line) || /^\s*[!?](&gt;|>)/i.test(line)
  html = html.replace(/<p>([\s\S]*?)<\/p>/gi, (match, inner) => {
    const lines = inner.split(/<br\s*\/?>/i)
    if (lines.length < 2 || !lines.some(isTrigger)) return match
    const groups = []
    let current = []
    lines.forEach(line => {
      if (current.length && isTrigger(line)) {
        groups.push(current)
        current = [line]
      } else {
        current.push(line)
      }
    })
    groups.push(current)
    return groups.map(group => `<p>${group.join('<br>')}</p>`).join('')
  })

  // > [!NOTE]\n> 正文 -> 带类名与标题的提示栏；支持 > [!PLAIN|#颜色] 自定义无图标
  html = html.replace(
    new RegExp(
      `<blockquote>\\s*<p>\\s*\\[!(${ALERT_TYPES})(?:\\s*\\|\\s*${COLOR_PATTERN})?\\]\\s*(?:<br\\s*\\/?>\\s*)?([\\s\\S]*?)<\\/p>`,
      'gi'
    ),
    (match, rawType, color, body) => {
      const type = rawType.toLowerCase()
      const cfg = ALERT_MAP[type]
      if (!cfg) return match
      const title = alertTitle(cfg, type)
      const content = body.trim() ? `<p>${body.trim()}</p>` : ''
      return `<blockquote class="md-alert ${cfg.cls}"${alertAttrs(cfg, color)}>${title}${content ||
        '<p></p>'}`
    }
  )
  // 简化写法：[!note] 说明性信息，对应蓝色。；[!plain|#2e8b74] 自定义无图标
  html = html.replace(
    new RegExp(
      `<p>\\s*\\[!(${ALERT_TYPES})(?:\\s*\\|\\s*${COLOR_PATTERN})?\\]\\s*(?:<br\\s*\\/?>\\s*)?([\\s\\S]*?)<\\/p>`,
      'gi'
    ),
    (match, rawType, color, body) => {
      const type = rawType.toLowerCase()
      const cfg = ALERT_MAP[type]
      if (!cfg) return match
      const title = alertTitle(cfg, type)
      const content = body.trim() ? `<p>${body.trim()}</p>` : ''
      return `<blockquote class="md-alert ${cfg.cls}"${alertAttrs(
        cfg,
        color
      )}>${title}${content}</blockquote>`
    }
  )
  // Typora 强调语法 !> 内容（Lute 会把 > 转义为 &gt;）
  html = html.replace(
    /<blockquote>\s*<p>\s*!(&gt;|>)\s*([\s\S]*?)<\/p>/gi,
    (match, gt, body) => `<blockquote alt="emphasis"><p>${body.trim()}</p></blockquote>`
  )
  html = html.replace(
    /<p>\s*!(&gt;|>)\s*([\s\S]*?)<\/p>/gi,
    (match, gt, body) => `<blockquote alt="emphasis"><p>${body.trim()}</p></blockquote>`
  )
  // Typora 普通提示 ?> 内容：无图标、无标题，正文首行缩进
  html = html.replace(
    /<blockquote>\s*<p>\s*\?(&gt;|>)\s*([\s\S]*?)<\/p>/gi,
    (match, gt, body) =>
      `<blockquote class="md-alert md-alert-plain"><p>${body.trim()}</p></blockquote>`
  )
  html = html.replace(
    /<p>\s*\?(&gt;|>)\s*([\s\S]*?)<\/p>/gi,
    (match, gt, body) =>
      `<blockquote class="md-alert md-alert-plain"><p>${body.trim()}</p></blockquote>`
  )
  // ==高亮== -> <mark>高亮</mark>
  html = html.replace(/==([^=\s][^=]*?[^=\s]|[^=\s])==/g, '<mark>$1</mark>')
  return html
}

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/==([^=]+)==/g, '<mark>$1</mark>')
}

// 兼容仍包在代码围栏里的单行 !> / ?> 内容，其余代码块一律保持原样
function convertFencedCallouts(html) {
  return html.replace(/<pre\b[\s\S]*?<\/pre>/gi, pre => {
    const code = pre.match(/<code\b[^>]*>([\s\S]*?)<\/code>/i)
    if (!code) return pre
    const text = decodeEntities(code[1].replace(/<[^>]+>/g, '')).trim()
    const match = text.match(/^([!?])>\s*([\s\S]+)$/)
    if (!match) return pre
    const body = `<p>${inlineMarkdown(match[2].trim())}</p>`
    return match[1] === '?'
      ? `<blockquote class="md-alert md-alert-plain">${body}</blockquote>`
      : `<blockquote alt="emphasis">${body}</blockquote>`
  })
}

export function danyaTransform(html) {
  if (typeof html !== 'string' || !html) return html
  // 以占位符保护代码块、行内代码、Vega 图表与信息图容器，既避免其中语法被误转，又保持所在段落 <p> 完整
  const protectedParts = []
  const stash = part => {
    const token = `\uE000DANYA_CODE_${protectedParts.length}\uE000`
    protectedParts.push(part)
    return token
  }
  const staged = transformInfographicBlocks(
    transformVegaBlocks(convertFencedCallouts(html))
  ).replace(
    /(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>|<div\b[^>]*class="vditor-(?:vega|infographic)"[^>]*>[\s\S]*?<\/div>)/gi,
    match => stash(match)
  )
  return transformProse(staged).replace(
    /\uE000DANYA_CODE_(\d+)\uE000/g,
    (match, index) => protectedParts[Number(index)] || match
  )
}
