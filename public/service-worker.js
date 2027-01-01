/* eslint-disable no-restricted-globals */
/**
 * Nibora 云笺轻量 Service Worker
 *
 * 原则：
 * 1. 只缓存构建清单中的同源静态资源，API、代理与跨域请求一律直连。
 * 2. 缓存名由构建清单指纹生成，每次发布自动建立新缓存并清理旧缓存。
 * 3. 不依赖 workbox-sw 等外部 CDN 脚本；构建时由 PWA 插件注入
 *    self.__precacheManifest（vue.config.js 设置 importWorkboxFrom: 'disabled'）。
 */

const CACHE_PREFIX = 'nibora-static-'
const HOME_URL = '/index.html'
const manifest = Array.isArray(self.__precacheManifest) ? self.__precacheManifest : []

function fingerprint(entries) {
  let hash = 5381
  const source = entries.map(entry => `${entry.url}@${entry.revision}`).join('|')
  for (let i = 0; i < source.length; i += 1) {
    hash = ((hash << 5) + hash + source.charCodeAt(i)) >>> 0
  }
  return hash.toString(36)
}

const CACHE_NAME = CACHE_PREFIX + fingerprint(manifest)
const PRECACHE_URLS = manifest
  .map(entry => entry.url)
  .filter(
    url =>
      url &&
      url !== HOME_URL &&
      url !== '/service-worker.js' &&
      url.indexOf('precache-manifest') === -1
  )
const PRECACHE_SET = new Set([HOME_URL, '/', ...PRECACHE_URLS])

const STATIC_EXT = /\.(js|css|mjs|woff2?|ttf|eot|png|jpe?g|webp|gif|svg|ico|webmanifest|json|txt)$/i
// 构建产物文件名含 8 位以上内容哈希，可长期命中缓存；其余静态文件走网络优先
const HASHED_NAME = /\.[0-9a-f]{8,}\.(js|css|mjs|woff2?|ttf|eot|png|jpe?g|webp|gif|svg|ico)$/i

function isStaticPath(pathname) {
  return STATIC_EXT.test(pathname) || PRECACHE_SET.has(pathname)
}

function putCache(request, response) {
  if (!response || !response.ok || response.type !== 'basic') return
  const copy = response.clone()
  caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache =>
        Promise.all(
          [HOME_URL, ...PRECACHE_URLS].map(url =>
            cache.add(url).catch(() => {
              // 单个资源失败不影响 Service Worker 安装
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return

  let url
  try {
    url = new URL(request.url)
  } catch (e) {
    return
  }
  if (url.origin !== self.location.origin) return

  // 页面导航：网络优先，断网时回退到已缓存的首页（不返回 API 响应体）
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (url.pathname === '/' || url.pathname === HOME_URL) putCache(HOME_URL, response)
          return response
        })
        .catch(() => caches.match(HOME_URL).then(hit => hit || new Response('Offline', { status: 503 })))
    )
    return
  }

  // 非静态路径（含 /ai/、/deepl/、/auth/、/webdav-proxy/ 等）完全不拦截
  if (!isStaticPath(url.pathname)) return

  // 带内容哈希的静态资源：直接命中缓存，未命中则抓取并写入
  if (HASHED_NAME.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(response => {
          putCache(request, response)
          return response
        })
      })
    )
    return
  }

  // 无哈希静态资源（主题样式、manifest、图标等）：网络优先，保证更新及时生效
  event.respondWith(
    fetch(request)
      .then(response => {
        putCache(request, response)
        return response
      })
      .catch(() => caches.match(request))
  )
})
