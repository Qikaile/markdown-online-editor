/**
 * Vditor 资源根地址：指向构建期复制到本站的发行文件。
 * Vditor 内部按 `${cdn}/dist/...` 拼接 lute、图标、公式字体及按需图表库，
 * 同源加载可由本站设置一年不可变缓存，避免第三方 CDN 的短 TTL 重复下载。
 */
const base = process.env.BASE_URL || '/'
const normalizedBase = base.endsWith('/') ? base : `${base}/`
const origin = typeof window !== 'undefined' && window.location ? window.location.origin : ''

export const VDITOR_CDN = `${origin}${normalizedBase}vendor/vditor`

export default VDITOR_CDN
