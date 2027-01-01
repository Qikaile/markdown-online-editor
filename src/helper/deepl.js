/**
 * DeepL 翻译模块
 * DeepL 官方接口不返回允许浏览器跨域的响应头，统一经云端 Worker 的
 * /deepl/translate 转发，API Key 仅保存在浏览器本地并随请求透传。
 *
 * @format
 */

import { resolveWorkerUrl } from './workerUrl'

export const DEEPL_CONFIG_KEY = 'vditorDeeplConfig'

export const DEFAULT_DEEPL_CONFIG = {
  // 默认启用 DeepL 作为翻译首选引擎；未填 API Key 时由 Worker 环境变量 DEEPL_API_KEY 兜底，再不可用则回退 AI 精翻
  enabled: true,
  apiKey: '',
  plan: 'free',
  workerUrl: '',
  sourceLang: 'auto',
  targetLang: 'ZH'
}

export const DEEPL_LANGS = [
  { code: 'ZH', label: '简体中文' },
  { code: 'EN-US', label: '英语（美式）' },
  { code: 'EN-GB', label: '英语（英式）' },
  { code: 'JA', label: '日语' },
  { code: 'KO', label: '韩语' },
  { code: 'FR', label: '法语' },
  { code: 'DE', label: '德语' },
  { code: 'ES', label: '西班牙语' },
  { code: 'RU', label: '俄语' }
]

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getDeeplConfig() {
  const store = storage()
  const raw = store && store.getItem(DEEPL_CONFIG_KEY)
  if (!raw) return Object.assign({}, DEFAULT_DEEPL_CONFIG)
  try {
    return Object.assign({}, DEFAULT_DEEPL_CONFIG, JSON.parse(raw) || {})
  } catch (e) {
    return Object.assign({}, DEFAULT_DEEPL_CONFIG)
  }
}

export function saveDeeplConfig(config) {
  const normalized = {
    enabled: !!(config && config.enabled),
    apiKey: String((config && config.apiKey) || '').trim(),
    plan: config && config.plan === 'pro' ? 'pro' : 'free',
    workerUrl: String((config && config.workerUrl) || '')
      .trim()
      .replace(/\/+$/, ''),
    sourceLang: String((config && config.sourceLang) || 'auto'),
    targetLang: String((config && config.targetLang) || 'ZH')
  }
  const store = storage()
  if (store) store.setItem(DEEPL_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

export function isDeeplReady(config) {
  const c = config || getDeeplConfig()
  return !!(c && c.enabled !== false && /^https?:\/\/[^\s/]+/i.test(resolveWorkerUrl(c)))
}

function resolveProxyUrl(config) {
  const base = resolveWorkerUrl(config)
  return /\/deepl\/translate$/i.test(base) ? base : `${base}/deepl/translate`
}

export async function translateWithDeepl(config, text, targetLang) {
  if (!isDeeplReady(config)) throw new Error('DeepL 翻译未启用，或缺少云端 Worker 地址')
  const content = String(text || '').trim()
  if (!content) throw new Error('没有需要翻译的内容')
  const apiKey = String(config.apiKey || '').trim()
  const headers = { 'Content-Type': 'application/json' }
  // 填写了 Key 就透传；留空则不带 Authorization，由 Worker 用环境变量 DEEPL_API_KEY 兜底
  if (apiKey) headers.Authorization = `DeepL-Auth-Key ${apiKey}`
  let res
  try {
    res = await fetch(resolveProxyUrl(config), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text: content,
        source_lang: config.sourceLang || 'auto',
        target_lang: targetLang || config.targetLang || 'ZH',
        plan: config.plan || 'free'
      })
    })
  } catch (e) {
    const detail = (e && e.message) || ''
    throw new Error(
      `无法连接翻译代理${
        detail ? `（${detail}）` : ''
      }，请确认云端 Worker 地址有效、网络能访问该域名且允许跨域；workers.dev 在部分网络下不可用，建议绑定自定义域名`
    )
  }
  let data
  try {
    data = await res.json()
  } catch (e) {
    throw new Error(`翻译接口返回 HTTP ${res.status}，且不是有效的 JSON`)
  }
  if (!res.ok) {
    throw new Error(data.message || `DeepL 返回 HTTP ${res.status}`)
  }
  if (Array.isArray(data.translations) && data.translations.length) {
    return data.translations.map(item => String(item.text || '').trim()).join('\n\n')
  }
  throw new Error('DeepL 未返回翻译结果')
}

export async function testDeepl(config) {
  return translateWithDeepl(Object.assign({}, config, { enabled: true }), 'Hello', 'ZH')
}
