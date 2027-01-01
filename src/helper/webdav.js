/** @format */

/* WebDAV 自动保存：兼容坚果云、Nextcloud、OwnCloud、Alist 等支持 WebDAV 的服务。
   配置保存在当前浏览器 localStorage，密码为服务商提供的应用密码。
   配置里的 path 为远程文件夹，留空表示保存到 WebDAV 根目录；每个文档按「文件夹/文档标题.md」分别保存。
   默认通过同源 /webdav-proxy 转发请求，绕开浏览器跨域（CORS）限制。 */

import { sanitizeFileName } from './documents'

export const WEBDAV_CONFIG_KEY = 'vditorWebdavConfig'
const SYNCED_KEY = 'vditorWebdavSynced'
const PATH_MIGRATION_KEY = 'vditorWebdavRootPathMigrated'
const PROXY_HEALTH_PATH = '/webdav-proxy/health'
const PROXY_PREFIX = '/webdav-proxy'

export const DEFAULT_WEBDAV_CONFIG = {
  enabled: false,
  url: 'https://dav.jianguoyun.com/dav/',
  username: '',
  password: '',
  path: 'markdown-online-editor/',
  proxyEnabled: true
}

let proxyChecked = null

export function getWebDavConfig() {
  try {
    const raw = localStorage.getItem(WEBDAV_CONFIG_KEY)
    if (!raw) return { ...DEFAULT_WEBDAV_CONFIG }
    const parsed = JSON.parse(raw) || {}
    const result = {
      ...DEFAULT_WEBDAV_CONFIG,
      ...parsed,
      proxyEnabled: parsed.proxyEnabled !== false
    }
    // 曾把远程文件夹留空的配置自动恢复到默认子目录，只执行一次，之后仍允许手动留空
    if (result.path === '' && !localStorage.getItem(PATH_MIGRATION_KEY)) {
      result.path = DEFAULT_WEBDAV_CONFIG.path
      localStorage.setItem(WEBDAV_CONFIG_KEY, JSON.stringify(result))
      localStorage.setItem(PATH_MIGRATION_KEY, '1')
    }
    return result
  } catch (e) {
    return { ...DEFAULT_WEBDAV_CONFIG }
  }
}

export function saveWebDavConfig(config) {
  const normalized = { ...DEFAULT_WEBDAV_CONFIG, ...(config || {}) }
  normalized.url = String(normalized.url || '').trim()
  normalized.username = String(normalized.username || '').trim()
  normalized.path = String(normalized.path || '').trim()
  normalized.enabled = !!normalized.enabled
  normalized.proxyEnabled = normalized.proxyEnabled !== false
  proxyChecked = null
  try {
    localStorage.setItem(PATH_MIGRATION_KEY, '1')
    localStorage.setItem(WEBDAV_CONFIG_KEY, JSON.stringify(normalized))
  } catch (e) {
    /* 忽略写入失败 */
  }
  return normalized
}

/* 坚果云常见填写错误提示：用户名必须是登录邮箱 */
export function webdavFieldHint(config) {
  const url = String((config && config.url) || '').trim()
  if (!/jianguoyun\.com/i.test(url)) return ''
  const username = String((config && config.username) || '').trim()
  if (username && !username.includes('@')) {
    return '坚果云的用户名要填登录邮箱（形如 name@example.com），那串应用密码填在「应用密码」一栏'
  }
  return ''
}

export function isWebDavReady(config) {
  // path 可留空，表示直接保存到 WebDAV 根目录
  return !!(
    config &&
    config.enabled &&
    String(config.url || '').trim() &&
    String(config.username || '').trim() &&
    config.password
  )
}

/* 记录已上传文档的标题与内容摘要：重命名或删除时清理旧文件，离开页面时判断是否有未同步的更改 */
export function hashContent(text) {
  const str = String(text || '')
  let hash = 5381
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0
  }
  return `${str.length}:${hash.toString(36)}`
}

function readSyncedMap() {
  try {
    const raw = localStorage.getItem(SYNCED_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (e) {
    return {}
  }
}

function writeSyncedMap(map) {
  try {
    localStorage.setItem(SYNCED_KEY, JSON.stringify(map))
  } catch (e) {
    /* 忽略写入失败 */
  }
}

export function getSyncedTitle(docId) {
  if (!docId) return ''
  const map = readSyncedMap()
  const entry = map[docId]
  if (!entry) return ''
  if (typeof entry === 'string') return entry
  return entry.title ? String(entry.title) : ''
}

export function getSyncedHash(docId) {
  if (!docId) return ''
  const map = readSyncedMap()
  const entry = map[docId]
  if (!entry || typeof entry === 'string') return ''
  return entry.hash ? String(entry.hash) : ''
}

/* 已同步文档所在的云端目录（相对虚拟根目录，不含结尾斜杠）；旧记录没有该字段，视为默认远程文件夹 */
export function getSyncedDir(docId) {
  if (!docId) return ''
  const map = readSyncedMap()
  const entry = map[docId]
  if (!entry || typeof entry === 'string') return ''
  return entry.dir ? String(entry.dir) : ''
}

export function setSyncedTitle(docId, title, hash, dir) {
  if (!docId || !title) return
  const map = readSyncedMap()
  const entry = map[docId] && typeof map[docId] === 'object' ? map[docId] : {}
  if (dir) entry.dir = String(dir).trim().replace(/^\/+|\/+$/g, '')
  else delete entry.dir
  map[docId] = { ...entry, title: String(title), hash: hash || '' }
  writeSyncedMap(map)
}

export function clearSyncedTitle(docId) {
  if (!docId) return
  const map = readSyncedMap()
  if (!map[docId]) return
  delete map[docId]
  writeSyncedMap(map)
}

function normalizeBase(url) {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '')
}

const JIANGUOYUN_PREFIX = '我的坚果云'

/* 坚果云的 WebDAV 根目录 /dav/ 下还隔着一层「我的坚果云」，
   只有服务器地址直接指向 /dav/ 时才需要自动补上这一层前缀 */
function jianguoyunPrefix(config) {
  try {
    const url = new URL(normalizeBase(config && config.url))
    if (!/(^|\.)jianguoyun\.com$/i.test(url.hostname)) return ''
    const pathname = url.pathname.replace(/\/+$/, '')
    return /\/dav$/i.test(pathname) ? JIANGUOYUN_PREFIX : ''
  } catch (e) {
    return ''
  }
}

/* 把配置里的相对路径映射为实际 WebDAV 路径：坚果云自动落到「我的坚果云」内 */
function withJianguoyunRoot(config, dir) {
  const prefix = jianguoyunPrefix(config)
  const clean = String(dir || '').replace(/^\/+/, '')
  if (!prefix) return clean
  if (!clean) return `${prefix}/`
  if (clean === prefix || clean.startsWith(`${prefix}/`)) return clean
  return `${prefix}/${clean}`
}

/* 反向映射：把用户可能带上的「我的坚果云/」前缀去掉，统一按虚拟根目录处理 */
function toVirtualDir(config, dir) {
  const prefix = jianguoyunPrefix(config)
  let clean = String(dir || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
  if (!prefix) return clean
  if (clean === prefix) return ''
  if (clean.startsWith(`${prefix}/`)) clean = clean.slice(prefix.length + 1)
  return clean
}

function serverDirPath(config, virtualDir) {
  const prefix = jianguoyunPrefix(config)
  const clean = String(virtualDir || '').replace(/^\/+|\/+$/g, '')
  if (!prefix) return clean
  return clean ? `${prefix}/${clean}` : prefix
}

function encodePath(path) {
  return String(path || '')
    .trim()
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map(segment => encodeURIComponent(segment))
    .join('/')
}

/* 配置里的 path 视为远程文件夹；兼容旧配置里以 .md 结尾的固定文件名，自动取其所在目录 */
export function resolveRemoteDir(config) {
  let dir = String((config && config.path) || '').trim()
  if (/\.md$/i.test(dir)) dir = dir.replace(/[^/]*$/, '')
  dir = dir.replace(/^\/+/, '')
  dir = withJianguoyunRoot(config, dir)
  if (dir && !/\/$/.test(dir)) dir += '/'
  return dir
}

/* 配置里的远程文件夹相对虚拟根目录（坚果云为「我的坚果云」）的路径，不带结尾斜杠 */
export function resolveVirtualDir(config) {
  let dir = String((config && config.path) || '').trim()
  if (/\.md$/i.test(dir)) dir = dir.replace(/[^/]*$/, '')
  return toVirtualDir(config, dir)
}

export function buildDocRemotePath(config, title, virtualDir) {
  const dir = String(virtualDir || '').trim()
  if (dir) {
    const realDir = serverDirPath(config, toVirtualDir(config, dir))
    return `${realDir ? `${realDir}/` : ''}${sanitizeFileName(title)}.md`
  }
  return `${resolveRemoteDir(config)}${sanitizeFileName(title)}.md`
}

export function buildFileUrl(config, remotePath) {
  return `${normalizeBase(config.url)}/${encodePath(remotePath)}`
}

export async function isProxyAvailable() {
  if (proxyChecked !== null) return proxyChecked
  try {
    const res = await fetch(PROXY_HEALTH_PATH, { cache: 'no-store' })
    const data = await res.json()
    proxyChecked = !!(res.ok && data && data.ok)
  } catch (e) {
    proxyChecked = false
  }
  return proxyChecked
}

function parsedOrigin(config) {
  try {
    return new URL(normalizeBase(config.url))
  } catch (e) {
    throw new Error('WebDAV 服务器地址无效，请检查是否以 http:// 或 https:// 开头')
  }
}

function proxyUrl(config, remotePath) {
  const origin = parsedOrigin(config)
  const basePath = origin.pathname.replace(/\/+$/, '')
  const parts = [encodePath(basePath), encodePath(remotePath)].filter(Boolean)
  return `${PROXY_PREFIX}/${parts.join('/')}`
}

async function requestInfo(config) {
  if (config.proxyEnabled === false) return { proxy: false, headers: {} }
  const ok = await isProxyAvailable()
  if (!ok) {
    throw new Error(
      '未检测到 WebDAV 代理服务，请使用 yarn serve 启动项目，或执行 npm run webdav:serve；也可在设置中关闭代理转发'
    )
  }
  return { proxy: true, headers: { 'X-WebDAV-Target': parsedOrigin(config).origin } }
}

function authHeader(config) {
  const raw = `${config.username}:${config.password}`
  const bytes = new TextEncoder().encode(raw)
  let binary = ''
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte)
  })
  return `Basic ${btoa(binary)}`
}

function networkError(proxy) {
  const message = proxy
    ? '无法连接 WebDAV 服务器，请检查服务器地址与网络'
    : '无法连接服务器，可能是网络不可用或服务未允许跨域访问'
  const err = new Error(message)
  err.code = 'NETWORK'
  return err
}

function statusError(status) {
  const messages = {
    400: '请求参数有误，请检查远程文件夹与文档标题',
    401: '认证失败，请检查用户名和应用密码',
    403: '没有权限访问该路径',
    404: '远程路径不存在',
    409: '远程目录不存在且无法自动创建',
    410: '云端路径已被删除（可能在回收站中），请清空坚果云回收站或修改远程文件夹后重试',
    413: '文档过大，超出服务商限制',
    423: '文件被锁定，请稍后重试',
    500: 'WebDAV 代理转发失败，请检查服务器地址与代理服务',
    502: 'WebDAV 代理连接失败，请检查服务器地址与网络',
    507: '云端存储空间不足'
  }
  const err = new Error(messages[status] || `请求失败（HTTP ${status}）`)
  err.status = status
  return err
}

/* 探测远端目录状态，返回 exists（已存在）/ missing（确定不存在）/ trash（在回收站）/ unknown（服务不支持或异常）。
   坚果云对已存在的目录再次 MKCOL 时不会报错，而是自动新建一个「名称-1」的副本，
   因此创建目录前必须先确认目标确实不存在。 */
async function probeDir(url, headers) {
  try {
    const res = await fetch(url, {
      method: 'PROPFIND',
      headers: { ...headers, Depth: '0' }
    })
    if (res.status === 207 || res.ok) return 'exists'
    if (res.status === 404 || res.status === 409) return 'missing'
    if (res.status === 410) return 'trash'
    // 认证或权限问题下不要尝试创建，避免在错误位置产生多余目录
    if (res.status === 401 || res.status === 403) return 'exists'
    return 'unknown'
  } catch (e) {
    return 'unknown'
  }
}

function dirConflictError() {
  const err = new Error(
    '云端已存在同名文件夹（可能还在坚果云回收站中），无法创建远程文件夹，请清空回收站或更换远程文件夹名称'
  )
  err.code = 'DIR_CONFLICT'
  return err
}

/* 同一个远程目录的补建任务只保留一个，避免多个文档同时上传时并发 MKCOL */
const dirEnsureTasks = new Map()

async function ensureParentDirs(config, headers, remotePath, proxy) {
  const segments = String(remotePath || '')
    .split('/')
    .filter(Boolean)
    .slice(0, -1)
  if (!segments.length) return
  // 只创建远程文件夹自身的层级。服务器地址中的 /dav 是坚果云的 WebDAV 前缀，
  // 「我的坚果云」是它下面自带的根文件夹，已存在，不能也不需要 MKCOL。
  const prefix = jianguoyunPrefix(config)
  const base = proxy ? proxyUrl(config, '') : normalizeBase(config.url)
  const key = `${base}|${segments.join('/')}`
  if (dirEnsureTasks.has(key)) return dirEnsureTasks.get(key)
  const task = (async () => {
    let current = base
    for (let i = 0; i < segments.length; i++) {
      current += `/${encodeURIComponent(segments[i])}`
      if (prefix && i === 0 && segments[i] === prefix) continue
      const state = await probeDir(current, headers)
      if (state === 'trash') throw dirConflictError()
      // 已存在或无法判断时都不主动 MKCOL，交给后续 PUT 给出结果
      if (state !== 'missing') continue
      let res
      try {
        // MKCOL 创建目录：201 新建成功、405 已存在、409 父级不存在等均忽略
        res = await fetch(current, { method: 'MKCOL', headers })
      } catch (e) {
        continue
      }
      if (res && (res.ok || res.status === 201) && res.status !== 405) {
        // 创建后核对目标路径：若服务端把重名目录改成「名称-1」，这里会探测不到
        const verify = await probeDir(current, headers)
        if (verify === 'missing') throw dirConflictError()
      }
    }
  })()
  dirEnsureTasks.set(key, task)
  try {
    await task
  } finally {
    dirEnsureTasks.delete(key)
  }
}

export async function uploadWebDav(config, content, title, virtualDir) {
  const info = await requestInfo(config)
  const remotePath = buildDocRemotePath(config, title, virtualDir)
  const fileUrl = info.proxy ? proxyUrl(config, remotePath) : buildFileUrl(config, remotePath)
  const headers = { ...info.headers, Authorization: authHeader(config) }
  const put = () =>
    fetch(fileUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'text/markdown; charset=utf-8'
      },
      body: content
    })

  let res
  try {
    res = await put()
  } catch (e) {
    throw networkError(info.proxy)
  }
  if (res.ok) return { ok: true, status: res.status, path: remotePath }

  // 410 表示云端路径已被删除且仍在回收站中，此时不能尝试重建，否则坚果云会生成「名称-1」副本
  if (res.status === 404 || res.status === 409) {
    await ensureParentDirs(config, headers, remotePath, info.proxy)
    try {
      res = await put()
    } catch (e) {
      throw networkError(info.proxy)
    }
    if (res.ok) return { ok: true, status: res.status, path: remotePath }
  }
  throw statusError(res.status)
}

/* 删除云端文件：仅用于文档重命名或删除后的清理，失败时静默忽略 */
export async function deleteWebDav(config, title, virtualDir) {
  const info = await requestInfo(config)
  const remotePath = buildDocRemotePath(config, title, virtualDir)
  const fileUrl = info.proxy ? proxyUrl(config, remotePath) : buildFileUrl(config, remotePath)
  try {
    const res = await fetch(fileUrl, {
      method: 'DELETE',
      headers: { ...info.headers, Authorization: authHeader(config) }
    })
    if (res.ok || res.status === 404) return { ok: true, status: res.status }
    return { ok: false, status: res.status }
  } catch (e) {
    return { ok: false, status: 0 }
  }
}

export async function testWebDav(config) {
  const base = normalizeBase(config.url)
  if (!base) throw new Error('请填写 WebDAV 服务器地址')
  if (!String(config.username || '').trim()) throw new Error('请填写用户名')
  if (!config.password) throw new Error('请填写应用密码')
  const info = await requestInfo(config)
  const checkUrl = info.proxy ? `${proxyUrl(config, '')}/` : `${base}/`
  let res
  try {
    res = await fetch(checkUrl, {
      method: 'PROPFIND',
      headers: {
        ...info.headers,
        Authorization: authHeader(config),
        Depth: '0'
      }
    })
  } catch (e) {
    throw networkError(info.proxy)
  }
  if (res.status === 207 || res.ok) return { ok: true, status: res.status }
  if (res.status === 405 || res.status === 501) {
    // 个别服务不支持 PROPFIND，退回 OPTIONS 校验连通性
    try {
      const opt = await fetch(checkUrl, {
        method: 'OPTIONS',
        headers: { ...info.headers, Authorization: authHeader(config) }
      })
      if (opt.ok) return { ok: true, status: opt.status }
      throw statusError(opt.status)
    } catch (e) {
      if (e.status) throw e
      throw networkError(info.proxy)
    }
  }
  throw statusError(res.status)
}

/** 按 localName 在 XML 文档中查找节点，兼容 d:、D:、lp1: 等命名空间前缀 */
function byLocalName(root, name) {
  return Array.from(root.getElementsByTagName('*')).filter(el => el.localName === name)
}

/**
 * 查询 WebDAV 远程目录下的子文件夹（PROPFIND Depth:1）。
 * dir 为相对服务器根的路径，留空表示根目录；返回 { path, folders, files }。
 */
export async function listWebDavFolders(config, dir) {
  const base = normalizeBase(config.url)
  if (!base) throw new Error('请填写 WebDAV 服务器地址')
  if (!String(config.username || '').trim()) throw new Error('请填写用户名')
  if (!config.password) throw new Error('请填写应用密码')
  const info = await requestInfo(config)
  // 对坚果云来说，这里的 dir 是相对「我的坚果云」的虚拟路径，实际请求时再补上这一层
  const clean = toVirtualDir(config, dir)
  const realDir = serverDirPath(config, clean)
  const root = info.proxy ? proxyUrl(config, '') : base
  const checkUrl = realDir ? `${root}/${encodePath(realDir)}/` : `${root}/`
  let res
  try {
    res = await fetch(checkUrl, {
      method: 'PROPFIND',
      headers: {
        ...info.headers,
        Authorization: authHeader(config),
        Depth: '1'
      }
    })
  } catch (e) {
    throw networkError(info.proxy)
  }
  if (res.status === 404) throw statusError(404)
  if (res.status === 405 || res.status === 501) {
    throw new Error('当前 WebDAV 服务不支持文件夹查询（PROPFIND）')
  }
  if (!res.ok && res.status !== 207) throw statusError(res.status)

  const xml = await res.text()
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('云端返回的目录信息无法解析')
  // WebDAV 返回的 href 基于服务器路径（如 /dav/...），代理模式下并非 /webdav-proxy/dav/...
  const serverBase = new URL(normalizeBase(config.url)).pathname.replace(/\/+$/, '')
  const serverDir = `${serverBase}${realDir ? `/${realDir}` : ''}`
  const prefix = `${serverDir}/`
  const folders = []
  const files = []
  const responses = byLocalName(doc.documentElement, 'response')
  responses.forEach(item => {
    const hrefEl = byLocalName(item, 'href')[0]
    if (!hrefEl) return
    let href = decodeURIComponent((hrefEl.textContent || '').trim())
    try {
      href = decodeURIComponent(new URL(href, window.location.href).pathname)
    } catch (e) {
      /* 保留相对路径 */
    }
    href = href.replace(/\/+$/, '')
    if (!href.startsWith(prefix)) return
    const name = href.slice(prefix.length)
    if (!name || name.includes('/')) return
    const isCollection = byLocalName(item, 'collection').length > 0
    const sizeEl = byLocalName(item, 'getcontentlength')[0]
    const modEl = byLocalName(item, 'getlastmodified')[0]
    const entry = {
      name,
      path: clean ? `${clean}/${name}/` : `${name}/`,
      size: sizeEl ? Number(sizeEl.textContent) || 0 : 0,
      lastModified: modEl ? String(modEl.textContent || '').trim() : ''
    }
    if (isCollection) folders.push(entry)
    else files.push(entry)
  })
  folders.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  return { path: clean ? `${clean}/` : '', folders, files }
}

/** 列出远程文件夹（配置里的远程文件夹）下的 Markdown 文档 */
export async function listWebDavDocuments(config) {
  const virtualDir = resolveVirtualDir(config)
  const result = await listWebDavFolders(config, virtualDir)
  const realDir = serverDirPath(config, virtualDir)
  return (result.files || [])
    .filter(item => /\.md$/i.test(item.name))
    .map(item => ({
      name: item.name,
      title: item.name.replace(/\.md$/i, ''),
      filePath: realDir ? `${realDir}/${item.name}` : item.name,
      size: item.size || 0,
      lastModified: item.lastModified || ''
    }))
}

/**
 * 递归读取配置远程文件夹下的目录树（PROPFIND Depth:1 逐层查询）。
 * 为避免坚果云 WebDAV 频率限制，默认最多 4 层、60 个子目录；超出部分在界面提示。
 * 返回根节点 { type: 'folder', name, dir, children }，children 含 folder / file 节点。
 */
export async function listWebDavTree(config, options = {}) {
  const maxDepth = Math.max(1, Math.min(5, Number(options.maxDepth) || 4))
  const maxFolders = Math.max(1, Math.min(120, Number(options.maxFolders) || 60))
  const rootDir = resolveVirtualDir(config)
  const rootResult = await listWebDavFolders(config, rootDir)
  const rootName = rootDir.split('/').filter(Boolean).pop() || '我的坚果云'
  const root = { type: 'folder', name: rootName, dir: rootDir, children: [] }
  let folderCount = 0
  let truncated = false
  const queue = [{ node: root, depth: 0 }]
  while (queue.length) {
    const { node, depth } = queue.shift()
    const result = node === root ? rootResult : await listWebDavFolders(config, node.dir)
    const cleanDir = toVirtualDir(config, node.dir)
    const realDir = serverDirPath(config, cleanDir)
    ;(result.folders || []).forEach(item => {
      if (folderCount >= maxFolders) {
        truncated = true
        return
      }
      folderCount += 1
      const child = {
        type: 'folder',
        name: item.name,
        dir: toVirtualDir(config, item.path),
        children: []
      }
      node.children.push(child)
      if (depth + 1 < maxDepth) queue.push({ node: child, depth: depth + 1 })
      else truncated = true
    })
    ;(result.files || []).forEach(item => {
      if (!/\.md$/i.test(item.name)) return
      node.children.push({
        type: 'file',
        name: item.name,
        title: item.name.replace(/\.md$/i, ''),
        dir: cleanDir,
        filePath: realDir ? `${realDir}/${item.name}` : item.name,
        size: item.size || 0,
        lastModified: item.lastModified || ''
      })
    })
  }
  root.truncated = truncated
  return root
}

/** 把目录树中的 Markdown 文件展开为平铺列表，便于计数与按路径查找 */
export function collectCloudDocuments(root) {
  const docs = []
  const walk = node => {
    if (!node) return
    ;(node.children || []).forEach(child => {
      if (child.type === 'file') docs.push(child)
      else walk(child)
    })
  }
  walk(root)
  return docs
}

/** 下载远程 Markdown 文档内容 */
export async function downloadWebDav(config, remotePath) {
  const info = await requestInfo(config)
  const fileUrl = info.proxy ? proxyUrl(config, remotePath) : buildFileUrl(config, remotePath)
  let res
  try {
    res = await fetch(fileUrl, {
      method: 'GET',
      headers: { ...info.headers, Authorization: authHeader(config) }
    })
  } catch (e) {
    throw networkError(info.proxy)
  }
  if (!res.ok) throw statusError(res.status)
  return res.text()
}

/** 在 WebDAV 远程路径下新建文件夹 */
export async function createWebDavFolder(config, dir, name) {
  const info = await requestInfo(config)
  const cleanName = String(name || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
  if (!cleanName || cleanName.includes('/')) throw new Error('文件夹名称不能包含斜杠')
  const clean = toVirtualDir(config, dir)
  const realDir = serverDirPath(config, clean)
  const root = info.proxy ? proxyUrl(config, '') : normalizeBase(config.url)
  const target = `${root}/${encodePath(realDir ? `${realDir}/${cleanName}` : cleanName)}`
  const headers = { ...info.headers, Authorization: authHeader(config) }
  // 坚果云对已存在目录再次 MKCOL 会自动新建「名称-1」副本，先确认目标不存在再创建
  const state = await probeDir(target, headers)
  if (state === 'exists') throw new Error(`云端已存在同名文件夹「${cleanName}」，请换一个名称`)
  if (state === 'trash') throw dirConflictError()
  let res
  try {
    res = await fetch(target, {
      method: 'MKCOL',
      headers
    })
  } catch (e) {
    throw networkError(info.proxy)
  }
  if (res.ok || res.status === 201 || res.status === 405) {
    if (res.status !== 405) {
      const verify = await probeDir(target, headers)
      if (verify === 'missing') throw dirConflictError()
    }
    return { path: clean ? `${clean}/${cleanName}/` : `${cleanName}/` }
  }
  throw statusError(res.status)
}
