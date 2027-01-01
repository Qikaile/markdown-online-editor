/**
 * Nibora 云笺静态站点 Worker（Cloudflare Workers + Static Assets）
 *
 * 用途：在 Workers Static Assets 部署方式下提供 /webdav-proxy 同源代理，
 * 其余请求交给静态资源绑定 ASSETS。若改用 Cloudflare Pages 部署，
 * 可使用 functions/webdav-proxy/[[path]].js，无需本文件。
 *
 * 部署：把本文件全文粘贴到对应 Worker 的编辑器并部署，
 * 确认该 Worker 已绑定静态资源 ASSETS（默认绑定名）。
 * 可选变量 WEBDAV_ALLOW_HOSTS 用逗号分隔限制允许转发的主机。
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Methods':
    'GET, POST, PUT, DELETE, OPTIONS, PROPFIND, MKCOL, MOVE, COPY, HEAD',
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Depth, X-WebDAV-Target, Overwrite, If, Lock-Token',
  'Access-Control-Expose-Headers': 'ETag, Content-Length, Content-Type',
  Vary: 'Origin'
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      ...CORS_HEADERS
    }
  })
}

function parseTarget(raw, allowHosts) {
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
      headers: {
        'Access-Control-Allow-Origin': origin,
        ...CORS_HEADERS
      }
    })
  }

  const incoming = new URL(request.url)
  const rest = incoming.pathname.slice('/webdav-proxy'.length) || '/'
  const search = incoming.search || ''

  if (rest === '/health') {
    return json({ ok: true, service: 'webdav-proxy' }, 200, origin)
  }

  const target = parseTarget(request.headers.get('X-WebDAV-Target'), allowHosts)
  if (!target) {
    return json({ error: '缺少或无效的 X-WebDAV-Target 请求头' }, 400, origin)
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
      return json(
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
    return json(
      { error: 'WebDAV 代理连接失败：' + (err && err.message ? err.message : String(err)) },
      502,
      origin
    )
  }

  // 不能透传 WWW-Authenticate，否则浏览器会弹出原生 Basic Auth 登录框
  if (upstream.status === 401) {
    return json({ error: 'WebDAV 认证失败，请检查用户名和应用密码' }, 401, origin)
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
  Object.keys(CORS_HEADERS).forEach(key => resHeaders.set(key, CORS_HEADERS[key]))

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: resHeaders
  })
}

export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname
    if (pathname === '/webdav-proxy' || pathname.startsWith('/webdav-proxy/')) {
      return handleWebDavProxy(request, env)
    }

    const assets = env && (env.ASSETS || env.assets)
    if (!assets) {
      return new Response('Static assets binding ASSETS is not configured', { status: 500 })
    }
    return assets.fetch(request)
  }
}
