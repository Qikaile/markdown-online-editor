/** @format */

/* 生产环境使用的轻量 WebDAV 同源代理 + 静态站点服务（仅依赖 Node 内置模块）。
   用法：npm run build && npm run webdav:serve，然后访问 http://localhost:8082/
   如需限制允许转发的主机，可设置环境变量 WEBDAV_ALLOW_HOSTS（逗号分隔）。 */

const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')
const url = require('url')

const PORT = Number(process.env.PORT || 8082)
const DIST_DIR = path.join(__dirname, 'dist')
const ALLOW_HOSTS = (process.env.WEBDAV_ALLOW_HOSTS || '')
  .split(',')
  .map(host => host.trim().toLowerCase())
  .filter(Boolean)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS, PROPFIND, MKCOL, MOVE, COPY, HEAD'
  )
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, Depth, X-WebDAV-Target, Overwrite'
  )
  res.setHeader('Access-Control-Expose-Headers', 'ETag, Content-Length, Content-Type')
}

function parseTarget(raw) {
  const value = String(raw || '').trim()
  if (!/^https?:\/\//i.test(value)) return null
  let parsed
  try {
    parsed = new URL(value)
  } catch (e) {
    return null
  }
  if (parsed.username || parsed.password) return null
  if (ALLOW_HOSTS.length && !ALLOW_HOSTS.includes(parsed.hostname.toLowerCase())) return null
  return parsed.origin
}

function handleProxy(req, res) {
  setCors(res)
  if (req.method === 'OPTIONS' && req.headers['access-control-request-method']) {
    res.writeHead(204)
    res.end()
    return
  }
  const rest = req.url.slice('/webdav-proxy'.length) || '/'
  if (rest === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ ok: true, service: 'webdav-proxy' }))
    return
  }
  const target = parseTarget(req.headers['x-webdav-target'])
  if (!target) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: '缺少或无效的 X-WebDAV-Target 请求头' }))
    return
  }
  // 坚果云的 /dav 是 WebDAV 前缀，对应「我的坚果云」根目录；
  // 只允许在「我的坚果云」内部创建文件夹，拦截旧版本前端在 /dav 根下误建的目录
  if (req.method === 'MKCOL' && target === 'https://dav.jianguoyun.com') {
    let decoded = rest
    try {
      decoded = decodeURIComponent(rest)
    } catch (e) {
      /* 解码失败时按原文判断 */
    }
    if (!/^\/dav\/我的坚果云(\/|$)/.test(decoded)) {
      res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(
        JSON.stringify({
          error: '坚果云只允许在「我的坚果云」目录内创建文件夹，请检查远程文件夹配置'
        })
      )
      return
    }
  }
  const targetUrl = new URL(target + rest)
  const headers = {}
  Object.keys(req.headers).forEach(key => {
    const lower = key.toLowerCase()
    if (['host', 'origin', 'connection', 'x-webdav-target', 'accept-encoding'].includes(lower)) {
      return
    }
    headers[key] = req.headers[key]
  })
  headers.host = targetUrl.host
  const lib = targetUrl.protocol === 'https:' ? https : http
  const proxyReq = lib.request(
    {
      protocol: targetUrl.protocol,
      hostname: targetUrl.hostname,
      port: targetUrl.port || undefined,
      path: targetUrl.pathname + targetUrl.search,
      method: req.method,
      headers
    },
    proxyRes => {
      const status = proxyRes.statusCode || 502
      // 不能把 WWW-Authenticate 透传给浏览器，否则会弹出浏览器原生 Basic Auth 登录框
      if (status === 401) {
        proxyRes.resume()
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ error: 'WebDAV 认证失败，请检查用户名和应用密码' }))
        return
      }
      const resHeaders = {}
      Object.keys(proxyRes.headers).forEach(key => {
        const lower = key.toLowerCase()
        if (
          ['transfer-encoding', 'connection', 'content-encoding', 'www-authenticate'].includes(
            lower
          )
        ) {
          return
        }
        resHeaders[key] = proxyRes.headers[key]
      })
      res.writeHead(status, resHeaders)
      proxyRes.pipe(res)
    }
  )
  proxyReq.on('error', err => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: 'WebDAV 代理连接失败：' + err.message }))
    } else {
      res.end()
    }
  })
  req.pipe(proxyReq)
}

function serveStatic(req, res, pathname) {
  let filePath
  try {
    filePath = path.join(DIST_DIR, decodeURIComponent(pathname))
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('请求路径无效')
    return
  }
  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('禁止访问')
    return
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html')
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('未找到 dist/index.html，请先执行 npm run build')
    return
  }
  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  fs.createReadStream(filePath).pipe(res)
}

http
  .createServer((req, res) => {
    const parsed = url.parse(req.url)
    const pathname = parsed.pathname || '/'
    if (pathname === '/webdav-proxy' || pathname.startsWith('/webdav-proxy/')) {
      handleProxy(req, res)
      return
    }
    serveStatic(req, res, pathname)
  })
  .listen(PORT, () => {
    console.log(`WebDAV 代理与静态站点已启动：http://localhost:${PORT}/`)
  })
