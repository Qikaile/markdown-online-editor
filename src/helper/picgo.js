/**
 * PicGo / 自定义图床上传辅助
 * 采用 PicGo HTTP 服务的 JSON 协议：POST { list: [dataUrl] }，
 * 自动识别常见的返回结构，未启用或上传失败时回退为 base64 内嵌图片。
 *
 * @format
 */

import { getSharedWorkerUrl, normalizeWorkerUrl } from './workerUrl'

export const PICGO_CONFIG_KEY = 'vditorPicgoConfig'

export const DEFAULT_PICGO_CONFIG = {
  enabled: false,
  url: '',
  tinypngEnabled: false,
  tinypngApiKey: '',
  githubToken: '',
  githubRepo: '',
  githubBranch: 'main',
  githubPath: 'images/',
  publicBaseUrl: ''
}

const UPLOAD_TIMEOUT = 30000

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getPicgoConfig() {
  const store = storage()
  const raw = store && store.getItem(PICGO_CONFIG_KEY)
  if (!raw) return Object.assign({}, DEFAULT_PICGO_CONFIG)
  try {
    const parsed = JSON.parse(raw)
    return Object.assign({}, DEFAULT_PICGO_CONFIG, parsed || {})
  } catch (e) {
    return Object.assign({}, DEFAULT_PICGO_CONFIG)
  }
}

export function savePicgoConfig(config) {
  const normalized = {
    enabled: !!(config && config.enabled),
    url: String((config && config.url) || '').trim(),
    tinypngEnabled: !!(config && config.tinypngEnabled),
    tinypngApiKey: String((config && config.tinypngApiKey) || '').trim(),
    githubToken: String((config && config.githubToken) || '').trim(),
    githubRepo: String((config && config.githubRepo) || '').trim(),
    githubBranch: String(
      (config && config.githubBranch) || DEFAULT_PICGO_CONFIG.githubBranch
    ).trim(),
    githubPath:
      config && config.githubPath !== undefined
        ? String(config.githubPath)
            .trim()
            .replace(/^\/+|\/+$/g, '')
        : DEFAULT_PICGO_CONFIG.githubPath,
    publicBaseUrl: String((config && config.publicBaseUrl) || '')
      .trim()
      .replace(/\/+$/, '')
  }
  const store = storage()
  if (store) store.setItem(PICGO_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

export function resolvePicgoUrl(config) {
  const explicit = normalizeWorkerUrl(config && config.url)
  if (explicit) return explicit
  const shared = getSharedWorkerUrl()
  return shared ? `${shared}/upload` : ''
}

/* jsDelivr 系图片前缀格式检查：必须带 /gh/ 与分支，否则 jsDelivr 会把用户名当成 npm 包名 */
export function picgoFieldHint(config) {
  const prefix = String((config && config.publicBaseUrl) || '').trim()
  if (!prefix) return ''
  if (!/jsdelivr|jsdmirror/i.test(prefix)) return ''
  if (/\/gh\//i.test(prefix)) return ''
  const repo = String((config && config.githubRepo) || '').trim() || '用户名/仓库'
  const branch = String((config && config.githubBranch) || 'main').trim() || 'main'
  const folder = String((config && config.githubPath) || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
  const sample = `https://cdn.jsdmirror.com/gh/${repo}@${branch}/${folder || '目录'}`
  return `jsDelivr 图片访问前缀缺少 /gh/ 和分支，正确格式如 ${sample}`
}

export function isPicgoReady(config) {
  return !!(config && config.enabled && /^https?:\/\/[^\s/]+/i.test(resolvePicgoUrl(config)))
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取图片文件失败'))
    reader.readAsDataURL(file)
  })
}

function pickUrl(value) {
  if (typeof value === 'string' && /^https?:\/\//i.test(value.trim())) return value.trim()
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const found = pickUrl(value[i])
      if (found) return found
    }
    return ''
  }
  if (value && typeof value === 'object') {
    const keys = ['url', 'src', 'link', 'imageUrl', 'downloadUrl', 'result', 'data', 'links']
    for (let i = 0; i < keys.length; i++) {
      const found = pickUrl(value[keys[i]])
      if (found) return found
    }
  }
  return ''
}

/** 自动识别 PicGo、常见自建图床和纯文本 URL 的响应 */
export function parsePicgoResponse(text) {
  const raw = String(text == null ? '' : text).trim()
  if (!raw) throw new Error('上传接口没有返回内容')

  let data
  try {
    data = JSON.parse(raw)
  } catch (e) {
    const url = pickUrl(raw)
    if (url) return url
    throw new Error('上传接口返回了非 JSON 内容，且不是有效的图片地址')
  }

  if (data && typeof data === 'object' && data.success === false) {
    throw new Error(data.message || data.error || 'PicGo 上传失败')
  }
  if (data && typeof data === 'object' && (data.code === 400 || data.code === 500)) {
    throw new Error(data.message || data.error || '图床服务返回错误')
  }

  const url = pickUrl(data)
  if (!url) throw new Error('未从上传响应中解析到图片地址')
  return url
}

/** 优先使用云端 Worker 的 /tinypng 代理，避免 api.tinify.com 的浏览器跨域限制 */
function tinypngEndpoints(config) {
  const explicit = String((config && config.tinypngProxyUrl) || '')
    .trim()
    .replace(/\/+$/, '')
  // 压缩代理由 Worker 提供，优先使用共享 Worker 地址，其次才回退到上传接口同源
  let base = explicit || getSharedWorkerUrl()
  if (!base) {
    try {
      const u = new URL(resolvePicgoUrl(config))
      base = u.origin
    } catch (e) {
      /* 上传地址未就绪时使用直连 */
    }
  }
  if (base) {
    return {
      shrink: `${base}/tinypng/shrink`,
      fetchOutput: url => `${base}/tinypng/output?url=${encodeURIComponent(url)}`
    }
  }
  return { shrink: 'https://api.tinify.com/shrink', fetchOutput: url => url }
}

/** 通过 Worker 代理调用 TinyPNG 压缩，仅支持 PNG / JPEG / WebP，其余格式原样返回 */
export async function compressWithTinypng(config, file) {
  const key = String((config && config.tinypngApiKey) || '').trim()
  if (!key) throw new Error('未填写 TinyPNG API Key')
  const type = String((file && file.type) || '').toLowerCase()
  if (!/^image\/(png|jpeg|webp)$/.test(type)) return file
  const endpoints = tinypngEndpoints(config)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const auth = 'Basic ' + btoa('api:' + key)
  let shrinkRes
  try {
    shrinkRes = await fetch(endpoints.shrink, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/octet-stream' },
      body: bytes
    })
  } catch (e) {
    const detail = (e && e.message) || ''
    throw new Error(
      `无法连接 TinyPNG 压缩代理 ${endpoints.shrink}${
        detail ? `（${detail}）` : ''
      }，请确认网络能访问该 Worker 域名且已部署最新版 Worker；workers.dev 在部分网络下不可用，建议绑定自定义域名`
    )
  }
  if (!shrinkRes.ok) {
    const detail = await shrinkRes.text()
    throw new Error(`TinyPNG 返回 HTTP ${shrinkRes.status}：${detail.slice(0, 160)}`)
  }
  const info = await shrinkRes.json()
  const outputUrl = info && info.output && info.output.url
  if (!outputUrl) throw new Error('TinyPNG 未返回压缩结果地址')
  const outRes = await fetch(endpoints.fetchOutput(outputUrl))
  if (!outRes.ok) throw new Error('获取 TinyPNG 压缩结果失败')
  const blob = await outRes.blob()
  return new File([blob], file.name, { type: blob.type || file.type })
}

// 浏览器端填写的 Worker 图床凭证随 PicGo JSON 一起发送，留空则 Worker 回退环境变量
function buildWorkerCredentials(config) {
  const payload = {}
  const fields = ['githubToken', 'githubRepo', 'githubBranch', 'publicBaseUrl']
  for (let i = 0; i < fields.length; i++) {
    const value = String((config && config[fields[i]]) || '').trim()
    if (value) payload[fields[i]] = value
  }
  // 显式清空图片目录表示存到仓库根目录，需发送空字符串而不是省略字段
  if (config && config.githubPath !== undefined) {
    payload.githubPath = String(config.githubPath)
      .trim()
      .replace(/^\/+|\/+$/g, '')
  }
  return payload
}

export async function uploadImageToPicgo(config, file) {
  if (!isPicgoReady(config)) throw new Error('PicGo 上传未启用或地址无效')
  const dataUrl = await fileToDataUrl(file)
  const controller = typeof AbortController === 'function' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), UPLOAD_TIMEOUT) : null
  try {
    const res = await fetch(resolvePicgoUrl(config), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ list: [dataUrl] }, buildWorkerCredentials(config))),
      signal: controller ? controller.signal : undefined
    })
    if (!res.ok) {
      let detail = ''
      try {
        const raw = await res.text()
        try {
          const data = JSON.parse(raw)
          detail = (data && (data.message || data.error)) || ''
        } catch (parseError) {
          detail = raw
        }
      } catch (readError) {
        /* 读取错误详情失败时只显示状态码 */
      }
      detail = String(detail || '')
        .trim()
        .slice(0, 300)
      throw new Error(`上传接口返回 HTTP ${res.status}${detail ? `：${detail}` : ''}`)
    }
    const text = await res.text()
    return parsePicgoResponse(text)
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('上传超时，请检查图床接口是否可用')
    if (e && e.message && /Failed to fetch|NetworkError/i.test(e.message)) {
      throw new Error(
        '无法连接上传接口，请确认网络能访问该 Worker 域名且允许跨域；workers.dev 在部分网络下不可用，建议绑定自定义域名'
      )
    }
    throw e
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function buildImageMarkdown(file, url) {
  const alt = String((file && file.name) || 'image').replace(/[\[\]]/g, '')
  return `![${alt}](${url})`
}

export function buildFallbackImage(file, dataUrl) {
  const alt = String((file && file.name) || 'image').replace(/"/g, '')
  return `<img src="${dataUrl}" alt="${alt}">`
}

/** 统一上传入口：启用时先走 PicGo，未启用或失败时回退 base64 */
export async function insertImageWithPicgo(vditor, file, config, notify, insert) {
  if (!vditor || !file) return { uploaded: false, url: '' }
  const write = text => {
    if (typeof insert === 'function') insert(text)
    else vditor.insertValue(text)
  }
  if (!isPicgoReady(config)) {
    const dataUrl = await fileToDataUrl(file)
    write(buildFallbackImage(file, dataUrl))
    return { uploaded: false, url: '' }
  }
  let uploadFile = file
  let compressed = false
  let compressReason = ''
  if (config && config.tinypngEnabled && config.tinypngApiKey) {
    try {
      const result = await compressWithTinypng(config, file)
      if (result !== file) {
        uploadFile = result
        compressed = true
      }
    } catch (e) {
      compressReason = (e && e.message) || '压缩失败'
    }
  }
  try {
    const url = await uploadImageToPicgo(config, uploadFile)
    write(buildImageMarkdown(file, url))
    if (notify) {
      notify(
        'success',
        compressed
          ? '图片已由 TinyPNG 压缩并上传'
          : compressReason
          ? `TinyPNG 压缩失败（${compressReason}），已上传原图`
          : '图片已通过图床上传'
      )
    }
    return { uploaded: true, url, compressed }
  } catch (e) {
    const reason = (e && e.message) || '上传失败'
    if (notify) notify('warning', `图床上传失败（${reason}），已改为内嵌图片`)
    const dataUrl = await fileToDataUrl(file)
    write(buildFallbackImage(file, dataUrl))
    return { uploaded: false, url: '', error: reason }
  }
}

/** 1x1 透明 PNG，用于测试连接 */
export const TEST_IMAGE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

export function dataUrlToFile(dataUrl, name) {
  const parts = String(dataUrl).split(',')
  const mimeMatch = /^data:([^;]+);base64$/.exec(parts[0] || '')
  const mime = mimeMatch ? mimeMatch[1] : 'image/png'
  const binary = atob(parts[1] || '')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], name || 'picgo-test.png', { type: mime })
}
