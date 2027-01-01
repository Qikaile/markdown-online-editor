/** @format */

/* 本地多文档存储：文档列表与当前激活文档存 localStorage，正文按文档 ID 分开保存。
   首次使用时会把旧版单文档缓存（vditorvditor）迁移为第一篇文档。 */

export const DOCUMENTS_KEY = 'vditorDocuments'
export const LEGACY_CONTENT_KEY = 'vditorvditor'
const CONTENT_PREFIX = 'vditorDocContent:'
const DEFAULT_TITLE = '未命名文档'
const MAX_TITLE_LENGTH = 60

function genId() {
  return (
    'doc-' +
    Date.now().toString(36) +
    Math.random()
      .toString(36)
      .slice(2, 7)
  )
}

function readStore() {
  try {
    const raw = localStorage.getItem(DOCUMENTS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.list) || !parsed.list.length) return null
    const list = parsed.list
      .filter(item => item && item.id)
      .map(item => ({
        id: String(item.id),
        title: String(item.title || DEFAULT_TITLE),
        createdAt: Number(item.createdAt) || Date.now(),
        updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now()
      }))
    if (!list.length) return null
    const activeId = list.some(doc => doc.id === parsed.activeId) ? parsed.activeId : list[0].id
    return { list, activeId }
  } catch (e) {
    return null
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(store))
  } catch (e) {
    /* 存储不可用时忽略 */
  }
}

function writeContent(id, content) {
  try {
    localStorage.setItem(CONTENT_PREFIX + id, content || '')
  } catch (e) {
    /* 存储空间不足时忽略，编辑器内仍保留当前内容 */
  }
}

export function getDocumentContent(id) {
  if (!id) return ''
  try {
    return localStorage.getItem(CONTENT_PREFIX + id) || ''
  } catch (e) {
    return ''
  }
}

export function getActiveDocumentId() {
  const store = readStore()
  return store ? store.activeId : ''
}

/* 导出页读取当前激活文档的正文；尚无文档列表时回退到旧版单文档缓存 */
export function getActiveDocumentContent() {
  const store = readStore()
  if (store) return getDocumentContent(store.activeId)
  try {
    return localStorage.getItem(LEGACY_CONTENT_KEY) || ''
  } catch (e) {
    return ''
  }
}

export function uniqueDocumentTitle(base, list, excludeId) {
  const clean =
    String(base || '')
      .trim()
      .slice(0, MAX_TITLE_LENGTH) || DEFAULT_TITLE
  const exists = title => (list || []).some(doc => doc.id !== excludeId && doc.title === title)
  if (!exists(clean)) return clean
  let index = 2
  while (exists(`${clean} ${index}`)) index += 1
  return `${clean} ${index}`
}

function deriveTitle(content) {
  const match = String(content || '').match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/m)
  if (!match) return ''
  return match[1]
    .replace(/[*_`~]/g, '')
    .trim()
    .slice(0, 30)
}

export function initDocuments() {
  const existing = readStore()
  if (existing) return existing
  let legacy = ''
  try {
    legacy = localStorage.getItem(LEGACY_CONTENT_KEY) || ''
  } catch (e) {
    legacy = ''
  }
  const now = Date.now()
  const id = genId()
  const title = uniqueDocumentTitle(deriveTitle(legacy) || DEFAULT_TITLE, [])
  writeContent(id, legacy)
  const store = { list: [{ id, title, createdAt: now, updatedAt: now }], activeId: id }
  writeStore(store)
  return store
}

export function getDocuments() {
  const store = readStore()
  return store ? store.list : []
}

export function setActiveDocument(id) {
  const store = readStore()
  if (!store || !store.list.some(doc => doc.id === id)) return store
  store.activeId = id
  writeStore(store)
  return store
}

export function createDocument(title) {
  const store = readStore() || initDocuments()
  const now = Date.now()
  const doc = {
    id: genId(),
    title: uniqueDocumentTitle(title || DEFAULT_TITLE, store.list),
    createdAt: now,
    updatedAt: now
  }
  writeContent(doc.id, '')
  store.list.unshift(doc)
  store.activeId = doc.id
  writeStore(store)
  return { doc, list: store.list, activeId: store.activeId }
}

export function saveDocumentContent(id, content) {
  const store = readStore()
  if (!store) return null
  const doc = store.list.find(item => item.id === id)
  if (!doc) return null
  writeContent(id, content)
  doc.updatedAt = Date.now()
  writeStore(store)
  return { ...doc }
}

export function renameDocument(id, title) {
  const store = readStore()
  if (!store) return null
  const doc = store.list.find(item => item.id === id)
  if (!doc) return null
  doc.title = uniqueDocumentTitle(title, store.list, id)
  doc.updatedAt = Date.now()
  writeStore(store)
  return { ...doc }
}

export function deleteDocument(id) {
  const store = readStore()
  if (!store) return null
  const index = store.list.findIndex(item => item.id === id)
  if (index < 0) return null
  store.list.splice(index, 1)
  try {
    localStorage.removeItem(CONTENT_PREFIX + id)
  } catch (e) {
    /* 忽略删除失败 */
  }
  if (!store.list.length) {
    const now = Date.now()
    const doc = { id: genId(), title: DEFAULT_TITLE, createdAt: now, updatedAt: now }
    writeContent(doc.id, '')
    store.list.push(doc)
    store.activeId = doc.id
  } else if (store.activeId === id) {
    store.activeId = store.list[Math.min(index, store.list.length - 1)].id
  }
  writeStore(store)
  return store
}

/* 把文档标题转换为可用的远程文件名：去掉路径分隔符与系统保留字符 */
export function sanitizeFileName(title) {
  const cleaned = String(title || '')
    .replace(/[\\/:*?"<>|\r\n\t]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 60)
  return cleaned || DEFAULT_TITLE
}
