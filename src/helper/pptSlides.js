/** @format */

/* 将 Markdown 拆分为 reveal.js 幻灯片 HTML：
   - 空行包围的 --- 表示水平切页，-- 表示垂直切页
   - 没有显式分页符时，也会在每个一级/二级标题处自动另起一页（文档只含更低级标题时按最高级标题切分）
   - 代码围栏内的分隔符与标题不参与分页；围栏不配对时会尽量修复，避免整篇内容被当成代码块
   - 第一页自动识别为封面页，仅含一级/二级标题的页识别为章节过渡页
   - 使用 reveal.js 自带的 marked 解析，支持 GFM 表格、列表与代码块 */

import marked from 'reveal.js/plugin/markdown/marked'

const HEADING = /^\s{0,3}(#{1,6})\s+\S/
const FENCE = /^\s{0,3}(`{3,}|~{3,})(.*)$/

function isOnlyHeading(html) {
  const blocks = String(html || '').match(/<(h[1-6]|p|ul|ol|table|blockquote|pre|img)\b/gi) || []
  return blocks.length === 1 && /^h[12]$/i.test(blocks[0].slice(1))
}

function renderMarkdown(text) {
  return marked(String(text || '').trim(), {
    gfm: true,
    tables: true,
    breaks: false,
    smartypants: false
  })
}

/**
 * 计算成对代码围栏所占的行区间 [start, end]（含围栏行本身）。
 * 若在围栏未闭合时又遇到带语言标记的新围栏（```md 等），说明前面的围栏是残缺的，改从新围栏重新配对；
 * 直到结尾都没有闭合的围栏不计入区间，避免它把后文全部吞进代码块。
 */
function fenceRanges(lines) {
  const ranges = []
  let open = -1
  let mark = ''
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(FENCE)
    if (!match) continue
    const char = match[1][0]
    const info = match[2].trim()
    if (open < 0) {
      open = i
      mark = char
      continue
    }
    if (char === mark && !info) {
      ranges.push([open, i])
      open = -1
      continue
    }
    // 围栏内出现带语言标记的新围栏：放弃前一个残缺围栏，从这一行重新开始
    open = i
    mark = char
  }
  return ranges
}

function inRanges(ranges, index) {
  for (let i = 0; i < ranges.length; i++) {
    if (index >= ranges[i][0] && index <= ranges[i][1]) return true
  }
  return false
}

/** 按单独一行的分隔符切分，忽略代码围栏内部的分隔符（例如示例代码里的 ---） */
function splitOutsideFences(text, marker) {
  const lines = String(text || '').split(/\r?\n/)
  const ranges = fenceRanges(lines)
  const parts = []
  let current = []
  lines.forEach((line, index) => {
    if (!inRanges(ranges, index) && line.trim() === marker) {
      parts.push(current.join('\n'))
      current = []
      return
    }
    current.push(line)
  })
  parts.push(current.join('\n'))
  return parts
}

/** 收集正文（代码围栏之外）出现过的标题级别 */
function collectHeadingLevels(lines, ranges) {
  const levels = []
  lines.forEach((line, index) => {
    if (inRanges(ranges, index)) return
    const match = line.match(HEADING)
    if (match) levels.push(match[1].length)
  })
  return levels
}

/**
 * 按标题把一个分页片段拆成多张幻灯片：
 * 默认在 # 与 ## 处另起一页；文档里没有一、二级标题时，退而在最高级标题处切分。
 * 片段开头的标题不会产生空白页，代码围栏内的 # 行也不会被当作标题。
 */
function splitByHeadings(text) {
  const source = String(text || '')
  const lines = source.split(/\r?\n/)
  const ranges = fenceRanges(lines)
  const levels = collectHeadingLevels(lines, ranges)
  if (!levels.length) return [source]
  const topLevels = levels.filter(level => level <= 2)
  const splitLevels = topLevels.length ? [1, 2] : [Math.min.apply(null, levels)]

  const parts = []
  let current = []
  let hasContent = false
  lines.forEach((line, index) => {
    if (!inRanges(ranges, index)) {
      const match = line.match(HEADING)
      if (match && splitLevels.indexOf(match[1].length) >= 0) {
        if (hasContent && current.join('\n').trim()) {
          parts.push(current.join('\n'))
          current = []
        }
        hasContent = false
      }
    }
    current.push(line)
    if (line.trim()) hasContent = true
  })
  if (current.join('\n').trim()) parts.push(current.join('\n'))
  return parts.length ? parts : [source]
}

/** 生成 reveal.js 的 <section> 结构字符串 */
export function buildSlidesHtml(markdown) {
  const source = String(markdown || '').trim()
  if (!source) {
    return '<section class="ppt-cover"><h1>未命名演示</h1></section>'
  }

  const horizontal = splitOutsideFences(source, '---').filter(part => part.trim())
  const coverSeen = { value: false }
  const sections = []

  horizontal.forEach(group => {
    const vertical = splitOutsideFences(group, '--').filter(part => part.trim())
    if (vertical.length <= 1) {
      splitByHeadings(vertical[0] || '').forEach(piece => {
        sections.push(buildOneSection(renderMarkdown(piece), coverSeen))
      })
      return
    }
    const inner = []
    vertical.forEach(part => {
      splitByHeadings(part).forEach(piece => {
        inner.push(buildOneSection(renderMarkdown(piece), coverSeen))
      })
    })
    sections.push(`<section>\n${inner.join('\n')}\n</section>`)
  })

  return sections.join('\n')
}

function buildOneSection(html, coverSeen) {
  let cls = 'ppt-content'
  if (!coverSeen.value && /<h1\b/i.test(html)) {
    cls = 'ppt-cover'
    coverSeen.value = true
  } else if (isOnlyHeading(html)) {
    cls = 'ppt-section'
  }
  return `<section class="${cls}">${html}</section>`
}
