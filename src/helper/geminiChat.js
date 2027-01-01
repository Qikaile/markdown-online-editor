/**
 * Gemini AI 聊天客户端（Cloudflare AI Gateway）
 * 统一通过项目 Cloudflare Worker 的 /ai/route 端点转发，chat 任务默认 Gemini 优先，
 * 不可用时由 Workers AI 自动兜底；Worker 复用「账号与云端设置」顶部的云端 Worker 地址。
 *
 * @format
 */

import { resolveWorkerUrl } from './workerUrl'
import { getCfAiConfig } from './cfAi'

export const GEMINI_CHAT_CONFIG_KEY = 'vditorGeminiChatConfig'
export const GEMINI_CHAT_HISTORY_KEY = 'vditorGeminiChatHistory'
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

export const DEFAULT_GEMINI_CHAT_CONFIG = {
  enabled: true,
  mode: 'worker',
  workerUrl: '',
  accountId: '',
  gatewayId: '',
  apiKey: '',
  gatewayToken: '',
  model: DEFAULT_GEMINI_MODEL,
  systemPrompt: '你是一位专业的写作助手，回答清晰准确，尽量使用 Markdown 格式。'
}

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getGeminiChatConfig() {
  const store = storage()
  const raw = store && store.getItem(GEMINI_CHAT_CONFIG_KEY)
  if (!raw) return { ...DEFAULT_GEMINI_CHAT_CONFIG }
  try {
    return { ...DEFAULT_GEMINI_CHAT_CONFIG, ...(JSON.parse(raw) || {}) }
  } catch (e) {
    return { ...DEFAULT_GEMINI_CHAT_CONFIG }
  }
}

export function saveGeminiChatConfig(config) {
  const normalized = {
    enabled: config && config.enabled !== false,
    mode: 'worker',
    workerUrl: String((config && config.workerUrl) || '')
      .trim()
      .replace(/\/+$/, ''),
    accountId: String((config && config.accountId) || '').trim(),
    gatewayId: String((config && config.gatewayId) || '').trim(),
    apiKey: String((config && config.apiKey) || '').trim(),
    gatewayToken: String((config && config.gatewayToken) || '').trim(),
    model: String((config && config.model) || DEFAULT_GEMINI_MODEL).trim(),
    systemPrompt: String((config && config.systemPrompt) || '').trim()
  }
  const store = storage()
  if (store) store.setItem(GEMINI_CHAT_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

export function getGeminiHistory() {
  const store = storage()
  const raw = store && store.getItem(GEMINI_CHAT_HISTORY_KEY)
  if (!raw) return []
  try {
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

export function saveGeminiHistory(messages) {
  const store = storage()
  if (!store) return
  const trimmed = Array.isArray(messages) ? messages.slice(-60) : []
  store.setItem(GEMINI_CHAT_HISTORY_KEY, JSON.stringify(trimmed))
}

export function isGeminiChatReady(config) {
  const c = config || getGeminiChatConfig()
  return !!(resolveWorkerUrl(c) && c.accountId && c.gatewayId && c.apiKey)
}

export function validateGeminiConfig(config) {
  const c = config || getGeminiChatConfig()
  if (!resolveWorkerUrl(c)) return '请先在「账号与云端设置」填写云端 Worker 地址'
  if (!c.accountId) return '请填写 Cloudflare Account ID'
  if (!c.gatewayId) return '请填写 AI Gateway 名称'
  if (!c.apiKey) return '请填写 Google AI Studio API Key'
  if (!c.model) return '请填写 Gemini 模型名称'
  return ''
}

/** 将前端对话消息转换为统一入口所需的多轮消息（system 提示放最前） */
function buildChatMessages(messages, systemPrompt) {
  const list = []
  const sys = String(systemPrompt || '').trim()
  if (sys) list.push({ role: 'system', content: sys })
  ;(messages || []).forEach(item => {
    if (!item) return
    const text = String(item.text !== undefined ? item.text : item.content || '').trim()
    if (!text) return
    list.push({ role: item.role === 'assistant' ? 'assistant' : 'user', content: text })
  })
  return list
}

/** 发送一轮对话，返回 { text, provider, model, fallback } */
export async function sendGeminiChat(config, messages) {
  const c = config || getGeminiChatConfig()
  const invalid = validateGeminiConfig(c)
  if (invalid) throw new Error(invalid)
  const list = buildChatMessages(messages, c.systemPrompt)
  if (!list.length) throw new Error('请先输入消息')

  const cf = getCfAiConfig()
  const url = `${resolveWorkerUrl(c)}/ai/route`
  const body = {
    task: 'chat',
    prefer: 'gemini',
    messages: list,
    max_tokens: 2048,
    accountId: String(c.accountId || '').trim(),
    gatewayId: String(c.gatewayId || '').trim(),
    gatewayToken: String(c.gatewayToken || '').trim(),
    geminiApiKey: String(c.apiKey || '').trim(),
    geminiModel: String(c.model || DEFAULT_GEMINI_MODEL).trim(),
    cfApiToken: String((cf && cf.apiToken) || '').trim()
  }

  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  } catch (e) {
    throw new Error(`无法连接云端 Worker，请检查地址与网络（${(e && e.message) || e}）`)
  }

  let data
  try {
    data = await res.json()
  } catch (e) {
    throw new Error(`AI 接口返回 HTTP ${res.status}，且不是有效的 JSON`)
  }
  if (!res.ok || data.success === false) {
    let message = data.message || `AI 接口返回 HTTP ${res.status}`
    if (/不支持的请求路径或方法/.test(message)) {
      message +=
        '：云端 Worker 尚未部署 /ai/route 端点，请把 cloudflare-worker/picgo-upload.js 最新版重新部署到 Worker'
    }
    throw new Error(message)
  }
  const answer = String(data.text || '').trim()
  if (!answer) throw new Error('AI 服务未返回文本内容')
  return {
    text: answer,
    provider: data.provider || 'gemini',
    model: data.model || '',
    fallback: !!data.fallback
  }
}

export async function testGeminiChat(config) {
  const c = config || getGeminiChatConfig()
  return sendGeminiChat(c, [{ role: 'user', text: '请只回复两个字：正常' }])
}
