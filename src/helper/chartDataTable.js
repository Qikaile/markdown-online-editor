/** @format */

/* 从 Markdown 中的 ECharts / Vega / Vega-Lite 代码块提取数据，
   在 Word 导出时于图表下方附一张可编辑的数据表。 */

const CHART_LANG = {
  echarts: 'echarts',
  vega: 'vega',
  vegalite: 'vega-lite',
  'vega-lite': 'vega-lite',
  vl: 'vega-lite'
}

function escHtml(text) {
  return String(text === undefined || text === null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function cellValue(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    if (Array.isArray(value)) return value.join(', ')
    return value.value !== undefined ? value.value : value.name || ''
  }
  return String(value)
}

/** 按 Markdown 中出现顺序提取图表配置 */
export function extractChartSpecs(markdown) {
  const specs = []
  const re = /```([a-z0-9-]+)\s*\n([\s\S]*?)```/gi
  let match = re.exec(String(markdown || ''))
  while (match) {
    const type = CHART_LANG[(match[1] || '').toLowerCase()]
    if (type) {
      try {
        specs.push({ type, spec: JSON.parse(match[2]) })
      } catch (e) {
        // 非法 JSON 由图表渲染器提示，不生成数据表
      }
    }
    match = re.exec(String(markdown || ''))
  }
  return specs
}

/** ECharts 常见配置的数据提取 */
function echartsTable(option) {
  if (!option || typeof option !== 'object') return null
  const dataset = Array.isArray(option.dataset) ? option.dataset[0] : option.dataset
  if (dataset && Array.isArray(dataset.source) && dataset.source.length > 1) {
    const headers = dataset.source[0].map(cellValue)
    const rows = dataset.source.slice(1, 31).map(row => headers.map((_, i) => cellValue(row[i])))
    return { headers, rows }
  }

  const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis
  const categories = xAxis && Array.isArray(xAxis.data) ? xAxis.data.map(cellValue) : []
  const series = Array.isArray(option.series) ? option.series : []

  if (categories.length && series.length) {
    const headers = ['类别'].concat(series.map((s, i) => cellValue(s.name || `系列 ${i + 1}`)))
    const count = Math.min(categories.length, 30)
    const rows = []
    for (let i = 0; i < count; i += 1) {
      rows.push(
        [categories[i]].concat(series.map(s => cellValue(Array.isArray(s.data) ? s.data[i] : '')))
      )
    }
    return { headers, rows }
  }

  if (
    series.length &&
    Array.isArray(series[0].data) &&
    series[0].data[0] &&
    typeof series[0].data[0] === 'object'
  ) {
    const headers = ['名称', cellValue(series[0].name || '数值')]
    const rows = series[0].data
      .slice(0, 30)
      .map(item => [cellValue(item.name), cellValue(item.value)])
    return { headers, rows }
  }
  return null
}

/** Vega / Vega-Lite 的 data.values 数据提取 */
function vegaTable(spec) {
  if (!spec || typeof spec !== 'object') return null
  const dataList = Array.isArray(spec.data) ? spec.data : spec.data ? [spec.data] : []
  let values = null
  for (let i = 0; i < dataList.length; i += 1) {
    if (dataList[i] && Array.isArray(dataList[i].values)) {
      values = dataList[i].values
      break
    }
  }
  if (!values || !values.length || typeof values[0] !== 'object') return null

  const fields = []
  if (spec.encoding && typeof spec.encoding === 'object') {
    Object.keys(spec.encoding).forEach(channel => {
      const field = spec.encoding[channel] && spec.encoding[channel].field
      if (field && !fields.includes(field)) fields.push(field)
    })
  }
  if (!fields.length) fields.push(...Object.keys(values[0]))
  const headers = fields.slice(0, 8)
  const rows = values.slice(0, 30).map(item => headers.map(key => cellValue(item[key])))
  return { headers, rows }
}

/** 生成带内联样式的 HTML 表格，供 html-to-docx 直接解析 */
export function buildDataTableHtml(type, spec) {
  const data = type === 'echarts' ? echartsTable(spec) : vegaTable(spec)
  if (!data || !data.headers.length || !data.rows.length) return ''
  const head = data.headers
    .map(
      h =>
        `<th style="border:1px solid #d0d7de;padding:4px 8px;background:#f2f4f7;font-weight:bold;font-size:12px;">${escHtml(
          h
        )}</th>`
    )
    .join('')
  const body = data.rows
    .map(row => {
      const cells = data.headers
        .map(
          (_, i) =>
            `<td style="border:1px solid #d0d7de;padding:4px 8px;font-size:12px;">${escHtml(
              row[i]
            )}</td>`
        )
        .join('')
      return `<tr>${cells}</tr>`
    })
    .join('')
  return (
    '<p style="font-size:12px;color:#57606a;margin-top:6px;margin-bottom:4px;">图表数据</p>' +
    `<table style="border-collapse:collapse;width:100%;font-size:12px;margin-bottom:14px;"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
  )
}
