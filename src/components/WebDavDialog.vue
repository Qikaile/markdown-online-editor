<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div class="webdav-dialog" role="dialog" aria-modal="true" aria-label="WebDAV 自动保存设置">
      <div class="webdav-header">
        <h3 class="webdav-title">WebDAV 自动保存</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <label class="webdav-switch">
          <input v-model="form.enabled" type="checkbox" />
          <span>启用自动保存（内容变化后自动上传到云端）</span>
        </label>
        <label class="webdav-switch webdav-switch--proxy">
          <input v-model="form.proxyEnabled" type="checkbox" />
          <span>通过本地代理转发（解决浏览器跨域限制，推荐开启）</span>
        </label>
        <div class="webdav-field">
          <label class="webdav-label" for="webdav-field-1">服务器地址</label>
          <input
            id="webdav-field-1"
            v-model.trim="form.url"
            type="text"
            placeholder="https://dav.jianguoyun.com/dav/"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="webdav-field-2">用户名</label>
          <input
            id="webdav-field-2"
            v-model.trim="form.username"
            type="text"
            placeholder="坚果云登录邮箱"
            spellcheck="false"
            autocomplete="username"
          />
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="webdav-field-3">应用密码</label>
          <input
            id="webdav-field-3"
            v-model="form.password"
            type="password"
            placeholder="在坚果云「账户信息 → 安全选项」中生成的应用密码"
            autocomplete="current-password"
          />
        </div>
        <div class="webdav-field">
          <div class="webdav-label-row">
            <label class="webdav-label" for="webdav-field-4">远程文件夹</label>
            <button type="button" class="webdav-token-toggle" @click="onBrowse">
              {{ browseOpen ? '收起查询' : '查询文件夹' }}
            </button>
          </div>
          <input
            id="webdav-field-4"
            v-model.trim="form.path"
            type="text"
            placeholder="markdown-online-editor/"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div v-if="browseOpen" class="webdav-browser">
          <div class="webdav-browser-bar">
            <span class="webdav-browser-path" :title="browsePath || '/'">
              当前：{{ browsePath || '/' }}
            </span>
            <div class="webdav-browser-actions">
              <button
                type="button"
                class="webdav-browser-btn"
                :disabled="!browsePath || browsing"
                @click="onBrowseUp"
              >
                上一级
              </button>
              <button
                type="button"
                class="webdav-browser-btn webdav-browser-btn--primary"
                :disabled="browsing"
                @click="onSelectFolder(browsePath)"
              >
                选择此文件夹
              </button>
            </div>
          </div>
          <div v-if="browsing" class="webdav-browser-status">正在查询云端文件夹…</div>
          <ul v-else class="webdav-browser-list">
            <li v-if="!folders.length" class="webdav-browser-empty">该目录下没有子文件夹</li>
            <li v-for="folder in folders" :key="folder.path" class="webdav-browser-item">
              <button
                type="button"
                class="webdav-browser-name"
                :title="folder.path"
                @click="loadFolder(folder.path)"
              >
                {{ folder.name }}/
              </button>
              <button type="button" class="webdav-browser-btn" @click="onSelectFolder(folder.path)">
                选择
              </button>
            </li>
          </ul>
          <div class="webdav-browser-create">
            <input
              v-model.trim="newFolderName"
              type="text"
              aria-label="新建子文件夹名称"
              placeholder="新建子文件夹名称"
              spellcheck="false"
              autocomplete="off"
              @keyup.enter="onCreateFolder"
            />
            <button
              type="button"
              class="webdav-browser-btn"
              :disabled="creatingFolder || !newFolderName"
              @click="onCreateFolder"
            >
              {{ creatingFolder ? '创建中…' : '新建' }}
            </button>
          </div>
        </div>
        <p class="webdav-hint">
          坚果云示例：服务器地址填
          https://dav.jianguoyun.com/dav/，用户名填登录邮箱，密码填应用密码（不是登录密码）。远程文件夹默认
          markdown-online-editor/，对应「我的坚果云」下的 markdown-online-editor
          文件夹，不存在时自动创建；留空则直接保存到「我的坚果云」根目录。每个文档按「文档标题.md」分别保存，重命名或删除文档时会同步更新云端文件；
          配置保存在当前浏览器本地，登录 GitHub 或邮箱后还会自动加密同步到 Cloudflare
          KV。代理转发需要项目以 yarn serve 或 npm run webdav:serve
          启动，部署为纯静态站点时需在服务器配置 /webdav-proxy 转发。
        </p>
        <p v-if="message" class="webdav-message" :class="`is-${messageType}`">{{ message }}</p>
      </div>
      <div class="webdav-footer">
        <button type="button" class="webdav-btn" :disabled="testing" @click="onTest">
          {{ testing ? '测试中…' : '测试连接' }}
        </button>
        <button type="button" class="webdav-btn webdav-btn--primary" @click="onSave">
          保存设置
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import {
  getWebDavConfig,
  saveWebDavConfig,
  testWebDav,
  webdavFieldHint,
  listWebDavFolders,
  createWebDavFolder
} from '@helper/webdav'

export default {
  name: 'WebDavDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      form: getWebDavConfig(),
      testing: false,
      message: '',
      messageType: 'success',
      browseOpen: false,
      browsing: false,
      browsePath: '',
      folders: [],
      newFolderName: '',
      creatingFolder: false
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.form = getWebDavConfig()
        this.message = ''
        this.messageType = 'success'
        this.browseOpen = false
        this.browsePath = ''
        this.folders = []
        this.newFolderName = ''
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
    validate() {
      const url = String(this.form.url || '').trim()
      if (this.form.enabled) {
        if (!url) return '请填写 WebDAV 服务器地址'
        if (!/^https?:\/\//i.test(url)) return '服务器地址需以 http:// 或 https:// 开头'
        if (!String(this.form.username || '').trim()) return '请填写用户名'
        if (!this.form.password) return '请填写应用密码'
      }
      const hint = webdavFieldHint(this.form)
      if (hint) return hint
      return ''
    },
    async onTest() {
      const invalid = this.validate()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      if (!String(this.form.url || '').trim()) {
        this.message = '请填写 WebDAV 服务器地址'
        this.messageType = 'error'
        return
      }
      this.testing = true
      this.message = ''
      try {
        await testWebDav(this.form)
        this.message = '连接成功，服务器与账号可用'
        this.messageType = 'success'
      } catch (e) {
        this.message = e.message || String(e)
        this.messageType = 'error'
      } finally {
        this.testing = false
      }
    },
    onSave() {
      const invalid = this.validate()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      const saved = saveWebDavConfig(this.form)
      this.$emit('saved', saved)
      this.close()
    },
    async onBrowse() {
      if (this.browseOpen) {
        this.browseOpen = false
        return
      }
      this.browseOpen = true
      await this.loadFolder(String(this.form.path || '').trim())
    },
    async loadFolder(path, fallbackTried) {
      const invalid = this.validate()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      this.browsing = true
      this.message = ''
      try {
        const result = await listWebDavFolders(this.form, path)
        this.browsePath = result.path
        this.folders = result.folders
      } catch (e) {
        // 配置里的远程文件夹尚未创建时，退到上一级目录，方便直接新建或选择
        if (!fallbackTried && e && e.status === 404) {
          const parent = String(path || '')
            .replace(/\/+$/, '')
            .split('/')
            .filter(Boolean)
            .slice(0, -1)
            .join('/')
          this.browsing = false
          await this.loadFolder(parent, true)
          return
        }
        this.folders = []
        this.message = '查询文件夹失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.browsing = false
      }
    },
    onBrowseUp() {
      const parts = this.browsePath
        .replace(/\/+$/, '')
        .split('/')
        .filter(Boolean)
      parts.pop()
      this.loadFolder(parts.length ? parts.join('/') + '/' : '')
    },
    onSelectFolder(path) {
      this.form.path = path || ''
      this.browseOpen = false
      this.message = ''
    },
    async onCreateFolder() {
      const name = String(this.newFolderName || '').trim()
      if (!name) return
      this.creatingFolder = true
      this.message = ''
      try {
        const result = await createWebDavFolder(this.form, this.browsePath, name)
        this.newFolderName = ''
        await this.loadFolder(this.browsePath)
        this.form.path = result.path
      } catch (e) {
        this.message = '新建文件夹失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.creatingFolder = false
      }
    }
  }
}
</script>

<style lang="less">
.webdav-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
}

.webdav-dialog {
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.24);
  color: #2c3545;
  text-align: left;
}

.webdav-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 10px;

  .webdav-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #1f2937;
  }

  .webdav-close {
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #6b7280;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;

    &:hover {
      background: #f1f3f6;
      color: #1f2937;
    }
  }
}

.webdav-body {
  padding: 4px 20px 6px;

  .webdav-switch {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 14px;
    font-size: 14px;
    color: #2c3545;
    cursor: pointer;

    input[type='checkbox'] {
      width: 15px;
      height: 15px;
      margin: 0;
      accent-color: #2563eb;
      cursor: pointer;
    }
  }

  .webdav-switch--proxy {
    margin-top: -4px;
    font-size: 13px;
    color: #4b5563;
  }

  .webdav-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 12px;

    .webdav-label {
      font-size: 13px;
      color: #4b5563;
    }

    input {
      width: 100%;
      height: 36px;
      padding: 0 10px;
      border: 1px solid #d7dbe0;
      border-radius: 4px;
      background: #ffffff;
      color: #1f2937;
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s;

      &:focus {
        border-color: #2563eb;
      }

      &::placeholder {
        color: #a3acb9;
      }
    }
  }

  .webdav-hint {
    margin: 2px 0 0;
    font-size: 12px;
    line-height: 1.7;
    color: #5c6678;
  }

  .webdav-message {
    margin: 10px 0 0;
    font-size: 13px;
    line-height: 1.5;

    &.is-success {
      color: #16a34a;
    }

    &.is-error {
      color: #dc2626;
    }
  }
}

.webdav-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px 18px;

  .webdav-btn {
    height: 34px;
    padding: 0 16px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #2c3545;
    font-size: 13px;
    cursor: pointer;
    transition: background-color 0.15s, border-color 0.15s;

    &:hover {
      background: #f4f6f9;
    }

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    &--primary {
      border-color: #2563eb;
      background: #2563eb;
      color: #ffffff;

      &:hover {
        background: #1d4ed8;
      }
    }
  }
}

.webdav-browser {
  margin: 4px 0 6px;
  border: 1px solid #e2e6ec;
  border-radius: 6px;
  background: #fafbfc;
  overflow: hidden;
}

.webdav-browser-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid #e2e6ec;
  background: #f3f5f8;
}

.webdav-browser-path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #4b5563;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.webdav-browser-actions {
  display: flex;
  gap: 6px;
}

.webdav-browser-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid #d7dbe0;
  border-radius: 4px;
  background: #ffffff;
  color: #2c3545;
  font-size: 12px;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #eef2f7;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &--primary {
    border-color: #2563eb;
    background: #2563eb;
    color: #ffffff;

    &:hover:not(:disabled) {
      background: #1d4ed8;
    }
  }
}

.webdav-browser-status,
.webdav-browser-empty {
  padding: 14px 12px;
  color: #5c6678;
  font-size: 12px;
  text-align: center;
}

.webdav-browser-list {
  max-height: 180px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.webdav-browser-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid #eef0f3;

  &:last-child {
    border-bottom: 0;
  }
}

.webdav-browser-name {
  flex: 1;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: transparent;
  color: #1d6b59;
  font-size: 13px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.webdav-browser-create {
  display: flex;
  gap: 8px;
  padding: 8px 10px;
  border-top: 1px solid #e2e6ec;
  background: #f3f5f8;

  input {
    flex: 1;
    min-width: 0;
    height: 26px;
    padding: 0 8px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    font-size: 12px;
  }
}

html[data-theme='dark'] {
  .webdav-browser {
    border-color: #38404d;
    background: #1b2028;
  }

  .webdav-browser-bar,
  .webdav-browser-create {
    border-color: #38404d;
    background: #232a34;
  }

  .webdav-browser-path,
  .webdav-browser-status,
  .webdav-browser-empty {
    color: #a0aab8;
  }

  .webdav-browser-item {
    border-color: #2c3440;
  }

  .webdav-browser-name {
    color: #6fd3bd;
  }

  .webdav-browser-btn {
    border-color: #485260;
    background: #2b323d;
    color: #e5e9f0;
  }

  .webdav-browser-create input {
    border-color: #485260;
    background: #2b323d;
    color: #e5e9f0;
  }
}
</style>
