/**
 * Cloudflare Workers AI 写作助手
 * 支持在设置弹窗直接填写 Account ID 与 API Token（随 Worker 请求转发），
 * 留空时回退使用 Worker 环境变量 CF_ACCOUNT_ID / CF_API_TOKEN。
 *
 * @format
 */

import { resolveWorkerUrl } from './workerUrl'

export const CF_AI_CONFIG_KEY = 'vditorCfAiConfig'

export const DEFAULT_CF_AI_CONFIG = {
  enabled: false,
  workerUrl: '',
  model: '@cf/meta/llama-3.1-8b-instruct-fast',
  accountId: '',
  apiToken: ''
}

export const CF_AI_ACTIONS = [
  {
    key: 'polish',
    label: '润色文字',
    system:
      '你是一位专业中文编辑，请在保持原意与风格的前提下润色以下文本，只输出润色后的正文，不要解释。'
  },
  {
    key: 'rewrite',
    label: '改写表达',
    system: '请改写以下文本，使表达更清晰、自然、简洁，保持原意，只输出改写后的正文，不要解释。'
  },
  {
    key: 'continue',
    label: '续写内容',
    system: '请根据以下文本自然续写一段，保持语气与风格一致，只输出续写内容，不要解释。'
  },
  {
    key: 'summarize',
    label: '提炼摘要',
    system: '请为以下文本生成简明摘要，只输出摘要正文，不要解释。'
  },
  {
    key: 'translate',
    label: '翻译为中文',
    system: '请将以下文本准确翻译为简体中文，只输出译文，不要解释。'
  }
]

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getCfAiConfig() {
  const store = storage()
  const raw = store && store.getItem(CF_AI_CONFIG_KEY)
  if (!raw) return Object.assign({}, DEFAULT_CF_AI_CONFIG)
  try {
    return Object.assign({}, DEFAULT_CF_AI_CONFIG, JSON.parse(raw) || {})
  } catch (e) {
    return Object.assign({}, DEFAULT_CF_AI_CONFIG)
  }
}

export function saveCfAiConfig(config) {
  const normalized = {
    enabled: !!(config && config.enabled),
    workerUrl: String((config && config.workerUrl) || '')
      .trim()
      .replace(/\/+$/, ''),
    model: String((config && config.model) || DEFAULT_CF_AI_CONFIG.model).trim(),
    accountId: String((config && config.accountId) || '').trim(),
    apiToken: String((config && config.apiToken) || '').trim()
  }
  const store = storage()
  if (store) store.setItem(CF_AI_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

export function isCfAiReady(config) {
  return !!(config && config.enabled && /^https?:\/\/[^\s/]+/i.test(resolveWorkerUrl(config)))
}

export function resolveCfAiUrl(config) {
  const base = resolveWorkerUrl(config)
  return /\/ai$/i.test(base) ? base : `${base}/ai`
}

export async function runCfAi(config, action, text) {
  if (!isCfAiReady(config)) throw new Error('AI 写作助手未启用或未填写 Worker 地址')
  const content = String(text || '').trim()
  if (!content) throw new Error('请先输入或选中要处理的文字')
  const preset = CF_AI_ACTIONS.find(item => item.key === action)
  let res
  try {
    res = await fetch(resolveCfAiUrl(config), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model || DEFAULT_CF_AI_CONFIG.model,
        system: preset ? preset.system : '',
        prompt: content,
        accountId: String((config && config.accountId) || '').trim(),
        apiToken: String((config && config.apiToken) || '').trim()
      })
    })
  } catch (e) {
    const detail = (e && e.message) || ''
    throw new Error(
      `无法连接 AI 接口${
        detail ? `（${detail}）` : ''
      }，请确认云端 Worker 地址有效、网络能访问该域名且允许跨域；workers.dev 在部分网络下不可用，建议绑定自定义域名`
    )
  }
  let data
  try {
    data = await res.json()
  } catch (e) {
    throw new Error(`AI 接口返回 HTTP ${res.status}，且不是有效的 JSON`)
  }
  if (!res.ok || data.success === false) {
    throw new Error(data.message || `AI 接口返回 HTTP ${res.status}`)
  }
  const answer = data.text || (data.result && (data.result.response || data.result.text))
  if (!answer) throw new Error('AI 接口未返回文本内容')
  return String(answer).trim()
}

export async function testCfAi(config) {
  return runCfAi(Object.assign({}, config, { enabled: true }), 'polish', '请只回复两个字：正常')
}
