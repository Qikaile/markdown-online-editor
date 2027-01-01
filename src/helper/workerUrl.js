/**
 * 共享云端 Worker 地址
 * 「账号与云端设置」顶部的云端 Worker 地址是全站唯一主入口，
 * 图床上传接口、AI 写作助手、DeepL 翻译留空时自动继承，填写时可作为单独覆盖。
 *
 * @format
 */

export const SHARED_WORKER_CONFIG_KEY = 'vditorAccountConfig'

/* 默认云端 Worker 地址：输入框留空或未配置时自动使用，仍可在「账号与云端设置」中改成自己的 Worker */
export const DEFAULT_WORKER_URL = 'https://md.qikaile.eu.org'

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export function normalizeWorkerUrl(value) {
  return String(value || '')
    .trim()
    .replace(/\/+$/, '')
}

export function getSharedWorkerUrl() {
  const store = storage()
  const raw = store && store.getItem(SHARED_WORKER_CONFIG_KEY)
  if (!raw) return DEFAULT_WORKER_URL
  try {
    return normalizeWorkerUrl((JSON.parse(raw) || {}).workerUrl) || DEFAULT_WORKER_URL
  } catch (e) {
    return DEFAULT_WORKER_URL
  }
}

export function resolveWorkerUrl(config) {
  return normalizeWorkerUrl(config && config.workerUrl) || getSharedWorkerUrl()
}

export function validateWorkerUrlField(url) {
  const value = normalizeWorkerUrl(url)
  if (!value && !getSharedWorkerUrl()) {
    return '请先在「账号与云端设置」中填写云端 Worker 地址'
  }
  if (value && !/^https?:\/\/[^\s/]+/i.test(value)) {
    return 'Worker 地址需以 http:// 或 https:// 开头'
  }
  return ''
}
