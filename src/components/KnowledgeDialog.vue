<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div class="webdav-dialog kb-dialog" role="dialog" aria-modal="true" aria-label="个人知识库">
      <div class="webdav-header">
        <h3 class="webdav-title">个人知识库 · AI 语义检索</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <p v-if="!ready" class="webdav-message is-error">
          知识库需要登录账号后使用。文章原文仍保存在坚果云，知识库只保存用于检索的副本。
        </p>

        <template v-else>
          <div class="kb-tabs" role="tablist">
            <button
              type="button"
              class="kb-tab"
              :class="{ 'is-active': tab === 'docs' }"
              @click="tab = 'docs'"
            >
              我的文档
            </button>
            <button
              type="button"
              class="kb-tab"
              :class="{ 'is-active': tab === 'search' }"
              @click="tab = 'search'"
            >
              语义搜索
            </button>
            <button
              type="button"
              class="kb-tab"
              :class="{ 'is-active': tab === 'ask' }"
              @click="tab = 'ask'"
            >
              文档问答
            </button>
          </div>

          <div v-if="tab === 'docs'" class="kb-panel">
            <div class="kb-toolbar">
              <button
                type="button"
                class="webdav-btn webdav-btn--primary"
                :disabled="busy || !currentContent.trim()"
                @click="saveCurrent"
              >
                {{ busy ? '存入中…' : '存入当前文章' }}
              </button>
              <button type="button" class="webdav-btn" :disabled="busy" @click="refreshDocs">
                刷新列表
              </button>
            </div>

            <div v-if="docsLoading" class="kb-empty">正在读取文档清单…</div>
            <div v-else-if="!documents.length" class="kb-empty">
              还没有存入文档。先把文章保存到坚果云，再点「存入当前文章」建立检索副本。
            </div>
            <ul v-else class="kb-list">
              <li v-for="item in documents" :key="item.id" class="kb-item">
                <div class="kb-item-main">
                  <span class="kb-item-title">{{ item.title }}</span>
                  <span v-if="isCurrentDoc(item)" class="kb-item-current">当前文章</span>
                  <span class="kb-item-meta">索引更新 {{ formatTime(item.updatedAt) }}</span>
                </div>
                <div class="kb-item-actions">
                  <button
                    v-if="isCurrentDoc(item)"
                    type="button"
                    class="kb-link"
                    :disabled="busy || !currentContent.trim()"
                    @click="saveCurrent"
                  >
                    更新索引
                  </button>
                  <template v-if="confirmDeleteId === item.id">
                    <button type="button" class="kb-link kb-link--danger" @click="removeDoc(item)">
                      确认删除
                    </button>
                    <button type="button" class="kb-link" @click="confirmDeleteId = ''">
                      取消
                    </button>
                  </template>
                  <button
                    v-else
                    type="button"
                    class="kb-link kb-link--danger"
                    @click="confirmDeleteId = item.id"
                  >
                    删除副本
                  </button>
                </div>
              </li>
            </ul>
            <p class="kb-hint">
              删除副本只移除知识库中的索引和文件，不会删除坚果云原文。「更新索引」只作用于当前打开的文章，
              修改后点它可覆盖同名检索副本。
            </p>
          </div>

          <div v-else-if="tab === 'search'" class="kb-panel">
            <div class="kb-query-row">
              <div class="kb-search-group">
                <input
                  v-model.trim="searchQuery"
                  type="text"
                  class="kb-input"
                  placeholder="输入问题或关键词"
                  @keyup.enter="runSearch"
                />
                <button
                  type="button"
                  class="kb-search-btn"
                  :disabled="busy || !searchQuery"
                  @click="runSearch"
                >
                  {{ busy ? '搜索中…' : '搜索文档' }}
                </button>
              </div>
              <div v-if="chunks.length || searchQuery" class="kb-clear-row">
                <button
                  type="button"
                  class="kb-link"
                  :disabled="searchBusy"
                  @click="clearSearch"
                >
                  清除结果
                </button>
              </div>
            </div>
            <div v-if="!chunks.length && !searchBusy" class="kb-empty">
              输入关键词后，会返回最相关的文档片段。
            </div>
            <div v-else-if="chunks.length" class="kb-results">
              <div v-for="(item, index) in chunks" :key="item.id || index" class="kb-result">
                <div class="kb-result-head">
                  <span class="kb-result-title">{{ item.title || '未命名文档' }}</span>
                  <span class="kb-result-score">匹配度 {{ Math.round(item.score * 100) }}%</span>
                </div>
                <p class="kb-result-text">{{ item.text }}</p>
                <button type="button" class="kb-link" @click="insertText(item.text)">
                  插入文档
                </button>
              </div>
            </div>
          </div>

          <div v-else class="kb-panel">
            <div class="kb-query-row">
              <div class="kb-search-group">
                <input
                  v-model.trim="askQuery"
                  type="text"
                  class="kb-input"
                  placeholder="针对知识库里的文档提问"
                  @keyup.enter="runAsk"
                />
                <button
                  type="button"
                  class="kb-search-btn"
                  :disabled="busy || !askQuery"
                  @click="runAsk"
                >
                  {{ busy ? '思考中…' : '提问' }}
                </button>
              </div>
            </div>
            <div v-if="!answer && !askBusy" class="kb-empty">
              回答只依据知识库中已存入的文档，并标注引用来源。
            </div>
            <div v-else-if="answer" class="kb-answer-box">
              <div class="kb-answer">{{ answer }}</div>
              <div v-if="sources.length" class="kb-sources">
                引用来源：
                <span v-for="source in sources" :key="source.index" class="kb-source-tag">
                  [{{ source.index }}] {{ source.title || '未命名文档' }}
                </span>
              </div>
              <button type="button" class="kb-link" @click="insertText(answer)">插入回答</button>
            </div>
          </div>

          <p v-if="message" class="webdav-message" :class="`is-${messageType}`">{{ message }}</p>
        </template>
      </div>
      <div class="webdav-footer">
        <button
          v-if="!ready"
          type="button"
          class="webdav-btn webdav-btn--primary"
          @click="openLogin"
        >
          前往登录
        </button>
        <button type="button" class="webdav-btn" @click="close">关闭</button>
      </div>
    </div>
  </div>
</template>

<script>
import { isDocsReady, listDocs, saveDoc, deleteDoc, searchDocs, askDocs } from '@helper/docsSearch'

export default {
  name: 'KnowledgeDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    },
    currentTitle: {
      type: String,
      default: ''
    },
    currentContent: {
      type: String,
      default: ''
    }
  },

  data() {
    return {
      ready: false,
      tab: 'docs',
      documents: [],
      docsLoading: false,
      searchQuery: '',
      chunks: [],
      searchBusy: false,
      askQuery: '',
      answer: '',
      sources: [],
      askBusy: false,
      confirmDeleteId: '',
      message: '',
      messageType: 'success'
    }
  },

  computed: {
    busy() {
      return this.docsLoading || this.searchBusy || this.askBusy
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.ready = isDocsReady()
        this.message = ''
        this.confirmDeleteId = ''
        if (this.ready) this.loadDocs()
        document.addEventListener('keydown', this.onKeydown)
      } else {
        document.removeEventListener('keydown', this.onKeydown)
      }
    }
  },

  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown)
  },

  methods: {
    onKeydown(event) {
      if (event.key === 'Escape') this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
    openLogin() {
      this.close()
      this.$emit('open-login')
    },
    notify(text, type = 'success') {
      this.message = text
      this.messageType = type
    },
    formatTime(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      return date.toLocaleString('zh-CN', { hour12: false })
    },
    refreshDocs() {
      this.message = ''
      this.loadDocs()
    },
    async loadDocs() {
      this.docsLoading = true
      try {
        const data = await listDocs()
        this.documents = Array.isArray(data && data.documents) ? data.documents : []
      } catch (e) {
        this.notify('读取文档清单失败：' + ((e && e.message) || '未知错误'), 'error')
      } finally {
        this.docsLoading = false
      }
    },
    isCurrentDoc(item) {
      return (
        String((item && item.title) || '').trim() === String(this.currentTitle || '').trim() &&
        !!String(this.currentTitle || '').trim()
      )
    },
    async saveCurrent() {
      const title = String(this.currentTitle || '').trim()
      const content = String(this.currentContent || '')
      if (!title) {
        this.notify('当前文档没有标题，请先在正文首行写标题', 'error')
        return
      }
      if (!content.trim()) {
        this.notify('当前文档为空，请先输入内容', 'error')
        return
      }
      this.docsLoading = true
      this.message = ''
      try {
        const data = await saveDoc(title, content)
        this.notify((data && data.message) || '已同步到知识库，坚果云原文不变')
        await this.loadDocs()
      } catch (e) {
        this.notify('存入失败：' + ((e && e.message) || '未知错误'), 'error')
      } finally {
        this.docsLoading = false
      }
    },
    async removeDoc(item) {
      this.confirmDeleteId = ''
      this.docsLoading = true
      this.message = ''
      try {
        const data = await deleteDoc(item.id)
        this.notify((data && data.message) || '已删除知识库副本，坚果云原文未受影响')
        await this.loadDocs()
      } catch (e) {
        this.notify('删除失败：' + ((e && e.message) || '未知错误'), 'error')
      } finally {
        this.docsLoading = false
      }
    },
    async runSearch() {
      if (!this.searchQuery) return
      this.searchBusy = true
      this.message = ''
      try {
        const data = await searchDocs(this.searchQuery)
        this.chunks = Array.isArray(data && data.chunks) ? data.chunks : []
        if (!this.chunks.length) this.notify('没有找到相关片段，可先存入对应文档')
      } catch (e) {
        this.notify('搜索失败：' + ((e && e.message) || '未知错误'), 'error')
      } finally {
        this.searchBusy = false
      }
    },
    clearSearch() {
      this.searchQuery = ''
      this.chunks = []
      this.message = ''
    },
    async runAsk() {
      if (!this.askQuery) return
      this.askBusy = true
      this.message = ''
      this.answer = ''
      this.sources = []
      try {
        const data = await askDocs(this.askQuery)
        this.answer = String((data && data.answer) || '')
        this.sources = Array.isArray(data && data.sources) ? data.sources : []
      } catch (e) {
        this.notify('问答失败：' + ((e && e.message) || '未知错误'), 'error')
      } finally {
        this.askBusy = false
      }
    },
    insertText(text) {
      const content = String(text || '').trim()
      if (!content) return
      this.$emit('insert-text', content)
      this.close()
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.kb-dialog {
  max-width: 720px;
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
}

.kb-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  border-bottom: 1px solid #e5e7eb;
}

.kb-tab {
  height: 34px;
  padding: 0 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #64748b;
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    color: #2563eb;
  }

  &.is-active {
    border-bottom-color: #2563eb;
    color: #1d4ed8;
    font-weight: 600;
  }
}

.kb-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}

html #app .webdav-dialog.kb-dialog .kb-toolbar .webdav-btn {
  height: 36px;
  padding: 0 16px;
  border-radius: 8px;
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
  font-size: 13px;
  font-weight: 500;
  box-shadow: none;
}

html #app .webdav-dialog.kb-dialog .kb-toolbar .webdav-btn--primary {
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;

  &:hover:not(:disabled) {
    border-color: #1d4ed8;
    background: #1d4ed8;
  }
}

html #app .webdav-dialog.kb-dialog .kb-toolbar .webdav-btn:not(.webdav-btn--primary) {
  border: 1px solid #cbd2da;
  background: #ffffff;
  color: #4c5869;

  &:hover:not(:disabled) {
    background: #f6f8fa;
    color: #18212f;
  }
}

.kb-query-row {
  margin-bottom: 12px;
}

.kb-search-group {
  display: flex;
  align-items: stretch;
  height: 42px;
  overflow: hidden;
  border: 1px solid #cbd2da;
  border-radius: 8px;
  background: #ffffff;
  transition: border-color 0.16s ease;

  &:focus-within {
    border-color: #2563eb;
  }
}

.kb-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 14px;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: #1f2937;
  font-size: 14px;
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
  outline: none;
}

.kb-search-btn {
  flex: 0 0 auto;
  min-width: 96px;
  padding: 0 18px;
  border: 0;
  border-radius: 0;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease;

  &:hover:not(:disabled) {
    background: #1d4ed8;
  }

  &:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
}

.kb-clear-row {
  margin-top: 6px;
  text-align: right;
}

.kb-list,
.kb-results {
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.kb-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  margin-bottom: 6px;
  background: #ffffff;
}

.kb-item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}

.kb-item-title {
  color: #1f2937;
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kb-item-current {
  align-self: flex-start;
  padding: 1px 6px;
  border-radius: 3px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 10px;
  line-height: 1.5;
}

.kb-item-meta {
  color: #94a3b8;
  font-size: 11px;
}

.kb-item-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
}

.kb-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }

  &:disabled {
    color: #94a3b8;
    cursor: not-allowed;
    text-decoration: none;
  }

  &--danger {
    color: #dc2626;
  }
}

.kb-result {
  padding: 10px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  margin-bottom: 8px;
  background: #ffffff;
}

.kb-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.kb-result-title {
  color: #1f2937;
  font-size: 13px;
  font-weight: 600;
}

.kb-result-score {
  color: #64748b;
  font-size: 11px;
  flex: 0 0 auto;
}

.kb-result-text {
  margin: 0 0 8px;
  color: #475569;
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.kb-answer-box {
  padding: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  background: #ffffff;
}

.kb-answer {
  color: #1f2937;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}

.kb-sources {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin: 10px 0;
  color: #64748b;
  font-size: 11px;
}

.kb-source-tag {
  padding: 2px 6px;
  border-radius: 3px;
  background: #f1f5f9;
  color: #475569;
}

.kb-empty {
  padding: 24px 12px;
  border: 1px dashed #d7dbe0;
  border-radius: 4px;
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.7;
  text-align: center;
}

.kb-hint {
  margin: 10px 0 0;
  color: #94a3b8;
  font-size: 11px;
  line-height: 1.6;
}

html[data-theme='dark'] {
  .kb-tabs {
    border-bottom-color: #3a4048;
  }

  .kb-tab {
    color: #9aa3b2;

    &:hover {
      color: #8ab4f8;
    }

    &.is-active {
      border-bottom-color: #8ab4f8;
      color: #8ab4f8;
    }
  }

  .kb-item,
  .kb-result,
  .kb-answer-box {
    border-color: #3a4048;
    background: #1e212a;
    color: #e3e6ea;
  }

  .kb-search-group {
    border-color: #3a4048;
    background: #1e212a;

    &:focus-within {
      border-color: #8ab4f8;
    }

    .kb-input {
      color: #e3e6ea;
    }
  }

  .kb-search-btn {
    background: #3b6ed6;

    &:hover:not(:disabled) {
      background: #4a7cf6;
    }
  }

  #app .webdav-dialog.kb-dialog .kb-toolbar .webdav-btn--primary {
    border-color: #3b6ed6;
    background: #3b6ed6;
    color: #0d1b33;

    &:hover:not(:disabled) {
      border-color: #4a7cf6;
      background: #4a7cf6;
    }
  }

  #app .webdav-dialog.kb-dialog .kb-toolbar .webdav-btn:not(.webdav-btn--primary) {
    border-color: #3a4048;
    background: #1e212a;
    color: #a8b3c2;

    &:hover:not(:disabled) {
      background: #262a32;
      color: #e3e6ea;
    }
  }

  .kb-item-title,
  .kb-result-title,
  .kb-answer {
    color: #e3e6ea;
  }

  .kb-item-current {
    background: #1c2b44;
    color: #8ab4f8;
  }

  .kb-link:disabled {
    color: #7c8594;
  }

  .kb-item-meta,
  .kb-result-score,
  .kb-sources,
  .kb-hint {
    color: #7c8594;
  }

  .kb-result-text {
    color: #cbd5e1;
  }

  .kb-source-tag {
    background: #2a2f3a;
    color: #cbd5e1;
  }

  .kb-empty {
    border-color: #3a4048;
    color: #7c8594;
  }
}
</style>
