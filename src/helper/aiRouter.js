/**
 * AI Gateway 统一路由客户端
 * 所有 AI 文本、生图、语音请求都经云端 Worker 的 /ai/route、/ai/image、/ai/transcribe 转发，
 * 由 Worker 统一走 Cloudflare AI Gateway，并按任务分流 Gemini 与 Workers AI（失败自动兜底）。
 *
 * 凭证沿用现有配置，不新增重复项：
 *   - Cloudflare Account ID / API Token：来自「AI 写作助手设置」（cfAi）
 *   - AI Gateway 名称 / 认证 Token / Gemini Key / Gemini 模型：来自「Gemini AI 聊天」设置
 *   - 模型映射与总开关：本文件维护的 vditorAiRouterConfig
 *
 * @format
 */

import { resolveWorkerUrl } from './workerUrl'
import { getCfAiConfig } from './cfAi'
import { getGeminiChatConfig } from './geminiChat'

export const AI_ROUTER_CONFIG_KEY = 'vditorAiRouterConfig'

export const DEFAULT_AI_MODELS = {
  // Llama 3.1 8B：短、快、多（自动补全、标题生成、日常对话、短摘要）
  fast: '@cf/meta/llama-3.1-8b-instruct-fast',
  // Llama 3.1 70B：复杂推理，Gemini 失败时的文本兜底
  reasoning: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  // Mistral 7B v0.2：长文档分析（现役形态为 -lora 变体，不挂 LoRA 即基础模型）
  longdoc: '@cf/mistral/mistral-7b-instruct-v0.2-lora',
  // FLUX.2 [klein] 4B：封面、头像、表情包
  image: '@cf/black-forest-labs/flux-2-klein-4b',
  // Whisper large-v3-turbo：语音转文字，失败回退基础版 Whisper
  asr: '@cf/openai/whisper-large-v3-turbo',
  asrFallback: '@cf/openai/whisper'
}

export const AI_TRANSLATE_TARGETS = {
  zh: { label: '翻译为中文', name: '简体中文（不要输出繁体字）' },
  en: { label: '翻译为英文', name: '英文（English）' },
  ja: { label: '翻译为日文', name: '日文（日本語）' },
  ko: { label: '翻译为韩文', name: '韩文（한국어）' }
}

function translatePrompt(target, code) {
  const simple = code === 'zh' ? '，必须使用简体中文，不要输出繁体字' : ''
  return `你是一位多语种专业译者。请将以下文本精翻为${target.name}${simple}，忠实原意、术语准确、行文自然；保留原有 Markdown 结构。只输出译文，不要解释。`
}

// 任务元数据：label 用于菜单与面板，system 为提示词，provider/model 仅用于界面提示（真实路由在 Worker 中执行）
export const AI_TASK_META = {
  polish: {
    task: 'polish',
    label: '润色文字',
    providerText: 'Workers AI · Llama 3.1 8B',
    system:
      '你是一位专业中文编辑，请在保持原意与风格的前提下润色以下文本，只输出润色后的正文，不要解释。'
  },
  rewrite: {
    task: 'rewrite',
    label: '整段重构',
    providerText: 'Gemini · 兜底 Llama 3.1 70B',
    system:
      '请在不改变事实与信息的前提下整段重构以下文本，优化段落顺序、句式与衔接，使逻辑更清晰、行文更顺畅；保留原有 Markdown 格式。只输出重构后的正文，不要解释。'
  },
  continue: {
    task: 'continue',
    label: '续写内容',
    providerText: 'Workers AI · Llama 3.1 8B',
    system: '请根据以下文本自然续写一段，保持语气与风格一致，只输出续写内容，不要解释。'
  },
  autocomplete: {
    task: 'autocomplete',
    label: '自动补全',
    providerText: 'Workers AI · Llama 3.1 8B',
    system:
      '请接着以下文本自然补全接下来的 1 至 2 句话，保持原有语气、术语与 Markdown 格式。只输出补全的内容，不要重复已有文字，不要解释。'
  },
  summarize: {
    task: 'summarize',
    label: '提炼摘要',
    providerText: '短文本 8B / 长文本 Gemini',
    system: '请为以下文本生成简明摘要，只输出摘要正文，不要解释。'
  },
  fullSummary: {
    task: 'fullSummary',
    label: '全文摘要',
    providerText: 'Gemini · 兜底 Llama 3.1 70B',
    system:
      '请对以下全文做结构化摘要：先用一句话概括核心观点，再分 3 至 6 条列出关键要点。只输出摘要正文，不要解释。',
    maxTokens: 2048
  },
  title: {
    task: 'title',
    label: '生成标题',
    providerText: 'Workers AI · Llama 3.1 8B',
    system:
      '请根据以下内容生成一个简洁准确的标题，不超过 20 个字，不要引号、不要标点结尾。只输出标题本身，不要解释。',
    maxTokens: 64
  },
  minutes: {
    task: 'minutes',
    label: '会议纪要',
    providerText: 'Gemini · 兜底 Llama 3.1 70B',
    system:
      '你是一位会议纪要整理助手。请把以下语音转写稿整理成规范纪要，包含会议主题、核心议题、议定事项、待办与负责人（如转写稿未提及则注明“待补充”），不要编造未出现的信息。只输出纪要正文。',
    maxTokens: 2048
  },
  reasoning: {
    task: 'reasoning',
    label: '复杂推理',
    providerText: 'Workers AI · Llama 3.1 70B',
    system: '请仔细分析以下内容，给出条理清晰的推理与结论，只输出正文，不要解释你的推理规则。'
  },
  longdoc: {
    task: 'longdoc',
    label: '长文档分析',
    providerText: 'Workers AI · Mistral 7B v0.2',
    system: '请通读以下长文档，提炼结构、要点与潜在问题，分条输出，只输出分析正文。'
  },
  chat: {
    task: 'chat',
    label: '日常对话',
    providerText: 'Workers AI · Llama 3.1 8B',
    system: '你是一位专业写作助手，回答清晰准确，尽量使用 Markdown 格式。'
  }
}

/** 把菜单动作（如 translate:zh）解析为任务元数据 */
export function getAiTaskMeta(action) {
  const raw = String(action || 'polish').trim()
  if (raw.indexOf('translate') === 0) {
    const code = raw.indexOf(':') >= 0 ? raw.split(':')[1] : 'zh'
    const target = AI_TRANSLATE_TARGETS[code] || AI_TRANSLATE_TARGETS.zh
    return {
      task: 'translate',
      action: `translate:${code}`,
      label: target.label,
      targetLang: code,
      providerText: 'Gemini · 兜底 Llama 3.1 8B',
      system: translatePrompt(target, code)
    }
  }
  const preset = AI_TASK_META[raw] || AI_TASK_META.polish
  return Object.assign({ action: raw }, preset)
}

// 设置弹窗展示的路由总览（真实分流逻辑在 Worker 的 AI_TASK_ROUTES 中执行）
export const AI_ROUTE_OVERVIEW = [
  { scene: '自动补全、标题生成、润色、续写', route: 'Workers AI · Llama 3.1 8B' },
  { scene: '整段重构、长文本摘要、会议纪要、多语种精翻', route: 'Gemini · 失败时 Workers AI 兜底' },
  { scene: '复杂推理文本', route: 'Workers AI · Llama 3.1 70B' },
  { scene: '长文档分析', route: 'Workers AI · Mistral 7B v0.2' },
  { scene: '提炼摘要', route: '短文本用 8B，超过约 1200 字交给 Gemini' },
  { scene: '生图（封面、头像、表情包）', route: 'Workers AI · FLUX.2 klein 4B' },
  { scene: '语音转文字、会议纪要', route: 'Workers AI · Whisper large-v3-turbo' }
]

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function getAiRouterSavedConfig() {
  const store = storage()
  const raw = store && store.getItem(AI_ROUTER_CONFIG_KEY)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (e) {
    return {}
  }
}

/** 合并现有配置后的实际运行参数（凭证来自 cfAi 与 geminiChat，单一数据源） */
export function getAiRouterConfig() {
  const cf = getCfAiConfig()
  const gem = getGeminiChatConfig()
  const saved = getAiRouterSavedConfig()
  const models = Object.assign({}, DEFAULT_AI_MODELS)
  if (saved.models && typeof saved.models === 'object') {
    Object.keys(models).forEach(key => {
      const value = String(saved.models[key] || '').trim()
      if (value) models[key] = value
    })
  }
  const hasSavedSwitch = typeof saved.enabled === 'boolean'
  return {
    enabled: hasSavedSwitch ? saved.enabled : !!(cf.enabled || gem.enabled),
    workerUrl: cf.workerUrl || gem.workerUrl || '',
    accountId: cf.accountId || gem.accountId || '',
    cfApiToken: cf.apiToken || '',
    gatewayId: gem.gatewayId || '',
    gatewayToken: gem.gatewayToken || '',
    geminiApiKey: gem.apiKey || '',
    geminiModel: gem.model || 'gemini-3.5-flash-lite',
    models
  }
}

export function saveAiRouterConfig(config) {
  const saved = getAiRouterSavedConfig()
  const models = Object.assign({}, DEFAULT_AI_MODELS, saved.models || {})
  if (config && config.models && typeof config.models === 'object') {
    Object.keys(DEFAULT_AI_MODELS).forEach(key => {
      const value = String(config.models[key] || '').trim()
      models[key] = value || DEFAULT_AI_MODELS[key]
    })
  }
  const normalized = {
    enabled: config && typeof config.enabled === 'boolean' ? config.enabled : saved.enabled !== false,
    models
  }
  const store = storage()
  if (store) store.setItem(AI_ROUTER_CONFIG_KEY, JSON.stringify(normalized))
  return normalized
}

export function isAiRouterReady(config) {
  const c = config || getAiRouterConfig()
  return !!(c.enabled && resolveWorkerUrl(c) && c.accountId && c.cfApiToken)
}

export function isGeminiGatewayAvailable(config) {
  const c = config || getAiRouterConfig()
  return !!(c.geminiApiKey && c.accountId && c.gatewayId)
}

function buildRequestConfig(c) {
  return {
    accountId: c.accountId,
    gatewayId: c.gatewayId,
    gatewayToken: c.gatewayToken,
    cfApiToken: c.cfApiToken,
    geminiApiKey: isGeminiGatewayAvailable(c) ? c.geminiApiKey : '',
    geminiModel: c.geminiModel,
    models: c.models
  }
}

async function postAi(path, payload) {
  const c = getAiRouterConfig()
  const base = resolveWorkerUrl(c)
  if (!base) throw new Error('请先在「账号与云端设置」填写云端 Worker 地址')
  const body = Object.assign({}, buildRequestConfig(c), payload || {})
  let res
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  } catch (e) {
    const detail = (e && e.message) || ''
    throw new Error(
      `无法连接云端 Worker${detail ? `（${detail}）` : ''}，请检查地址与网络是否可访问该域名`
    )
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
      message += `：云端 Worker 尚未部署 ${path} 端点，请把 cloudflare-worker/picgo-upload.js 最新版重新部署到 Worker`
    }
    throw new Error(message)
  }
  return data
}

/**
 * 统一文本任务入口
 * @param {string} action 菜单动作，如 polish / rewrite / summarize / title / translate:zh
 * @param {{ text: string, comment?: string, temperature?: number, maxTokens?: number, prefer?: string }} options
 */
export async function runAiTask(action, options) {
  const opts = options || {}
  const meta = getAiTaskMeta(action)
  const text = String(opts.text || '').trim()
  if (!text) throw new Error('请先输入或选中要处理的文字')
  const userContent = opts.comment ? `${text}\n\n补充要求：${opts.comment}` : text
  const messages = []
  if (meta.system) messages.push({ role: 'system', content: meta.system })
  messages.push({ role: 'user', content: userContent })
  const data = await postAi(
    '/ai/route',
    {
      task: meta.task,
      messages,
      temperature: opts.temperature,
      max_tokens: opts.maxTokens || meta.maxTokens || 2048,
      prefer: opts.prefer || ''
    }
  )
  const text2 = String(data.text || '').trim()
  if (!text2) throw new Error('AI 服务未返回文本内容')
  return {
    text: text2,
    provider: data.provider || '',
    model: data.model || '',
    fallback: !!data.fallback,
    attempts: Array.isArray(data.attempts) ? data.attempts : [],
    task: meta.task,
    label: meta.label
  }
}

/** Workers AI 生图：FLUX.2 [klein] 4B，返回 data URL */
export async function generateAiImage(options) {
  const opts = options || {}
  const prompt = String(opts.prompt || '').trim()
  if (!prompt) throw new Error('请先填写画面描述')
  const data = await postAi('/ai/image', {
    prompt,
    width: Number(opts.width) || 1024,
    height: Number(opts.height) || 1024,
    seed: opts.seed,
    model: opts.model || ''
  })
  if (!data.image) throw new Error('生图服务未返回图片数据')
  return { image: String(data.image), model: data.model || '', provider: data.provider || 'workers-ai' }
}

/** Workers AI 语音转文字：Whisper large-v3-turbo，audio 支持 data URL 或纯 base64 */
export async function transcribeAiAudio(options) {
  const opts = options || {}
  const audio = String(opts.audio || '').trim()
  if (!audio) throw new Error('请先录音或选择音频文件')
  const data = await postAi('/ai/transcribe', {
    audio,
    language: opts.language || 'auto',
    task: opts.task || 'transcribe',
    initialPrompt: opts.initialPrompt || '',
    model: opts.model || ''
  })
  const text = String(data.text || '').trim()
  if (!text) throw new Error('语音转写未返回文本内容')
  return {
    text,
    segments: data.segments || null,
    vtt: data.vtt || '',
    model: data.model || '',
    provider: data.provider || 'workers-ai'
  }
}

export async function testAiRouter() {
  const result = await runAiTask('chat', { text: '请只回复两个字：正常', maxTokens: 64 })
  return result
}

/** 把 File / Blob 读成 base64 data URL */
export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取音频文件失败'))
    reader.readAsDataURL(blob)
  })
}

/**
 * 语音指令解析：把「摘要」「翻译成日文」「生成标题」等口述指令映射为编辑器动作
 * 翻译支持中文、英文、日文、韩文；其他语种返回 unsupported
 * 未命中指令时按普通听写返回 { type: 'insert', content }
 */
export function parseVoiceCommand(rawText) {
  const text = String(rawText || '').trim()
  if (!text) return { type: 'empty', content: '' }
  const cleaned = text.replace(/[，。,.!！?？\s]+$/g, '')
  const langMap = {
    中文: 'zh',
    简体中文: 'zh',
    英文: 'en',
    英语: 'en',
    日文: 'ja',
    日语: 'ja',
    韩文: 'ko',
    韩语: 'ko'
  }
  // 语种可省略，未指定时默认译为简体中文；单字「译」需带「成/为/到」才视为翻译指令，减少误触发
  const translateMatch = /^(?:请)?(?:帮我)?(?:翻译|精翻|译(?:成|为|到))(?:成|为|到)?(英文|英语|日文|日语|韩文|韩语|中文|简体中文|法语|德语)?/.exec(
    cleaned
  )
  if (translateMatch) {
    const lang = translateMatch[1] || '中文'
    const target = langMap[lang]
    if (!target) return { type: 'unsupported', target: lang, content: text }
    return { type: 'translate', targetLang: target, content: text }
  }
  if (/^(?:请)?(?:帮我)?(?:做|生成|写)?(?:一个)?全文(?:摘要|总结|概括)/.test(cleaned)) {
    return { type: 'fullSummary', content: text }
  }
  if (/^(?:请)?(?:帮我)?(?:对|把)?(?:选中|这段|本段)(?:内容)?(?:做|生成)?(?:摘要|总结)/.test(cleaned)) {
    return { type: 'summarize', content: text }
  }
  if (/^(?:请)?(?:帮我)?(?:生成|起|写)(?:一个)?标题/.test(cleaned)) {
    return { type: 'title', content: text }
  }
  if (/^(?:请)?(?:帮我)?整段重构/.test(cleaned)) {
    return { type: 'rewrite', content: text }
  }
  if (/^(?:请)?(?:帮我)?润色/.test(cleaned)) {
    return { type: 'polish', content: text }
  }
  if (/^(?:请)?(?:帮我)?(?:整理|生成)(?:会议)?纪要/.test(cleaned)) {
    return { type: 'minutes', content: text }
  }
  return { type: 'insert', content: text }
}
