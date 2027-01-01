/**
 * 账号登录与云端账号配置同步
 * 通过同一个 Cloudflare Worker 完成 GitHub OAuth 或邮箱验证码登录，
 * 所有设置（WebDAV、图床、TinyPNG、AI、DeepL、Gemini 聊天）经 AES-GCM 加密后存入 Cloudflare KV。
 *
 * @format
 */

import { getWebDavConfig, saveWebDavConfig } from './webdav'
import { getPicgoConfig, savePicgoConfig } from './picgo'
import { getCfAiConfig, saveCfAiConfig } from './cfAi'
import { getDeeplConfig, saveDeeplConfig } from './deepl'
import { getGeminiChatConfig, saveGeminiChatConfig } from './geminiChat'
import { getAiRouterSavedConfig, saveAiRouterConfig } from './aiRouter'
import { DEFAULT_WORKER_URL, SHARED_WORKER_CONFIG_KEY } from './workerUrl'

export const ACCOUNT_CONFIG_KEY = SHARED_WORKER_CONFIG_KEY
export const ACCOUNT_SESSION_KEY = 'vditorAccountSession'
export const WORKER_URL_HISTORY_KEY = 'vditorWorkerUrlHistory'
export const AUTH_MESSAGE_TYPE = 'markdown-editor-github-auth'

export const DEFAULT_ACCOUNT_CONFIG = {
  enabled: false,
  workerUrl: ''
}

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getAccountConfig() {
  const store = storage()
  const raw = store && store.getItem(ACCOUNT_CONFIG_KEY)
  if (!raw) return Object.assign({}, DEFAULT_ACCOUNT_CONFIG)
  try {
    return Object.assign({}, DEFAULT_ACCOUNT_CONFIG, JSON.parse(raw) || {})
  } catch (e) {
    return Object.assign({}, DEFAULT_ACCOUNT_CONFIG)
  }
}

export function saveAccountConfig(config) {
  const normalized = {
    enabled: !!(config && config.enabled),
    workerUrl: String((config && config.workerUrl) || '')
      .trim()
      .replace(/\/+$/, '')
  }
  const store = storage()
  if (store) store.setItem(ACCOUNT_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

// 浏览器本地记住输入过的云端 Worker 地址，最多保留 10 条，最新置顶
export function getWorkerUrlHistory() {
  const store = storage()
  const raw = store && store.getItem(WORKER_URL_HISTORY_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(item =>
        String(item || '')
          .trim()
          .replace(/\/+$/, '')
      )
      .filter(item => /^https?:\/\/[^\s/]+/i.test(item))
  } catch (e) {
    return []
  }
}

export function rememberWorkerUrl(url) {
  const normalized = String(url || '')
    .trim()
    .replace(/\/+$/, '')
  if (!/^https?:\/\/[^\s/]+/i.test(normalized)) return getWorkerUrlHistory()
  const history = [normalized]
    .concat(getWorkerUrlHistory().filter(item => item !== normalized))
    .slice(0, 10)
  const store = storage()
  if (store) store.setItem(WORKER_URL_HISTORY_KEY, JSON.stringify(history))
  return history
}

export function clearWorkerUrlHistory() {
  const store = storage()
  if (store) store.removeItem(WORKER_URL_HISTORY_KEY)
  return []
}

export function getAccountSession() {
  const store = storage()
  const raw = store && store.getItem(ACCOUNT_SESSION_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && parsed.token ? parsed : null
  } catch (e) {
    return null
  }
}

export function setAccountSession(session) {
  const store = storage()
  const normalized =
    session && session.token ? { token: String(session.token), user: session.user || null } : null
  if (!store) return normalized
  if (normalized) store.setItem(ACCOUNT_SESSION_KEY, JSON.stringify(normalized))
  else store.removeItem(ACCOUNT_SESSION_KEY)
  return normalized
}

export function clearAccountSession() {
  return setAccountSession(null)
}

export function resolveWorkerBase(config) {
  const base = String((config && config.workerUrl) || getAccountConfig().workerUrl || '')
    .trim()
    .replace(/\/+$/, '')
  return base || DEFAULT_WORKER_URL
}

export function buildGithubAuthUrl(config) {
  const base = resolveWorkerBase(config)
  if (!base) throw new Error('请先填写云端 Worker 地址')
  const redirect = `${window.location.origin}${window.location.pathname}`
  return `${base}/auth/github?redirect=${encodeURIComponent(redirect)}`
}

// 弹出 GitHub 授权窗口，等待 Worker 通过 postMessage 回传签名会话
export async function loginWithGithub(config) {
  const base = resolveWorkerBase(config)
  if (!/^https?:\/\/[^\s/]+/i.test(base)) {
    throw new Error('请先填写有效的云端 Worker 地址')
  }
  let health
  try {
    const res = await fetch(`${base}/health`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    health = await res.json()
  } catch (e) {
    throw new Error('无法连接云端 Worker，请检查地址与网络')
  }
  if (health && health.accountConfigured === false) {
    throw new Error(
      'Worker 未配置 GitHub OAuth：请先绑定 SETTINGS_KV，并配置 GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET、COOKIE_SECRET'
    )
  }
  const allowedOrigin = new URL(base).origin
  let popup
  try {
    popup = window.open(buildGithubAuthUrl(config), 'markdown_editor_oauth', 'width=520,height=680')
  } catch (e) {
    return Promise.reject(new Error('无法打开 GitHub 登录窗口，请检查浏览器弹窗拦截设置'))
  }
  if (!popup) {
    return Promise.reject(new Error('登录窗口被浏览器拦截，请允许弹出窗口后重试'))
  }
  return new Promise((resolve, reject) => {
    let timer = 0
    let poll = 0
    const cleanup = () => {
      window.removeEventListener('message', onMessage)
      clearTimeout(timer)
      clearInterval(poll)
    }
    const onMessage = event => {
      if (event.origin !== allowedOrigin) return
      const data = event.data
      if (!data || data.type !== AUTH_MESSAGE_TYPE || !data.token) return
      cleanup()
      try {
        popup.close()
      } catch (e) {
        /* 忽略关闭失败 */
      }
      resolve(setAccountSession(data))
    }
    window.addEventListener('message', onMessage)
    timer = setTimeout(() => {
      cleanup()
      reject(new Error('登录超时，请重试'))
    }, 5 * 60 * 1000)
    poll = setInterval(() => {
      if (popup.closed) {
        cleanup()
        reject(new Error('登录窗口已关闭'))
      }
    }, 500)
  })
}

async function requestEmailAuth(config, path, payload) {
  const base = resolveWorkerBase(config)
  if (!/^https?:\/\/[^\s/]+/i.test(base)) throw new Error('请先填写有效的云端 Worker 地址')
  let res
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
  } catch (e) {
    throw new Error('无法连接云端 Worker，请检查地址与网络')
  }
  let data
  try {
    data = await res.json()
  } catch (e) {
    throw new Error(`云端返回 HTTP ${res.status}，且不是有效的 JSON`)
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.message || `云端返回 HTTP ${res.status}`)
  }
  return data
}

export function sendEmailCode(config, email) {
  return requestEmailAuth(config, '/auth/email/send', { email })
}

export function verifyEmailCode(config, email, code) {
  return requestEmailAuth(config, '/auth/email/verify', { email, code }).then(data => {
    if (!data || !data.token) throw new Error('云端未返回登录会话')
    return setAccountSession({ token: data.token, user: data.user || null })
  })
}

export async function requestAuth(config, path, options) {
  const base = resolveWorkerBase(config)
  if (!/^https?:\/\/[^\s/]+/i.test(base)) throw new Error('请先填写有效的云端 Worker 地址')
  const session = getAccountSession()
  if (!session || !session.token) throw new Error('请先登录（GitHub 或邮箱验证码）')
  const opts = options || {}
  const headers = Object.assign({ Authorization: `Bearer ${session.token}` }, opts.headers || {})
  let res
  try {
    res = await fetch(`${base}${path}`, Object.assign({}, opts, { headers }))
  } catch (e) {
    throw new Error('无法连接云端 Worker，请检查地址与网络')
  }
  let data
  try {
    data = await res.json()
  } catch (e) {
    throw new Error(`云端返回 HTTP ${res.status}，且不是有效的 JSON`)
  }
  if (res.status === 401) {
    clearAccountSession()
    throw new Error('登录已过期，请重新登录（GitHub 或邮箱验证码）')
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.message || `云端返回 HTTP ${res.status}`)
  }
  return data
}

export function fetchAccountMe(config) {
  return requestAuth(config, '/auth/me', { method: 'GET' })
}

export function fetchCloudSettings(config) {
  return requestAuth(config, '/settings', { method: 'GET' })
}

export function saveCloudSettings(config, settings) {
  return requestAuth(config, '/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  })
}

export function deleteCloudSettings(config) {
  return requestAuth(config, '/settings', { method: 'DELETE' })
}

// 已登录时把当前本机设置静默同步到 Cloudflare KV，不阻断本地保存
export async function syncLocalSettingsToCloud(config) {
  if (!getAccountSession()) return { synced: false, reason: 'not-logged-in' }
  try {
    await saveCloudSettings(config, collectLocalSettings())
    return { synced: true }
  } catch (e) {
    return { synced: false, error: e }
  }
}

export function logoutAccount(config) {
  const base = resolveWorkerBase(config)
  clearAccountSession()
  if (!base) return Promise.resolve()
  return fetch(`${base}/auth/logout`, { method: 'POST', credentials: 'omit' }).catch(() => {})
}

export function collectLocalSettings() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    source: 'markdown-online-editor',
    webdav: getWebDavConfig(),
    picgo: getPicgoConfig(),
    cfAi: getCfAiConfig(),
    deepl: getDeeplConfig(),
    geminiChat: getGeminiChatConfig(),
    aiRouter: getAiRouterSavedConfig()
  }
}

export function applyLocalSettings(settings) {
  if (!settings || typeof settings !== 'object') return collectLocalSettings()
  if (settings.webdav) saveWebDavConfig(settings.webdav)
  if (settings.picgo) savePicgoConfig(settings.picgo)
  if (settings.cfAi) saveCfAiConfig(settings.cfAi)
  if (settings.deepl) saveDeeplConfig(settings.deepl)
  if (settings.geminiChat) saveGeminiChatConfig(settings.geminiChat)
  if (settings.aiRouter) saveAiRouterConfig(settings.aiRouter)
  return collectLocalSettings()
}
