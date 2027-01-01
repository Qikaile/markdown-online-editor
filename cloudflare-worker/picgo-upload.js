/**
 * Nibora 云笺统一服务（Cloudflare Worker，单文件部署）
 *
 * 同时承载静态站点（可选绑定 ASSETS）、WebDAV 同源代理与全部云端接口，
 * 可将站点 Worker 与接口 Worker 合并为一个，多个自定义域名共用同一脚本。
 *
 * 提供多个端点：
 *   GET|PROPFIND|PUT ... /webdav-proxy/*  WebDAV 同源代理（绕过坚果云等服务的跨域限制）
 *   POST /upload            PicGo JSON 协议图床上传（GitHub 私有仓库）
 *   POST /tinypng/shrink    TinyPNG 压缩代理（透传浏览器保存的 API Key）
 *   GET  /tinypng/output    获取 TinyPNG 压缩结果
 *   POST /ai                Cloudflare Workers AI 中转（密钥保存在 Worker 环境变量）
 *   POST /gemini            Gemini + Cloudflare AI Gateway 中转（解决浏览器跨域）
 *   POST /ai/route          AI Gateway 统一入口：按任务分流 Gemini / Workers AI，失败自动兜底
 *   POST /ai/image          Workers AI 生图（FLUX.2 klein 4B：封面、头像、表情包）
 *   POST /ai/transcribe     Workers AI 语音转文字（Whisper large-v3-turbo，失败回退 Whisper）
 *   POST /deepl/translate   DeepL 翻译代理（透传浏览器保存的 API Key，未带 Key 时用 DEEPL_API_KEY）
 *   POST /auth/email/send   发送邮箱登录验证码
 *   POST /auth/email/verify 校验验证码并签发会话
 *   GET  /docs/list         已登录用户的知识库文档清单（存于 SETTINGS_KV）
 *   POST /docs/save         将当前文章同步上传到 AI Search 内置存储并建索引
 *   POST /docs/delete       删除知识库副本与清单，不影响坚果云原文
 *   POST /docs/search       个人知识库混合检索（语义 + 关键词）
 *   POST /docs/ask          基于检索片段的文档问答
 *
 * 合并部署时需把原接口 Worker 的 Secrets 与 KV/Email 绑定迁移到本 Worker，
 * 并绑定静态资源 ASSETS；可选变量 WEBDAV_ALLOW_HOSTS 限制 WebDAV 转发域名。
 *
 * 参考 GitHub 项目 bbylw/githubimg、CelPlume/Picumet、
 * Jazee6/cloudflare-ai-web 与 DeepL/deepl-python。
 *
 * 需在 Worker 中配置环境变量（Secrets）：
 *   GITHUB_TOKEN   Personal Access Token（需 repo 权限）
 *   GITHUB_REPO    owner/repo，例如 myname/images
 *   GITHUB_BRANCH  分支名，默认 main
 *   GITHUB_PATH    存储目录，默认 images/
 *   PUBLIC_BASE_URL 可选，图片访问前缀；留空则使用 Worker 自身的 /raw/ 路径
 *   CF_ACCOUNT_ID       Cloudflare Account ID（AI 功能）
 *   CF_API_TOKEN        Cloudflare API Token（需 Workers AI: Read 权限）
 *   CF_AIG_ACCOUNT_ID   可选，AI Gateway 的 Account ID（留空时由前端传入）
 *   CF_AIG_GATEWAY_ID   可选，AI Gateway 的 Gateway 名称（留空时由前端传入）
 *   GEMINI_API_KEY      可选，Google AI Studio API Key（留空时由前端传入）
 *   CF_AIG_TOKEN        可选，AI Gateway 认证 Token（网关开启认证时使用）
 *   GEMINI_MODEL        可选，Gemini 默认模型，默认 gemini-3.5-flash-lite
 *   DEEPL_API_KEY       可选，DeepL API Key；前端未填写时用于兜底，未登录也能直接使用 DeepL 翻译
 *   COOKIE_SECRET       会话签名与配置加密密钥，邮箱/GitHub 登录均需要
 *   SETTINGS_KV         加密配置与验证码的 KV 命名空间
 *   EMAIL                可选，Cloudflare Email Sending 绑定（send_email），优先使用
 *   EMAIL_FROM           可选，发件人地址，如 no-reply@yourdomain.com
 *   RESEND_API_KEY       可选，Resend 发信密钥（与 EMAIL_FROM 搭配）
 *   MAILCHANNELS_FROM    可选，使用 MailChannels 发信时的发件人地址
 *   EMAIL_ALLOWLIST      可选，允许登录的邮箱或域名白名单，逗号分隔，如 a@x.com,@x.com
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400'
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS_HEADERS)
  })
}

/**
 * 从入口 HTML 提取首屏关键资源，生成 Link 响应头。
 * Zone 开启 Early Hints 后，Cloudflare 会在 103 阶段提前下发这些 preload 提示。
 */
function buildHtmlPreloadLink(html) {
  if (!html || typeof html !== 'string') return ''
  const hints = []
  const seen = new Set()
  const attr = (tag, name) => {
    const m = tag.match(
      new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]+)"|\'([^\']+)\'|([^\\s>]+))', 'i')
    )
    return m ? m[1] || m[2] || m[3] : ''
  }
  const add = (href, as) => {
    if (!href || seen.has(href) || !/^\/(css|js|vendor)\//.test(href)) return
    const type = as === 'style' || /\.css(?:\?|$)/.test(href) ? 'style' : 'script'
    seen.add(href)
    hints.push(`<${href}>; rel=preload; as=${type}`)
  }
  const linkRe = /<link\b[^>]*>/gi
  let match
  while ((match = linkRe.exec(html))) {
    if (!/\brel\s*=\s*['"]?preload['"]?/i.test(match[0])) continue
    add(attr(match[0], 'href'), attr(match[0], 'as'))
  }
  const scriptRe = /<script\b[^>]*>/gi
  while ((match = scriptRe.exec(html))) {
    add(attr(match[0], 'src'), 'script')
  }
  return hints.join(', ')
}

/* ---------- WebDAV 同源代理 ---------- */

const WEBDAV_CORS_HEADERS = {
  'Access-Control-Allow-Methods':
    'GET, POST, PUT, DELETE, OPTIONS, PROPFIND, MKCOL, MOVE, COPY, HEAD',
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Depth, X-WebDAV-Target, Overwrite, If, Lock-Token',
  'Access-Control-Expose-Headers': 'ETag, Content-Length, Content-Type',
  Vary: 'Origin'
}

function webdavJson(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': origin },
      WEBDAV_CORS_HEADERS
    )
  })
}

function parseWebDavTarget(raw, allowHosts) {
  const value = String(raw || '').trim()
  if (!/^https?:\/\//i.test(value)) return null
  let parsed
  try {
    parsed = new URL(value)
  } catch (e) {
    return null
  }
  if (parsed.username || parsed.password) return null
  if (allowHosts.length && !allowHosts.includes(parsed.hostname.toLowerCase())) return null
  return parsed.origin
}

async function handleWebDavProxy(request, env) {
  const origin = request.headers.get('Origin') || '*'
  const allowHosts = String((env && env.WEBDAV_ALLOW_HOSTS) || '')
    .split(',')
    .map(host => host.trim().toLowerCase())
    .filter(Boolean)

  if (request.method === 'OPTIONS' && request.headers.get('Access-Control-Request-Method')) {
    return new Response(null, {
      status: 204,
      headers: Object.assign({ 'Access-Control-Allow-Origin': origin }, WEBDAV_CORS_HEADERS)
    })
  }

  const incoming = new URL(request.url)
  const rest = incoming.pathname.slice('/webdav-proxy'.length) || '/'
  const search = incoming.search || ''

  if (rest === '/health') {
    return webdavJson({ ok: true, service: 'webdav-proxy' }, 200, origin)
  }

  const target = parseWebDavTarget(request.headers.get('X-WebDAV-Target'), allowHosts)
  if (!target) {
    return webdavJson({ error: '缺少或无效的 X-WebDAV-Target 请求头' }, 400, origin)
  }

  // 坚果云的 /dav 是 WebDAV 前缀，只允许在「我的坚果云」内部创建文件夹
  if (request.method === 'MKCOL' && target === 'https://dav.jianguoyun.com') {
    let decoded = rest
    try {
      decoded = decodeURIComponent(rest)
    } catch (e) {
      /* 解码失败时按原文判断 */
    }
    if (!/^\/dav\/我的坚果云(\/|$)/.test(decoded)) {
      return webdavJson(
        { error: '坚果云只允许在「我的坚果云」目录内创建文件夹，请检查远程文件夹配置' },
        405,
        origin
      )
    }
  }

  const targetUrl = new URL(target + rest + search)
  const headers = new Headers()
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase()
    if (
      lower.startsWith('cf-') ||
      ['host', 'origin', 'connection', 'x-webdav-target', 'accept-encoding'].includes(lower)
    ) {
      return
    }
    headers.set(key, value)
  })

  const hasBody = !['GET', 'HEAD'].includes(request.method) && request.body !== null
  let upstream
  try {
    upstream = await fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual'
    })
  } catch (err) {
    return webdavJson(
      { error: 'WebDAV 代理连接失败：' + (err && err.message ? err.message : String(err)) },
      502,
      origin
    )
  }

  // 不能透传 WWW-Authenticate，否则浏览器会弹出原生 Basic Auth 登录框
  if (upstream.status === 401) {
    return webdavJson({ error: 'WebDAV 认证失败，请检查用户名和应用密码' }, 401, origin)
  }

  const resHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase()
    if (
      ['transfer-encoding', 'connection', 'content-encoding', 'content-length', 'www-authenticate'].includes(
        lower
      )
    ) {
      return
    }
    resHeaders.set(key, value)
  })
  resHeaders.set('Access-Control-Allow-Origin', origin)
  Object.keys(WEBDAV_CORS_HEADERS).forEach(key => resHeaders.set(key, WEBDAV_CORS_HEADERS[key]))

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: resHeaders
  })
}

function decodeImage(item) {
  const raw = String(item || '').trim()
  const match = /^data:([^;]+);base64,(.+)$/s.exec(raw)
  const mime = match ? match[1] : 'image/png'
  const base64 = match ? match[2] : raw
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return { mime, bytes }
}

const MIME_MAP = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg'
}

function extFromMime(mime) {
  return MIME_MAP[mime] || 'png'
}

function mimeFromName(name) {
  const ext = String(name || '').split('.').pop().toLowerCase()
  const found = Object.keys(MIME_MAP).find(key => MIME_MAP[key] === ext)
  return found || 'application/octet-stream'
}

function randomName(ext) {
  const now = new Date()
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0')
  ].join('')
  const rand = Math.random().toString(36).slice(2, 8)
  return `${stamp}-${rand}.${ext}`
}

function b64encode(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

async function githubRequest(url, env, options) {
  const opts = Object.assign({}, options || {})
  const token = opts.githubToken || env.GITHUB_TOKEN
  delete opts.githubToken
  const headers = Object.assign(
    {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'markdown-online-editor-picgo-worker'
    },
    opts.headers || {}
  )
  return fetch(url, Object.assign({}, opts, { headers }))
}

/* ---------- GitHub OAuth 登录 + Cloudflare KV 加密配置同步 ---------- */

function b64urlEncode(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlDecode(str) {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function hmacSign(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return b64urlEncode(new Uint8Array(sig))
}

async function signToken(secret, payload) {
  const body = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)))
  const sig = await hmacSign(secret, body)
  return `${body}.${sig}`
}

async function verifyToken(secret, token) {
  const parts = String(token || '').split('.')
  if (parts.length !== 2) return null
  const expected = await hmacSign(secret, parts[0])
  if (expected.length !== parts[1].length) return null
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts[1].charCodeAt(i)
  if (diff !== 0) return null
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])))
    if (!payload || Number(payload.exp) < Date.now()) return null
    return payload
  } catch (e) {
    return null
  }
}

async function deriveSettingsKey(env) {
  const secret = env.SETTINGS_ENCRYPTION_KEY || env.COOKIE_SECRET || ''
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

async function encryptSettings(env, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveSettingsKey(env)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  )
  return `${b64urlEncode(iv)}.${b64urlEncode(new Uint8Array(cipher))}`
}

async function decryptSettings(env, packed) {
  const parts = String(packed || '').split('.')
  if (parts.length !== 2) throw new Error('云端配置格式不正确')
  const key = await deriveSettingsKey(env)
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64urlDecode(parts[0]) },
    key,
    b64urlDecode(parts[1])
  )
  return JSON.parse(new TextDecoder().decode(plain))
}

function corsHeaders(request, env, withCredentials) {
  const origin = String(request.headers.get('Origin') || '')
  const allowed = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(item => item.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  const normalized = origin.replace(/\/+$/, '')
  const ok = !allowed.length || allowed.includes(normalized)
  const headers = {
    'Access-Control-Allow-Origin': ok && origin ? normalized : 'null',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': withCredentials ? 'Content-Type, Authorization' : 'Content-Type',
    'Access-Control-Max-Age': '86400'
  }
  if (withCredentials) headers['Access-Control-Allow-Credentials'] = 'true'
  return headers
}

function authJson(request, env, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8' },
      corsHeaders(request, env, true)
    )
  })
}

function cookieValue(request, name) {
  const raw = request.headers.get('Cookie') || ''
  const found = raw.split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`))
  return found ? decodeURIComponent(found.slice(name.length + 1)) : ''
}

function sessionCookie(token, request, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `md_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAge}; SameSite=None${secure}`
}

function isAllowedRedirect(raw, env, request) {
  try {
    const url = new URL(String(raw || ''))
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    const allowed = String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map(item => item.trim().replace(/\/+$/, ''))
      .filter(Boolean)
    const origin = url.origin
    if (allowed.length && !allowed.includes(origin)) return ''
    return `${origin}${url.pathname === '/' ? '' : url.pathname}`
  } catch (e) {
    return ''
  }
}

async function currentSession(request, env) {
  const auth = request.headers.get('Authorization') || ''
  const token = /^Bearer\s+(.+)$/i.test(auth)
    ? auth.replace(/^Bearer\s+/i, '').trim()
    : cookieValue(request, 'md_session')
  if (!token) return null
  return verifyToken(env.COOKIE_SECRET || '', token)
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/* ---------- 邮箱验证码登录 ---------- */

const EMAIL_CODE_TTL = 10 * 60 // 验证码有效期（秒）
const EMAIL_MAX_ATTEMPTS = 5 // 单个验证码最多校验次数
const EMAIL_SEND_INTERVAL = 60 * 1000 // 同邮箱最短重发间隔（毫秒）
const EMAIL_RATE_LIMIT = 10 // 单 IP 每小时最多请求发送次数

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase()
}

function isEmailAllowed(email, env) {
  const raw = String(env.EMAIL_ALLOWLIST || '').trim()
  if (!raw) return true
  const entries = raw
    .split(',')
    .map(item => item.trim().toLowerCase())
    .filter(Boolean)
  if (!entries.length) return true
  const domain = email.split('@')[1] || ''
  return entries.some(item => item === email || (item.startsWith('@') && item.slice(1) === domain))
}

function clientIp(request) {
  return String(
    request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown'
  )
    .split(',')[0]
    .trim()
}

async function emailCodeDigest(email, code, env) {
  const data = new TextEncoder().encode(`${email}:${code}:${env.COOKIE_SECRET || ''}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return b64urlEncode(new Uint8Array(digest))
}

async function sendEmailCodeMail(env, email, code) {
  const subject = 'markdown-online-editor 登录验证码'
  const text = `你的登录验证码是 ${code}，10 分钟内有效。如果不是你本人操作，请忽略此邮件。`
  const html = `<div style="font-family:sans-serif;line-height:1.7;color:#2c3545"><p>你的登录验证码是：</p><p style="font-size:26px;font-weight:700;letter-spacing:6px;color:#2563eb">${code}</p><p>10 分钟内有效。如果不是你本人操作，请忽略此邮件。</p></div>`
  const cfFrom = String(env.EMAIL_FROM || '').trim()
  if (env.EMAIL && typeof env.EMAIL.send === 'function' && cfFrom) {
    try {
      await env.EMAIL.send({ to: email, from: cfFrom, subject, text, html })
      return
    } catch (e) {
      // 已配置备选发信服务时降级尝试，否则把 Cloudflare 的原始错误返回给前端
      if (!env.RESEND_API_KEY && !env.MAILCHANNELS_FROM) throw e
    }
  }
  if (env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: String(env.EMAIL_FROM || 'onboarding@resend.dev').trim(),
        to: [email],
        subject,
        text,
        html
      })
    })
    if (!res.ok) {
      let detail = ''
      try {
        const err = await res.json()
        detail = String((err && (err.message || err.name)) || '')
      } catch (e) {
        detail = (await res.text()).slice(0, 200)
      }
      throw new Error(`Resend 返回 HTTP ${res.status}${detail ? '：' + detail : ''}`)
    }
    return
  }
  const from = String(env.MAILCHANNELS_FROM || env.EMAIL_FROM || '').trim()
  if (from) {
    const res = await fetch('https://api.mailchannels.net/tx/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email }] }],
        from: { email: from },
        subject,
        content: [
          { type: 'text/plain', value: text },
          { type: 'text/html', value: html }
        ]
      })
    })
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 200)
      throw new Error(`MailChannels 返回 HTTP ${res.status}${detail ? '：' + detail : ''}`)
    }
    return
  }
  if (env.EMAIL && typeof env.EMAIL.send === 'function' && !cfFrom) {
    throw new Error('已绑定 Cloudflare 邮件发送，但缺少 EMAIL_FROM 发件地址')
  }
  throw new Error(
    'Worker 未配置发信服务：建议绑定 Cloudflare EMAIL（send_email）与 EMAIL_FROM，或设置 RESEND_API_KEY 与 EMAIL_FROM，或设置 MAILCHANNELS_FROM'
  )
}

/* ---------- AI Gateway 统一路由：任务分流、Workers AI 兜底、生图与语音转写 ---------- */

// Workers AI 默认模型（均为 2027-01 仍在售的现役 ID；用户点名的旧 ID 已下线，见 AI-GATEWAY.md）
const AI_DEFAULT_MODELS = {
  // Llama 3.1 8B：短、快、多，自动补全 / 标题生成 / 日常对话 / 短摘要
  fast: '@cf/meta/llama-3.1-8b-instruct-fast',
  // Llama 3.1 70B：复杂推理文本，同时作为 Gemini 失败时的文本兜底
  reasoning: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  // Mistral 7B v0.2：长文档分析（现役形态为 -lora 变体，不挂 LoRA 时即基础模型）
  longdoc: '@cf/mistral/mistral-7b-instruct-v0.2-lora',
  // 生图：FLUX.2 [klein] 4B
  image: '@cf/black-forest-labs/flux-2-klein-4b',
  // 语音转文字：Whisper large-v3-turbo，偶发 3030 时回退基础版 Whisper
  asr: '@cf/openai/whisper-large-v3-turbo',
  asrFallback: '@cf/openai/whisper'
}

// 任务路由表：primary / fallback 取值形如 'gemini' 或 'workers-ai:<模型槽位>'
// 短、快、多交给 Workers AI；长、难、少交给 Gemini；任一环节失败按 fallback 顺序兜底
const AI_TASK_ROUTES = {
  autocomplete: { primary: 'workers-ai:fast' },
  title: { primary: 'workers-ai:fast' },
  polish: { primary: 'workers-ai:fast' },
  continue: { primary: 'workers-ai:fast' },
  chat: { primary: 'workers-ai:fast', fallback: ['gemini'] },
  summarize: {
    primary: 'workers-ai:fast',
    longText: 1200,
    longPrimary: 'gemini',
    longFallback: ['workers-ai:reasoning'],
    fallback: ['gemini']
  },
  fullSummary: { primary: 'gemini', fallback: ['workers-ai:reasoning'] },
  minutes: { primary: 'gemini', fallback: ['workers-ai:reasoning'] },
  rewrite: { primary: 'gemini', fallback: ['workers-ai:reasoning'] },
  translate: { primary: 'gemini', fallback: ['workers-ai:fast'] },
  reasoning: { primary: 'workers-ai:reasoning' },
  longdoc: { primary: 'workers-ai:longdoc', fallback: ['gemini'] }
}

function resolveAiAttempts(task, textLength, prefer) {
  const rule = AI_TASK_ROUTES[task] || AI_TASK_ROUTES.chat
  let primary = rule.primary
  let fallback = Array.isArray(rule.fallback) ? rule.fallback.slice() : []
  if (rule.longText && textLength >= rule.longText && rule.longPrimary) {
    primary = rule.longPrimary
    fallback = Array.isArray(rule.longFallback) ? rule.longFallback.slice() : []
  }
  if (prefer === 'workers-ai' && !/^workers-ai/.test(primary)) {
    primary = 'workers-ai:reasoning'
    fallback = fallback.filter(item => /^workers-ai/.test(item))
  } else if (prefer === 'gemini') {
    primary = 'gemini'
    fallback = fallback.filter(item => /^workers-ai/.test(item))
    if (!fallback.length) fallback = ['workers-ai:reasoning']
  }
  const chain = [primary].concat(fallback).filter(Boolean)
  return chain.filter((item, index) => chain.indexOf(item) === index)
}

function aiCredentials(body, env) {
  const b = body || {}
  const models = Object.assign({}, AI_DEFAULT_MODELS)
  if (b.models && typeof b.models === 'object') {
    Object.keys(models).forEach(key => {
      const value = String(b.models[key] || '').trim()
      if (value) models[key] = value
    })
  }
  return {
    accountId: String(b.accountId || env.CF_ACCOUNT_ID || '').trim(),
    gatewayId: String(b.gatewayId || env.CF_AIG_GATEWAY_ID || '').trim(),
    gatewayToken: String(b.gatewayToken || env.CF_AIG_TOKEN || '').trim(),
    cfApiToken: String(b.cfApiToken || b.apiToken || env.CF_API_TOKEN || '').trim(),
    geminiApiKey: String(b.geminiApiKey || b.apiKey || env.GEMINI_API_KEY || '').trim(),
    geminiModel: String(b.geminiModel || env.GEMINI_MODEL || 'gemini-3.5-flash-lite')
      .trim()
      .replace(/^models\//, ''),
    models
  }
}

async function aiFetch(url, options, timeoutMs) {
  const opts = Object.assign({}, options || {})
  const ms = Number(timeoutMs) || 60000
  let timer = 0
  if (typeof AbortController !== 'undefined') {
    const controller = new AbortController()
    opts.signal = controller.signal
    timer = setTimeout(() => controller.abort(), ms)
  }
  try {
    return await fetch(url, opts)
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function pickAiText(data) {
  if (!data) return ''
  if (typeof data === 'string') return data.trim()
  const candidates = [
    data.text,
    data.response,
    data.output_text,
    typeof data.result === 'string' ? data.result : '',
    data.result && data.result.response,
    data.result && data.result.text,
    data.result && data.result.answer,
    data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content,
    data.choices && data.choices[0] && data.choices[0].text
  ]
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i]
    if (Array.isArray(item) && item.length) {
      const joined = item
        .map(part => (typeof part === 'string' ? part : (part && part.text) || ''))
        .join('')
        .trim()
      if (joined) return joined
    } else if (typeof item === 'string' && item.trim()) {
      return item.trim()
    }
  }
  return ''
}

function messagesToGemini(messages, systemInstruction) {
  const contents = []
  let system = String(systemInstruction || '').trim()
  ;(messages || []).forEach(item => {
    if (!item || !item.content) return
    const text = String(item.content)
    if (item.role === 'system') {
      system = system ? `${system}\n${text}` : text
      return
    }
    contents.push({ role: item.role === 'assistant' ? 'model' : 'user', parts: [{ text }] })
  })
  return { contents, systemInstruction: system }
}

// Gemini 走 AI Gateway 的 google-ai-studio 专用入口（Google AI Studio 不允许浏览器直连跨域）
async function callGeminiGateway(cred, messages, systemInstruction, options) {
  if (!cred.geminiApiKey) throw new Error('未配置 Gemini API Key')
  if (!cred.accountId || !cred.gatewayId) {
    throw new Error('未配置 Cloudflare Account ID 或 AI Gateway 名称')
  }
  const converted = messagesToGemini(messages, systemInstruction)
  if (!converted.contents.length) throw new Error('消息不能为空')
  const api = `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(
    cred.accountId
  )}/${encodeURIComponent(cred.gatewayId)}/google-ai-studio/v1/models/${encodeURI(
    cred.geminiModel
  )}:generateContent`
  const headers = {
    'Content-Type': 'application/json',
    'x-goog-api-key': cred.geminiApiKey
  }
  if (cred.gatewayToken) headers['cf-aig-authorization'] = `Bearer ${cred.gatewayToken}`
  const payload = { contents: converted.contents }
  if (converted.systemInstruction) {
    payload.systemInstruction = { parts: [{ text: converted.systemInstruction }] }
  }
  const opts = options || {}
  if (opts.temperature !== undefined || opts.maxTokens) {
    payload.generationConfig = {}
    if (opts.temperature !== undefined && !Number.isNaN(Number(opts.temperature))) {
      payload.generationConfig.temperature = Number(opts.temperature)
    }
    if (opts.maxTokens) payload.generationConfig.maxOutputTokens = Number(opts.maxTokens)
  }
  let res
  try {
    res = await aiFetch(
      api,
      { method: 'POST', headers, body: JSON.stringify(payload) },
      opts.timeoutMs || 60000
    )
  } catch (e) {
    throw new Error(`无法连接 Cloudflare AI Gateway（${(e && e.message) || e}）`)
  }
  const raw = await res.text()
  if (!res.ok) throw new Error(`AI Gateway HTTP ${res.status}：${raw.slice(0, 200)}`)
  let data
  try {
    data = JSON.parse(raw)
  } catch (e) {
    throw new Error('AI Gateway 返回了无法解析的内容')
  }
  const parts =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts
  const text = Array.isArray(parts)
    ? parts
        .map(part => (part && part.text) || '')
        .join('')
        .trim()
    : pickAiText(data)
  if (!text) throw new Error('Gemini 未返回文本内容')
  return text
}

// Workers AI 文本生成：优先经 AI Gateway（cf-aig-gateway-id 头），失败再直连兜底
async function callWorkersAiChat(cred, model, messages, options) {
  if (!cred.accountId || !cred.cfApiToken) {
    throw new Error('未配置 Cloudflare Account ID 或 API Token')
  }
  const opts = options || {}
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    cred.accountId
  )}/ai/run/${encodeURI(model)}`
  const tries = cred.gatewayId ? [true, false] : [false]
  let lastError = null
  for (let i = 0; i < tries.length; i++) {
    const viaGateway = tries[i]
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cred.cfApiToken}`
    }
    if (viaGateway) {
      headers['cf-aig-gateway-id'] = cred.gatewayId
      if (cred.gatewayToken) headers['cf-aig-authorization'] = `Bearer ${cred.gatewayToken}`
    }
    let res
    try {
      res = await aiFetch(
        endpoint,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            messages,
            max_tokens: Number(opts.maxTokens) || 1024,
            temperature:
              opts.temperature !== undefined && !Number.isNaN(Number(opts.temperature))
                ? Number(opts.temperature)
                : 0.6
          })
        },
        opts.timeoutMs || 45000
      )
    } catch (e) {
      lastError = new Error(`Workers AI 网络错误：${(e && e.message) || e}`)
      continue
    }
    const raw = await res.text()
    if (!res.ok) {
      lastError = new Error(`Workers AI HTTP ${res.status}：${raw.slice(0, 200)}`)
      continue
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      lastError = new Error('Workers AI 返回了无法解析的内容')
      continue
    }
    const text = pickAiText(data)
    if (!text) {
      lastError = new Error('Workers AI 未返回文本内容')
      continue
    }
    return text
  }
  throw lastError || new Error('Workers AI 调用失败')
}

// Workers AI 通用 /ai/run 封装（图片、语音等非对话模型），同样优先走 AI Gateway。
// 注意：FLUX.2 等图像模型只接受 multipart/form-data 输入，传入 JSON 会被拒（HTTP 400，
// 提示 required properties at '/' are 'multipart'），这类模型需在 options 里加 multipart: true。
async function callWorkersAiRun(cred, model, input, options) {
  if (!cred.accountId || !cred.cfApiToken) {
    throw new Error('未配置 Cloudflare Account ID 或 API Token')
  }
  const opts = options || {}
  const envelope = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    cred.accountId
  )}/ai/run`
  const direct = `${envelope}/${encodeURI(model)}`
  const tries = []
  if (opts.multipart) {
    // multipart 请求必须落到 /ai/run/{model}：网关信封 /ai/run 的 {model, input} 只接受 JSON。
    // 配置了网关时先带 cf-aig-gateway-id 头试一次（成功后网关能看到这条调用），失败再去掉头直连。
    if (cred.gatewayId) tries.push({ url: direct, viaGateway: true, body: input, multipart: true })
    tries.push({ url: direct, viaGateway: false, body: input, multipart: true })
  } else {
    if (cred.gatewayId) tries.push({ url: envelope, viaGateway: true, body: { model, input } })
    tries.push({ url: direct, viaGateway: false, body: input })
  }
  let lastError = null
  for (let i = 0; i < tries.length; i++) {
    const attempt = tries[i]
    const headers = {
      Authorization: `Bearer ${cred.cfApiToken}`
    }
    let payload
    if (attempt.multipart) {
      // 不要手动设置 Content-Type，交给运行时生成带 boundary 的 multipart 头
      const form = new FormData()
      Object.keys(attempt.body || {}).forEach(key => {
        const value = attempt.body[key]
        if (value === undefined || value === null || value === '') return
        form.append(key, String(value))
      })
      payload = form
    } else {
      headers['Content-Type'] = 'application/json'
      payload = JSON.stringify(attempt.body)
    }
    if (attempt.viaGateway) {
      headers['cf-aig-gateway-id'] = cred.gatewayId
      if (cred.gatewayToken) headers['cf-aig-authorization'] = `Bearer ${cred.gatewayToken}`
    }
    let res
    try {
      res = await aiFetch(
        attempt.url,
        { method: 'POST', headers, body: payload },
        opts.timeoutMs || 90000
      )
    } catch (e) {
      lastError = new Error(`Workers AI 网络错误：${(e && e.message) || e}`)
      continue
    }
    const raw = await res.text()
    if (!res.ok) {
      lastError = new Error(`Workers AI HTTP ${res.status}：${raw.slice(0, 200)}`)
      continue
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      lastError = new Error('Workers AI 返回了无法解析的内容')
      continue
    }
    if (data && data.success === false) {
      lastError = new Error(
        `Workers AI 调用失败：${JSON.stringify(data.errors || data.messages || {}).slice(0, 200)}`
      )
      continue
    }
    return data && data.result !== undefined ? data.result : data
  }
  throw lastError || new Error('Workers AI 调用失败')
}

function extractAiImage(data) {
  if (!data) return ''
  const candidates = [
    data.image,
    typeof data.result === 'string' ? data.result : '',
    data.result && data.result.image,
    data.result && data.result.images && data.result.images[0],
    data.result && data.result.data && data.result.data[0] && data.result.data[0].b64_json,
    data.outputs && data.outputs[0] && data.outputs[0].image,
    typeof data === 'string' ? data : ''
  ]
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i]
    if (typeof item === 'string' && item.trim()) return item.trim()
  }
  return ''
}

function extractTranscribe(data) {
  if (!data) return { text: '', segments: null, vtt: '' }
  const base = typeof data === 'object' ? data : {}
  const nested = base.result && typeof base.result === 'object' ? base.result : {}
  const text = String(
    base.text || nested.text || base.transcription || nested.transcription || ''
  ).trim()
  return {
    text,
    segments: base.segments || nested.segments || null,
    vtt: String(base.vtt || nested.vtt || '')
  }
}

async function runAiTextRoute(body, env) {
  const task = String((body && body.task) || 'chat').trim()
  const cred = aiCredentials(body, env)
  let messages = Array.isArray(body && body.messages)
    ? body.messages.filter(item => item && item.content && String(item.content).trim())
    : []
  if (!messages.length) {
    const prompt = String((body && (body.prompt || body.text)) || '').trim()
    if (!prompt) return json({ success: false, message: 'messages 或 prompt 不能为空' }, 400)
    if (body && body.system) messages.push({ role: 'system', content: String(body.system) })
    messages.push({ role: 'user', content: prompt })
  }
  const textLength = messages.reduce((sum, item) => sum + String(item.content || '').length, 0)
  const chain = resolveAiAttempts(task, textLength, String((body && body.prefer) || '').trim())
  const options = {
    temperature: body && body.temperature !== undefined ? body.temperature : undefined,
    maxTokens: body && (body.max_tokens || body.maxTokens),
    timeoutMs: body && body.timeoutMs ? Number(body.timeoutMs) : 60000
  }
  const attempts = []
  for (let i = 0; i < chain.length; i++) {
    const target = chain[i]
    const parts = target.split(':')
    const provider = parts[0]
    const slot = parts[1] || 'fast'
    const model =
      provider === 'gemini'
        ? cred.geminiModel
        : cred.models[slot] || AI_DEFAULT_MODELS[slot] || AI_DEFAULT_MODELS.fast
    const startedAt = Date.now()
    try {
      let text
      if (provider === 'gemini') text = await callGeminiGateway(cred, messages, '', options)
      else text = await callWorkersAiChat(cred, model, messages, options)
      if (!text) throw new Error('未返回文本内容')
      attempts.push({ provider, model, ok: true, ms: Date.now() - startedAt })
      return json({
        success: true,
        text,
        provider,
        model,
        task,
        fallback: i > 0,
        attempts
      })
    } catch (e) {
      attempts.push({
        provider,
        model,
        ok: false,
        ms: Date.now() - startedAt,
        error: (e && e.message) || String(e)
      })
    }
  }
  const detail = attempts
    .map(item => `${item.provider}/${item.model}：${item.error || '调用失败'}`)
    .join('；')
  return json({ success: false, message: `AI 服务暂不可用（${detail}）`, attempts }, 502)
}

async function runAiImage(body, env) {
  const cred = aiCredentials(body, env)
  const prompt = String((body && body.prompt) || '').trim()
  if (!prompt) return json({ success: false, message: 'prompt 不能为空' }, 400)
  const model = String((body && body.model) || cred.models.image).trim()
  const clamp = (value, fallback) => {
    const num = Math.round(Number(value))
    if (!num || Number.isNaN(num)) return fallback
    return Math.min(1920, Math.max(256, num))
  }
  const input = {
    prompt,
    width: clamp(body && body.width, 1024),
    height: clamp(body && body.height, 1024)
  }
  if (body && body.seed !== undefined && body.seed !== '' && !Number.isNaN(Number(body.seed))) {
    input.seed = Number(body.seed)
  }
  let result
  const useMultipart = /flux-2/i.test(model)
  try {
    result = await callWorkersAiRun(cred, model, input, {
      timeoutMs: 120000,
      multipart: useMultipart
    })
  } catch (e) {
    const message = (e && e.message) || ''
    // 未命中 FLUX.2 名单的模型若同样要求 multipart（报错原文含 multipart 字样），换格式再试一次
    if (!useMultipart && /multipart/i.test(message)) {
      try {
        result = await callWorkersAiRun(cred, model, input, { timeoutMs: 120000, multipart: true })
      } catch (e2) {
        return json({ success: false, message: (e2 && e2.message) || '生图失败' }, 502)
      }
    } else {
      return json({ success: false, message: message || '生图失败' }, 502)
    }
  }
  const raw = extractAiImage(result)
  if (!raw) return json({ success: false, message: 'Workers AI 未返回图片数据' }, 502)
  const image = /^data:image\//.test(raw) ? raw : `data:image/png;base64,${raw}`
  return json({ success: true, image, model, provider: 'workers-ai' })
}

async function runAiTranscribe(body, env) {
  const cred = aiCredentials(body, env)
  const rawAudio = String((body && body.audio) || '').trim()
  if (!rawAudio) return json({ success: false, message: 'audio 不能为空' }, 400)
  const match = /^data:([^;]+);base64,(.+)$/s.exec(rawAudio)
  const audio = (match ? match[2] : rawAudio).replace(/\s+/g, '')
  const estimatedBytes = Math.floor((audio.length * 3) / 4)
  if (estimatedBytes > 12 * 1024 * 1024) {
    return json({ success: false, message: '音频超过 12MB，请分段录制或压缩后重试' }, 413)
  }
  const primary = String((body && body.model) || cred.models.asr).trim()
  const models = [primary, cred.models.asrFallback].filter(
    (item, index, list) => item && list.indexOf(item) === index
  )
  const errors = []
  for (let i = 0; i < models.length; i++) {
    const model = models[i]
    const input = {
      audio,
      task: body && body.task === 'translate' ? 'translate' : 'transcribe'
    }
    if (body && body.language && body.language !== 'auto') input.language = String(body.language)
    if (i === 0 && body && body.initialPrompt) input.initial_prompt = String(body.initialPrompt)
    try {
      const result = await callWorkersAiRun(cred, model, input, { timeoutMs: 120000 })
      const parsed = extractTranscribe(result)
      if (!parsed.text) throw new Error('Whisper 未返回文本内容')
      return json({
        success: true,
        text: parsed.text,
        segments: parsed.segments,
        vtt: parsed.vtt,
        model,
        provider: 'workers-ai'
      })
    } catch (e) {
      errors.push(`${model}：${(e && e.message) || e}`)
    }
  }
  return json({ success: false, message: `语音转写失败（${errors.join('；')}）` }, 502)
}

async function readJsonBody(request) {
  try {
    return { body: await request.json() }
  } catch (e) {
    return { error: json({ success: false, message: '请求体不是有效的 JSON' }, 400) }
  }
}

/* ---------- 个人知识库（坚果云原文 + AI Search 检索副本） ---------- */

const DOCS_INDEX_PREFIX = 'docs:index:'
const DOCS_MAX_BYTES = 10 * 1024 * 1024

async function docsHexDigest(text, bytes) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text || '')))
  return Array.from(new Uint8Array(digest))
    .slice(0, bytes)
    .map(item => item.toString(16).padStart(2, '0'))
    .join('')
}

async function docsUserHash(session) {
  const sub = String((session && session.sub) || '')
  return sub ? docsHexDigest(sub, 8) : ''
}

async function readDocsBody(request) {
  const text = await request.text()
  if (new TextEncoder().encode(text).length > DOCS_MAX_BYTES + 64 * 1024) {
    return { error: json({ message: '请求内容超过 10 MiB 上限' }, 413) }
  }
  try {
    return { body: text ? JSON.parse(text) : {} }
  } catch (e) {
    return { error: json({ message: '请求体不是有效的 JSON' }, 400) }
  }
}

async function readDocsIndex(env, key) {
  try {
    const raw = await env.SETTINGS_KV.get(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    return []
  }
}

async function docsFindItem(binding, key, itemId) {
  if (!binding || !binding.items || typeof binding.items.list !== 'function') return null
  for (let page = 1; page <= 3; page++) {
    const listed = await binding.items.list({ per_page: 50, page })
    const result = listed && (listed.result || listed)
    const rows = Array.isArray(result) ? result : (Array.isArray(result && result.result) ? result.result : [])
    if (!rows.length) break
    const found = rows.find(item => item && ((itemId && item.id === itemId) || item.key === key))
    if (found) return found
    const info = listed && listed.result_info
    if (info && Number(info.total_count) <= page * 50) break
  }
  return null
}

async function docsDeleteItem(binding, key, itemId) {
  if (!binding || !binding.items || typeof binding.items.delete !== 'function') return
  let targetId = itemId
  if (!targetId) {
    const item = await docsFindItem(binding, key)
    targetId = item && item.id
  }
  if (targetId) return binding.items.delete(targetId)
}

async function docsUploadItem(binding, key, content, metadata) {
  if (!binding || !binding.items || typeof binding.items.upload !== 'function') {
    throw new Error('AI Search 绑定不支持文件上传')
  }
  return binding.items.upload(key, String(content || ''), { metadata })
}

async function docsWaitIndexed(binding, key, itemId, maxMs) {
  const deadline = Date.now() + (maxMs || 8000)
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 450))
    if (!binding || !binding.items || typeof binding.items.list !== 'function') return false
    try {
      const listed = await binding.items.list({ per_page: 50, page: 1 })
      const result = listed && (listed.result || listed)
      const rows = Array.isArray(result) ? result : (Array.isArray(result && result.result) ? result.result : [])
      const item = rows.find(row => row && ((itemId && row.id === itemId) || row.key === key))
      if (!item) continue
      if (item.status === 'completed') return true
      if (item.status === 'error') throw new Error(item.error || '索引失败')
    } catch (e) {
      if (e && e.message && e.message.includes('索引失败')) throw e
    }
  }
  return false
}

async function docsSearchChunks(binding, query, userHash, topK) {
  const retrieval = {
    retrieval_type: 'hybrid',
    match_threshold: 0.3,
    max_num_results: 50,
    filters: { user: { $eq: userHash } }
  }
  const request = { query, ai_search_options: { retrieval } }
  let result
  try {
    result = await binding.search(request)
  } catch (e) {
    // 若实例过滤语法不兼容，退回到无过滤检索，仍由下方按 user 严格筛选
    result = await binding.search({
      query,
      ai_search_options: {
        retrieval: {
          retrieval_type: 'hybrid',
          match_threshold: 0.3,
          max_num_results: 50
        }
      }
    })
  }
  const payload = result && result.result ? result.result : result
  const chunks = Array.isArray(payload && payload.chunks) ? payload.chunks : []
  return chunks
    .filter(item => {
      const meta = item && item.item && item.item.metadata
      return meta && String(meta.user || '') === userHash
    })
    .slice(0, topK)
    .map(item => ({
      id: String(item.id || ''),
      text: String(item.text || ''),
      score: Number(item.score || 0),
      title: String((item.item && item.item.metadata && item.item.metadata.title) || ''),
      key: String((item.item && item.item.key) || '')
    }))
}

async function handleDocsRoute(request, env, url) {
  const session = await currentSession(request, env)
  if (!session) {
    return authJson(request, env, { message: '请先登录（GitHub 或邮箱验证码）后使用知识库' }, 401)
  }
  if (!env.DOCS_SEARCH) {
    return authJson(request, env, { message: 'Worker 未绑定 DOCS_SEARCH（AI Search）' }, 500)
  }
  if (!env.SETTINGS_KV) {
    return authJson(request, env, { message: 'Worker 未绑定 SETTINGS_KV' }, 500)
  }
  const userHash = await docsUserHash(session)
  if (!userHash) return authJson(request, env, { message: '登录会话缺少用户标识' }, 401)
  const indexPath = DOCS_INDEX_PREFIX + userHash
  const path = url.pathname

  if (request.method === 'GET' && path === '/docs/list') {
    const list = await readDocsIndex(env, indexPath)
    return authJson(request, env, {
      ok: true,
      documents: list.map(item => ({
        id: item.id,
        title: item.title,
        updatedAt: item.updatedAt,
        size: item.size || 0,
        source: 'jianguoyun'
      }))
    })
  }

  if (request.method === 'POST' && path === '/docs/save') {
    const parsed = await readDocsBody(request)
    if (parsed.error) return parsed.error
    const body = parsed.body || {}
    const title = String(body.title || '')
      .trim()
      .split(/\r?\n/)[0]
      .replace(/^#+\s*/, '')
      .slice(0, 120)
    const content = String(body.content || '')
    if (!title) return authJson(request, env, { message: '文档标题不能为空' }, 400)
    if (!content.trim()) return authJson(request, env, { message: '文档正文不能为空' }, 400)
    const size = new TextEncoder().encode(content).length
    if (size > DOCS_MAX_BYTES) {
      return authJson(request, env, { message: '单篇文档不能超过 10 MiB' }, 413)
    }
    const docId = await docsHexDigest(`${userHash}|${title}`, 8)
    const key = `u/${userHash}/${docId}.md`
    const list = await readDocsIndex(env, indexPath)
    const prev = list.find(item => item && item.id === docId)
    try {
      await docsDeleteItem(env.DOCS_SEARCH, key, prev && prev.itemId)
    } catch (e) {
      // 首次存入时条目不存在，忽略删除失败，由后续上传反馈真实错误
    }
    let uploaded
    try {
      uploaded = await docsUploadItem(env.DOCS_SEARCH, key, content, { user: userHash, title })
    } catch (e) {
      return authJson(request, env, { message: '写入 AI Search 失败：' + (e && e.message ? e.message : '未知错误') }, 502)
    }
    const payload = uploaded && uploaded.result ? uploaded.result : uploaded
    const itemId = payload && payload.id ? String(payload.id) : ''
    let indexed = false
    try {
      indexed = await docsWaitIndexed(env.DOCS_SEARCH, key, itemId, 8000)
    } catch (e) {
      return authJson(request, env, { message: '知识库索引失败：' + (e && e.message ? e.message : '未知错误') }, 502)
    }
    const updatedAt = new Date().toISOString()
    const next = list
      .filter(item => item && item.id !== docId)
      .concat([{ id: docId, title, key, itemId, updatedAt, size, source: 'jianguoyun' }])
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .slice(0, 500)
    await env.SETTINGS_KV.put(indexPath, JSON.stringify(next))
    return authJson(request, env, {
      ok: true,
      id: docId,
      title,
      updatedAt,
      size,
      indexed,
      message: indexed
        ? '已同步到知识库，坚果云原文不变'
        : '已同步到知识库，索引将在稍后完成，坚果云原文不变'
    })
  }

  if (request.method === 'POST' && path === '/docs/delete') {
    const parsed = await readDocsBody(request)
    if (parsed.error) return parsed.error
    const id = String((parsed.body || {}).id || '')
    if (!/^[a-f0-9]{16}$/.test(id)) {
      return authJson(request, env, { message: '文档 ID 无效' }, 400)
    }
    const key = `u/${userHash}/${id}.md`
    const list = await readDocsIndex(env, indexPath)
    const target = list.find(item => item && item.id === id)
    try {
      await docsDeleteItem(env.DOCS_SEARCH, key, target && target.itemId)
    } catch (e) {
      // 条目可能已被删除，仍继续清理 KV 清单
    }
    const next = list.filter(item => item && item.id !== id)
    if (next.length) await env.SETTINGS_KV.put(indexPath, JSON.stringify(next))
    else await env.SETTINGS_KV.delete(indexPath)
    return authJson(request, env, {
      ok: true,
      message: '已删除知识库副本，坚果云原文未受影响'
    })
  }

  if (request.method === 'POST' && (path === '/docs/search' || path === '/docs/ask')) {
    const parsed = await readDocsBody(request)
    if (parsed.error) return parsed.error
    const body = parsed.body || {}
    const query = String(body.query || '').trim()
    if (!query) return authJson(request, env, { message: '请输入检索内容' }, 400)
    if (query.length > 500) return authJson(request, env, { message: '检索内容过长' }, 400)
    const topK = Math.max(1, Math.min(20, Number(body.topK) || (path === '/docs/ask' ? 5 : 8)))
    let chunks
    try {
      chunks = await docsSearchChunks(env.DOCS_SEARCH, query, userHash, topK)
    } catch (e) {
      return authJson(request, env, { message: '知识库检索失败：' + (e && e.message ? e.message : '未知错误') }, 502)
    }
    if (path === '/docs/search') {
      return authJson(request, env, { ok: true, query, chunks })
    }
    if (!chunks.length) {
      return authJson(request, env, {
        ok: true,
        answer: '知识库中暂未找到与这个问题相关的内容。请先存入对应文档，或换一种问法。',
        sources: []
      })
    }
    const context = chunks
      .map((item, index) => `[${index + 1}] ${item.title || '未命名文档'}\n${item.text}`)
      .join('\n\n')
    const aiRes = await runAiTextRoute(
      {
        task: 'chat',
        prefer: 'workers',
        system:
          '你是用户的个人文档助手。只根据下面提供的文档片段回答问题，不要编造片段中没有的信息。回答末尾用 [1]、[2] 标注引用的片段编号。',
        prompt: `文档片段：\n${context}\n\n问题：${query}`
      },
      env
    )
    let aiData
    try {
      aiData = await aiRes.json()
    } catch (e) {
      return authJson(request, env, { message: '知识库问答生成失败' }, 502)
    }
    return authJson(request, env, {
      ok: true,
      answer: String((aiData && aiData.text) || '暂时无法生成回答，请稍后重试。'),
      sources: chunks.map((item, index) => ({ index: index + 1, title: item.title, score: item.score })),
      provider: aiData && aiData.provider,
      model: aiData && aiData.model
    })
  }

  return authJson(request, env, { message: '不支持的知识库路径或方法' }, 404)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/webdav-proxy' || url.pathname.startsWith('/webdav-proxy/')) {
      return handleWebDavProxy(request, env)
    }

    const isAuthRoute = /^\/(auth|settings|docs)(\/|$)/.test(url.pathname)
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: isAuthRoute ? corsHeaders(request, env, true) : CORS_HEADERS
      })
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        ok: true,
        service: 'markdown-online-editor-worker',
        webdavProxy: true,
        staticAssets: !!env.ASSETS,
        aiSearch: !!env.DOCS_SEARCH,
        repoConfigured: !!(env.GITHUB_TOKEN && env.GITHUB_REPO),
        aiConfigured: !!(env.CF_ACCOUNT_ID && env.CF_API_TOKEN),
        accountConfigured: !!(
          env.GITHUB_CLIENT_ID &&
          env.GITHUB_CLIENT_SECRET &&
          env.COOKIE_SECRET &&
          env.SETTINGS_KV
        ),
        emailConfigured: !!(
          env.SETTINGS_KV &&
          env.COOKIE_SECRET &&
          (env.EMAIL || env.RESEND_API_KEY || env.EMAIL_FROM || env.MAILCHANNELS_FROM)
        ),
        tinypngProxy: true,
        deeplProxy: true,
        deeplEnvKey: !!env.DEEPL_API_KEY,
        aiGateway: {
          route: true,
          image: AI_DEFAULT_MODELS.image,
          asr: AI_DEFAULT_MODELS.asr
        }
      })
    }

    if (url.pathname === '/docs' || url.pathname.startsWith('/docs/')) {
      return handleDocsRoute(request, env, url)
    }

    // ---------- GitHub OAuth 登录 ----------
    if (request.method === 'GET' && url.pathname === '/auth/github') {
      if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.COOKIE_SECRET) {
        return authJson(request, env, { message: 'Worker 未配置 GitHub OAuth 环境变量' }, 500)
      }
      const redirect = isAllowedRedirect(url.searchParams.get('redirect'), env, request)
      if (!redirect) return authJson(request, env, { message: '无效的登录回跳地址' }, 400)
      const state = await signToken(env.COOKIE_SECRET, {
        nonce: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
        redirect,
        exp: Date.now() + 10 * 60 * 1000
      })
      const callback = `${url.origin}/auth/github/callback`
      const authorize = new URL('https://github.com/login/oauth/authorize')
      authorize.searchParams.set('client_id', env.GITHUB_CLIENT_ID)
      authorize.searchParams.set('redirect_uri', callback)
      authorize.searchParams.set('scope', 'read:user')
      authorize.searchParams.set('state', state)
      return new Response(null, {
        status: 302,
        headers: {
          Location: authorize.toString(),
          'Set-Cookie': `md_oauth_state=${encodeURIComponent(state)}; Path=/; HttpOnly; Max-Age=600; SameSite=None; Secure`
        }
      })
    }

    if (request.method === 'GET' && url.pathname === '/auth/github/callback') {
      const code = url.searchParams.get('code') || ''
      const state = url.searchParams.get('state') || ''
      const clearState = 'md_oauth_state=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure'
      // state 本身是 HMAC 签名且 10 分钟过期，不依赖第三方 Cookie，避免浏览器拦截跨站 Cookie 导致回调失败
      const payload = await verifyToken(env.COOKIE_SECRET || '', state)
      if (!code || !payload || !payload.redirect) {
        return new Response('登录状态校验失败或已过期，请重新发起登录', {
          status: 400,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        })
      }
      const callback = `${url.origin}/auth/github/callback`
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: callback
        })
      })
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        return new Response(`GitHub 授权失败：${tokenData.error_description || tokenData.error || '未知错误'}`, {
          status: 502,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        })
      }
      const userRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'markdown-online-editor-account-worker'
        }
      })
      if (!userRes.ok) {
        return new Response('读取 GitHub 用户信息失败', {
          status: 502,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        })
      }
      const gh = await userRes.json()
      const user = {
        id: gh.id,
        login: gh.login,
        name: gh.name || gh.login,
        avatar: gh.avatar_url || ''
      }
      const session = await signToken(env.COOKIE_SECRET, {
        sub: String(user.id),
        login: user.login,
        user,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000
      })
      const redirectOrigin = new URL(payload.redirect).origin
      const messageData = JSON.stringify({
        type: 'markdown-editor-github-auth',
        token: session,
        user
      }).replace(/</g, '\\u003c')
      const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>GitHub 登录成功</title></head><body style="font-family:sans-serif;padding:32px;color:#2c3545"><h3>GitHub 登录成功</h3><p>欢迎，${escapeHtml(user.login)}。窗口即将自动关闭…</p><script>
      try { if (window.opener && !window.opener.closed) { window.opener.postMessage(${messageData}, ${JSON.stringify(
        redirectOrigin
      )}); } } catch (e) {}
      setTimeout(function () { window.close(); }, 300);
      </script></body></html>`
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Set-Cookie': [clearState, sessionCookie(session, request, 7 * 24 * 60 * 60)]
        }
      })
    }

    // ---------- 邮箱验证码登录 ----------
    if (request.method === 'POST' && url.pathname === '/auth/email/send') {
      if (!env.SETTINGS_KV || !env.COOKIE_SECRET) {
        return authJson(request, env, { message: 'Worker 未绑定 SETTINGS_KV 或 COOKIE_SECRET' }, 500)
      }
      let body
      try {
        body = await request.json()
      } catch (e) {
        return authJson(request, env, { message: '请求体不是有效的 JSON' }, 400)
      }
      const email = normalizeEmail(body && body.email)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return authJson(request, env, { message: '请输入有效的邮箱地址' }, 400)
      }
      if (!isEmailAllowed(email, env)) {
        return authJson(request, env, { message: '该邮箱不在允许登录的白名单内' }, 403)
      }
      const ip = clientIp(request)
      const rateKey = `emailrate:${ip}`
      const rateRaw = await env.SETTINGS_KV.get(rateKey)
      let rate = { count: 0 }
      try {
        if (rateRaw) rate = JSON.parse(rateRaw)
      } catch (e) {
        /* 忽略损坏的限流记录 */
      }
      if (Number(rate.count || 0) >= EMAIL_RATE_LIMIT) {
        return authJson(request, env, { message: '请求过于频繁，请一小时后再试' }, 429)
      }
      const codeKey = `emailcode:${email}`
      const prevRaw = await env.SETTINGS_KV.get(codeKey)
      let prev = null
      try {
        if (prevRaw) prev = JSON.parse(prevRaw)
      } catch (e) {
        /* 忽略损坏的验证码记录 */
      }
      const wait = prev ? Number(prev.sentAt || 0) + EMAIL_SEND_INTERVAL - Date.now() : 0
      if (wait > 0) {
        return authJson(
          request,
          env,
          { message: `验证码已发送，请 ${Math.ceil(wait / 1000)} 秒后再试` },
          429
        )
      }
      const bytes = crypto.getRandomValues(new Uint8Array(4))
      const num = new DataView(bytes.buffer).getUint32(0)
      const code = String(num % 1000000).padStart(6, '0')
      const digest = await emailCodeDigest(email, code, env)
      try {
        await sendEmailCodeMail(env, email, code)
      } catch (e) {
        return authJson(
          request,
          env,
          { message: '验证码邮件发送失败：' + ((e && e.message) || '未知错误') },
          502
        )
      }
      const now = Date.now()
      await env.SETTINGS_KV.put(
        codeKey,
        JSON.stringify({ digest, attempts: 0, exp: now + EMAIL_CODE_TTL * 1000, sentAt: now }),
        { expirationTtl: EMAIL_CODE_TTL }
      )
      await env.SETTINGS_KV.put(
        rateKey,
        JSON.stringify({ count: Number(rate.count || 0) + 1, exp: now + 3600 * 1000 }),
        { expirationTtl: 3600 }
      )
      return authJson(request, env, { ok: true, expiresIn: EMAIL_CODE_TTL })
    }

    if (request.method === 'POST' && url.pathname === '/auth/email/verify') {
      if (!env.SETTINGS_KV || !env.COOKIE_SECRET) {
        return authJson(request, env, { message: 'Worker 未绑定 SETTINGS_KV 或 COOKIE_SECRET' }, 500)
      }
      let body
      try {
        body = await request.json()
      } catch (e) {
        return authJson(request, env, { message: '请求体不是有效的 JSON' }, 400)
      }
      const email = normalizeEmail(body && body.email)
      const code = String((body && body.code) || '').trim()
      if (!email || !/^\d{6}$/.test(code)) {
        return authJson(request, env, { message: '请输入邮箱和 6 位验证码' }, 400)
      }
      const codeKey = `emailcode:${email}`
      const raw = await env.SETTINGS_KV.get(codeKey)
      if (!raw) {
        return authJson(request, env, { message: '验证码不存在或已过期，请重新发送' }, 400)
      }
      let record
      try {
        record = JSON.parse(raw)
      } catch (e) {
        return authJson(request, env, { message: '验证码记录已损坏，请重新发送' }, 400)
      }
      if (Number(record.exp) < Date.now()) {
        await env.SETTINGS_KV.delete(codeKey)
        return authJson(request, env, { message: '验证码已过期，请重新发送' }, 400)
      }
      if (Number(record.attempts || 0) >= EMAIL_MAX_ATTEMPTS) {
        await env.SETTINGS_KV.delete(codeKey)
        return authJson(request, env, { message: '验证码错误次数过多，请重新发送' }, 429)
      }
      const digest = await emailCodeDigest(email, code, env)
      if (digest !== String(record.digest || '')) {
        const ttl = Math.max(1, Math.ceil((Number(record.exp) - Date.now()) / 1000))
        await env.SETTINGS_KV.put(
          codeKey,
          JSON.stringify(Object.assign({}, record, { attempts: Number(record.attempts || 0) + 1 })),
          { expirationTtl: ttl }
        )
        return authJson(request, env, { message: '验证码不正确，请核对后重试' }, 400)
      }
      await env.SETTINGS_KV.delete(codeKey)
      const user = {
        id: email,
        login: email,
        name: email.split('@')[0],
        email,
        avatar: '',
        provider: 'email'
      }
      const session = await signToken(env.COOKIE_SECRET, {
        sub: `email:${email}`,
        email,
        user,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000
      })
      const res = authJson(request, env, { token: session, user })
      res.headers.set('Set-Cookie', sessionCookie(session, request, 7 * 24 * 60 * 60))
      return res
    }

    if (request.method === 'GET' && url.pathname === '/auth/me') {
      const session = await currentSession(request, env)
      if (!session) return authJson(request, env, { authenticated: false }, 401)
      return authJson(request, env, { authenticated: true, user: session.user })
    }

    if (request.method === 'POST' && url.pathname === '/auth/logout') {
      return new Response(null, {
        status: 204,
        headers: Object.assign(
          { 'Set-Cookie': 'md_session=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure' },
          corsHeaders(request, env, true)
        )
      })
    }

    // ---------- Cloudflare KV 加密配置同步 ----------
    if (url.pathname === '/settings') {
      const session = await currentSession(request, env)
      if (!session) return authJson(request, env, { message: '请先登录（GitHub 或邮箱验证码）' }, 401)
      if (!env.SETTINGS_KV || !env.COOKIE_SECRET) {
        return authJson(request, env, { message: 'Worker 未绑定 SETTINGS_KV 或 COOKIE_SECRET' }, 500)
      }
      const key = `settings:${session.sub}`
      if (request.method === 'GET') {
        const packed = await env.SETTINGS_KV.get(key)
        if (!packed) return authJson(request, env, { settings: null })
        try {
          return authJson(request, env, { settings: await decryptSettings(env, packed) })
        } catch (e) {
          return authJson(request, env, { message: '云端配置解密失败，请检查 Worker 密钥是否变更' }, 500)
        }
      }
      if (request.method === 'PUT') {
        let body
        try {
          body = await request.json()
        } catch (e) {
          return authJson(request, env, { message: '请求体不是有效的 JSON' }, 400)
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return authJson(request, env, { message: '配置内容必须是对象' }, 400)
        }
        const raw = JSON.stringify(body)
        if (raw.length > 64 * 1024) {
          return authJson(request, env, { message: '配置内容超过 64KB 限制' }, 413)
        }
        const packed = await encryptSettings(env, body)
        await env.SETTINGS_KV.put(key, packed)
        return authJson(request, env, { ok: true, updatedAt: new Date().toISOString() })
      }
      if (request.method === 'DELETE') {
        await env.SETTINGS_KV.delete(key)
        return authJson(request, env, { ok: true })
      }
      return authJson(request, env, { message: '不支持的请求方法' }, 405)
    }

    // TinyPNG 代理：api.tinify.com 不允许浏览器跨域，由 Worker 透传 Authorization
    if (request.method === 'POST' && url.pathname === '/tinypng/shrink') {
      const auth = request.headers.get('Authorization')
      if (!auth) return json({ success: false, message: '缺少 TinyPNG Authorization 请求头' }, 401)
      const res = await fetch('https://api.tinify.com/shrink', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/octet-stream' },
        body: await request.arrayBuffer()
      })
      const text = await res.text()
      return new Response(text, {
        status: res.status,
        headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS_HEADERS)
      })
    }

    if (request.method === 'GET' && url.pathname === '/tinypng/output') {
      const target = url.searchParams.get('url')
      if (!target || !/^https:\/\/api\.tinify\.com\//i.test(target)) {
        return json({ success: false, message: '无效的压缩结果地址' }, 400)
      }
      const res = await fetch(target)
      return new Response(res.body, {
        status: res.status,
        headers: Object.assign(
          {
            'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
            'Cache-Control': 'private, max-age=60'
          },
          CORS_HEADERS
        )
      })
    }

    // GET /raw/<filename>：从仓库读取图片，供 Markdown 直接引用
    if (request.method === 'GET' && url.pathname.startsWith('/raw/')) {
      const name = decodeURIComponent(url.pathname.slice('/raw/'.length))
      const folder = (env.GITHUB_PATH || 'images/').replace(/^\/+|\/+$/g, '')
      const repo = (env.GITHUB_REPO || '').trim()
      const branch = env.GITHUB_BRANCH || 'main'
      const path = folder ? `${folder}/${name}` : name
      const api = `https://api.github.com/repos/${repo}/contents/${encodeURI(path)}?ref=${encodeURIComponent(
        branch
      )}`
      const res = await githubRequest(api, env, { method: 'GET' })
      if (!res.ok) return new Response('Not Found', { status: 404, headers: CORS_HEADERS })
      const data = await res.json()
      const fileRes = await fetch(data.download_url)
      return new Response(fileRes.body, {
        status: 200,
        headers: Object.assign(
          {
            'Content-Type': mimeFromName(name),
            'Cache-Control': 'public, max-age=31536000, immutable'
          },
          CORS_HEADERS
        )
      })
    }

    // AI Gateway 统一路由：按任务分流 Gemini / Workers AI，主通道失败自动兜底
    if (request.method === 'POST' && url.pathname === '/ai/route') {
      const parsed = await readJsonBody(request)
      if (parsed.error) return parsed.error
      if (parsed.body && parsed.body.task === 'translate') {
        const session = await currentSession(request, env)
        if (!session) {
          return authJson(request, env, { message: '请先登录账号后再使用翻译功能' }, 401)
        }
      }
      return runAiTextRoute(parsed.body || {}, env)
    }

    // Workers AI 生图：FLUX.2 [klein] 4B，覆盖封面、头像、表情包等场景
    if (request.method === 'POST' && url.pathname === '/ai/image') {
      const parsed = await readJsonBody(request)
      if (parsed.error) return parsed.error
      return runAiImage(parsed.body || {}, env)
    }

    // Workers AI 语音转文字：Whisper large-v3-turbo，失败自动回退基础版 Whisper
    if (request.method === 'POST' && url.pathname === '/ai/transcribe') {
      const parsed = await readJsonBody(request)
      if (parsed.error) return parsed.error
      return runAiTranscribe(parsed.body || {}, env)
    }

    // Cloudflare Workers AI 中转：优先使用设置弹窗传入的凭证，留空则回退 Worker 环境变量
    if (request.method === 'POST' && url.pathname === '/ai') {
      let body
      try {
        body = await request.json()
      } catch (e) {
        return json({ success: false, message: '请求体不是有效的 JSON' }, 400)
      }
      const accountId = String((body && body.accountId) || env.CF_ACCOUNT_ID || '').trim()
      const apiToken = String((body && body.apiToken) || env.CF_API_TOKEN || '').trim()
      if (!accountId || !apiToken) {
        return json({ success: false, message: 'Worker 未配置 CF_ACCOUNT_ID 或 CF_API_TOKEN' }, 500)
      }
      const model = String((body && body.model) || AI_DEFAULT_MODELS.fast).trim()
      const prompt = String((body && body.prompt) || '').trim()
      if (!prompt) return json({ success: false, message: 'prompt 不能为空' }, 400)
      const api = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
        accountId
      )}/ai/run/${encodeURI(model)}`
      const res = await fetch(api, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: Array.isArray(body.messages)
            ? body.messages
            : [
                ...(body.system ? [{ role: 'system', content: String(body.system) }] : []),
                { role: 'user', content: prompt }
              ],
          max_tokens: Number(body.max_tokens) || 1024
        })
      })
      const text = await res.text()
      if (!res.ok) return json({ success: false, message: `Workers AI 返回 HTTP ${res.status}：${text.slice(0, 240)}` }, 502)
      let data
      try {
        data = JSON.parse(text)
      } catch (e) {
        return json({ success: false, message: 'Workers AI 返回了无法解析的内容' }, 502)
      }
      const answer = data.result && (data.result.response || data.result.answer || data.result.text)
      if (!answer) return json({ success: false, message: 'Workers AI 未返回文本内容' }, 502)
      return json({ success: true, text: String(answer).trim() })
    }

    // Gemini + Cloudflare AI Gateway 中转：浏览器直连网关可能受 CORS 限制，由 Worker 转发并补 CORS
    if (request.method === 'POST' && url.pathname === '/gemini') {
      let body
      try {
        body = await request.json()
      } catch (e) {
        return json({ success: false, message: '请求体不是有效的 JSON' }, 400)
      }
      const accountId = String((body && body.accountId) || env.CF_AIG_ACCOUNT_ID || '').trim()
      const gatewayId = String((body && body.gatewayId) || env.CF_AIG_GATEWAY_ID || '').trim()
      const apiKey = String((body && body.apiKey) || env.GEMINI_API_KEY || '').trim()
      const gatewayToken = String((body && body.gatewayToken) || env.CF_AIG_TOKEN || '').trim()
      const model = String((body && body.model) || 'gemini-3.5-flash-lite')
        .trim()
        .replace(/^models\//, '')
      if (!accountId || !gatewayId) {
        return json({ success: false, message: '缺少 Cloudflare Account ID 或 Gateway ID' }, 400)
      }
      if (!apiKey) return json({ success: false, message: '缺少 Gemini API Key' }, 400)
      const api = `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(
        accountId
      )}/${encodeURIComponent(gatewayId)}/google-ai-studio/v1/models/${encodeURI(
        model
      )}:generateContent`
      const headers = {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      }
      if (gatewayToken) headers['cf-aig-authorization'] = `Bearer ${gatewayToken}`
      const payload = {
        contents: Array.isArray(body.contents) ? body.contents : []
      }
      if (body.systemInstruction) {
        payload.systemInstruction = { parts: [{ text: String(body.systemInstruction) }] }
      }
      let res
      try {
        res = await fetch(api, { method: 'POST', headers, body: JSON.stringify(payload) })
      } catch (e) {
        return json(
          { success: false, message: `无法连接 Cloudflare AI Gateway：${(e && e.message) || e}` },
          502
        )
      }
      const text = await res.text()
      if (!res.ok) {
        return json(
          { success: false, message: `AI Gateway 返回 HTTP ${res.status}：${text.slice(0, 300)}` },
          502
        )
      }
      return new Response(text, {
        status: 200,
        headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS_HEADERS)
      })
    }

    // DeepL 翻译代理：api-free.deepl.com 不允许浏览器跨域，由 Worker 透传 Authorization；
    // 请求未带 Key 时回退 Worker 环境变量 DEEPL_API_KEY，两者都没有则返回 401
    if (request.method === 'POST' && url.pathname === '/deepl/translate') {
      const session = await currentSession(request, env)
      if (!session) {
        return authJson(request, env, { message: '请先登录账号后再使用翻译功能' }, 401)
      }
      const envKey = String(env.DEEPL_API_KEY || '').trim()
      const headerAuth = request.headers.get('Authorization')
      const auth = headerAuth || (envKey ? `DeepL-Auth-Key ${envKey}` : '')
      if (!auth) {
        return json(
          { success: false, message: '未配置 DeepL API Key，请在账号与云端设置中填写，或在 Worker 环境变量配置 DEEPL_API_KEY' },
          401
        )
      }
      let body
      try {
        body = await request.json()
      } catch (e) {
        return json({ success: false, message: '请求体不是有效的 JSON' }, 400)
      }
      // 使用环境变量 Key 时按 Key 后缀判断接口类型（:fx 结尾为 Free），否则沿用请求里的 plan
      const usePro = headerAuth ? body.plan === 'pro' : envKey ? !/:fx$/i.test(envKey) : body.plan === 'pro'
      const host = usePro ? 'api.deepl.com' : 'api-free.deepl.com'
      const form = new URLSearchParams()
      if (body.text) form.set('text', String(body.text))
      if (Array.isArray(body.texts)) body.texts.forEach(t => form.append('text', String(t)))
      if (body.source_lang && body.source_lang !== 'auto') form.set('source_lang', String(body.source_lang))
      if (body.target_lang) form.set('target_lang', String(body.target_lang))
      const res = await fetch(`https://${host}/v2/translate`, {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString()
      })
      const text = await res.text()
      return new Response(text, {
        status: res.status,
        headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS_HEADERS)
      })
    }

    // 静态站点资源与 SPA 路由回退（仅绑定 ASSETS 且非 API 路径时生效）
    const isApiPath = /^\/(upload|raw|tinypng|ai|gemini|deepl|auth|settings|docs|health|webdav-proxy)(\/|$)/.test(
      url.pathname
    )
    if (!isApiPath && ['GET', 'HEAD'].includes(request.method) && env && env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request)
      if (assetRes.ok) {
        let cacheControl = ''
        if (/^\/(js|css|fonts|vendor)\//.test(url.pathname)) {
          // 构建产物带内容哈希，Vditor 发行版本固定在 3.4.6，均可长期强缓存
          cacheControl = 'public, max-age=31536000, immutable'
        } else if (
          /^\/(img|vditor-content-theme)\//.test(url.pathname) ||
          /^\/(favicon\.ico|manifest\.json|site\.webmanifest|android-chrome-\d+x\d+\.png)$/.test(
            url.pathname
          )
        ) {
          cacheControl = 'public, max-age=604800'
        }
        let preloadLink = ''
        if (request.method === 'GET' && /text\/html/i.test(assetRes.headers.get('Content-Type') || '')) {
          try {
            preloadLink = buildHtmlPreloadLink(await assetRes.clone().text())
          } catch (e) {
            preloadLink = ''
          }
        }
        if (cacheControl || preloadLink) {
          const headers = new Headers(assetRes.headers)
          if (cacheControl) headers.set('Cache-Control', cacheControl)
          if (preloadLink) headers.set('Link', preloadLink)
          return new Response(assetRes.body, {
            status: assetRes.status,
            statusText: assetRes.statusText,
            headers
          })
        }
      }
      return assetRes
    }

    if (request.method !== 'POST' || url.pathname !== '/upload') {
      return json({ success: false, message: '不支持的请求路径或方法' }, 404)
    }

    let body
    try {
      body = await request.json()
    } catch (e) {
      return json({ success: false, message: '请求体不是有效的 JSON' }, 400)
    }
    const githubToken = String((body && body.githubToken) || env.GITHUB_TOKEN || '').trim()
    const repo = String((body && body.githubRepo) || env.GITHUB_REPO || '').trim()
    if (!githubToken || !repo) {
      return json({ success: false, message: 'Worker 未配置 GITHUB_TOKEN 或 GITHUB_REPO' }, 500)
    }
    const list = Array.isArray(body && body.list) ? body.list : []
    if (!list.length) return json({ success: false, message: 'list 不能为空' }, 400)

    const branch = String((body && body.githubBranch) || env.GITHUB_BRANCH || 'main').trim()
    const folder = String(
      body && body.githubPath !== undefined ? body.githubPath : env.GITHUB_PATH || 'images/'
    )
      .trim()
      .replace(/^\/+|\/+$/g, '')
    // 未配置 Worker 环境变量时，公开仓库直接返回 GitHub raw 地址，避免 /raw 读取缺少凭证
    const fallbackBase = env.GITHUB_TOKEN
      ? new URL(request.url).origin.replace(/\/$/, '') + '/raw'
      : `https://raw.githubusercontent.com/${repo}/${branch}/${folder ? folder + '/' : ''}`
    const base = String(
      (body && body.publicBaseUrl) || env.PUBLIC_BASE_URL || fallbackBase
    ).replace(/\/$/, '')
    const results = []

    for (let i = 0; i < list.length; i++) {
      const { mime, bytes } = decodeImage(list[i])
      const name = randomName(extFromMime(mime))
      const path = folder ? `${folder}/${name}` : name
      const api = `https://api.github.com/repos/${repo}/contents/${encodeURI(path)}`
      const res = await githubRequest(api, env, {
        githubToken,
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `upload ${name}`,
          content: b64encode(bytes),
          branch
        })
      })
      if (!res.ok) {
        const detail = await res.text()
        return json({ success: false, message: `GitHub 上传失败（HTTP ${res.status}）：${detail}` }, 502)
      }
      results.push(`${base}/${name}`)
    }

    return json({ success: true, result: results })
  }
}
