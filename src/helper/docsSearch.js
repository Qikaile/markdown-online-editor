/**
 * 个人知识库接口封装
 * 文章原文仍保存在用户的坚果云 WebDAV，存入知识库时由 Worker 同步一份到 AI Search 建索引。
 * 所有接口使用已登录会话鉴权，按用户隔离文档与检索结果。
 *
 * @format
 */

import { requestAuth, getAccountSession } from './accountSync'

export function isDocsReady() {
  return !!getAccountSession()
}

export function listDocs(config) {
  return requestAuth(config, '/docs/list', { method: 'GET' })
}

export function saveDoc(config, title, content) {
  return requestAuth(config, '/docs/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content })
  })
}

export function deleteDoc(config, id) {
  return requestAuth(config, '/docs/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id })
  })
}

export function searchDocs(config, query, topK = 8) {
  return requestAuth(config, '/docs/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, topK })
  })
}

export function askDocs(config, query) {
  return requestAuth(config, '/docs/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  })
}
