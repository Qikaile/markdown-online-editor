<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div
      class="webdav-dialog account-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="账号与云端设置"
    >
      <div class="webdav-header">
        <h3 class="webdav-title">账号与云端设置</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <div class="webdav-field">
          <label class="webdav-label" for="account-field-1">云端 Worker 地址（全站唯一入口）</label>
          <div class="worker-url-wrap">
            <input
              id="account-field-1"
              v-model.trim="form.workerUrl"
              type="text"
              placeholder="https://your-worker.workers.dev"
              spellcheck="false"
              autocomplete="off"
              @focus="workerHistoryOpen = true"
              @click="workerHistoryOpen = true"
              @input="workerHistoryOpen = true"
              @blur="onWorkerUrlBlur"
            />
            <div v-if="workerHistoryOpen && workerHistory.length" class="worker-url-history">
              <button
                v-for="item in workerHistory"
                :key="item"
                type="button"
                class="worker-url-history__item"
                @mousedown.prevent="pickWorkerHistory(item)"
              >
                {{ item }}
              </button>
              <div class="worker-url-history__footer">
                <span>浏览器已记住 {{ workerHistory.length }} 条地址</span>
                <button type="button" @mousedown.prevent="clearWorkerHistory">清空历史</button>
              </div>
            </div>
          </div>
          <span class="webdav-hint">
            账号登录与加密同步、图床上传、AI 写作、DeepL 翻译、Gemini
            共用这一地址；单项设置中留空即自动继承。留空时默认使用
            {{ defaultWorkerUrl }}，输入过的地址会自动记住，可点输入框下拉选择。
          </span>
        </div>

        <div class="account-strip">
          <span class="account-strip-label">云端账号</span>
          <span class="account-strip-status" :class="{ 'is-logged-in': session }">
            {{ accountBadge }}
          </span>
          <span v-if="session" class="account-user-name">{{ accountName }}</span>
          <button type="button" class="webdav-btn" @click="openLogin">
            {{ session ? '切换账号 / 退出' : '前往登录' }}
          </button>
        </div>

        <div v-if="session" class="account-card">
          <div class="account-actions">
            <button
              type="button"
              class="webdav-btn webdav-btn--primary"
              :disabled="busy"
              @click="onUpload"
            >
              {{ busy ? '处理中…' : '上传本机设置到云端' }}
            </button>
            <button type="button" class="webdav-btn" :disabled="busy" @click="onRestore">
              从云端恢复
            </button>
            <button type="button" class="webdav-btn" :disabled="busy" @click="onDeleteCloud">
              删除云端设置
            </button>
          </div>
        </div>

        <div class="account-divider">集中管理所有配置</div>

        <div class="account-group-wrap">
          <details class="account-group">
          <summary>
            <span>WebDAV 自动保存</span>
          </summary>
          <label class="webdav-switch">
            <input v-model="form.webdav.enabled" type="checkbox" />
            <span>启用自动保存</span>
          </label>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-2">服务器地址</label>
              <input
                id="account-field-2"
                v-model.trim="form.webdav.url"
                type="text"
                placeholder="https://dav.jianguoyun.com/dav/"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-3">远程文件夹</label>
              <input
                id="account-field-3"
                v-model.trim="form.webdav.path"
                type="text"
                placeholder="markdown-online-editor/"
              />
            </div>
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-4">用户名</label>
              <input id="account-field-4" v-model.trim="form.webdav.username" type="text" autocomplete="off" />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-5">应用密码</label>
              <input id="account-field-5" v-model.trim="form.webdav.password" type="password" autocomplete="off" />
            </div>
          </div>
        </details>
          <button type="button" class="account-group__more" @click.stop="onOpenSection('webdav')">
                测试连接
              </button>
        </div>

        <div class="account-group-wrap">
          <details class="account-group">
          <summary>
            <span>图床与 TinyPNG 压缩</span>
          </summary>
          <label class="webdav-switch">
            <input v-model="form.picgo.enabled" type="checkbox" />
            <span>启用网页版图床上传</span>
          </label>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-6">上传接口</label>
            <input
              id="account-field-6"
              v-model.trim="form.picgo.url"
              type="text"
              placeholder="留空默认使用云端 Worker 地址 + /upload"
            />
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-7">GitHub Token（留空用环境变量）</label>
              <input
                id="account-field-7"
                v-model.trim="form.picgo.githubToken"
                type="password"
                placeholder="ghp_... 需仓库 Contents 读写权限"
                autocomplete="new-password"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-8">图床仓库（留空用环境变量）</label>
              <input
                id="account-field-8"
                v-model.trim="form.picgo.githubRepo"
                type="text"
                placeholder="用户名/仓库名"
                autocomplete="off"
              />
            </div>
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-9">图片目录（留空为根目录）</label>
              <input
                id="account-field-9"
                v-model.trim="form.picgo.githubPath"
                type="text"
                placeholder="images/"
                autocomplete="off"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-10">分支</label>
              <input
                id="account-field-10"
                v-model.trim="form.picgo.githubBranch"
                type="text"
                placeholder="main"
                autocomplete="off"
              />
            </div>
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-11">图片访问前缀（可选，公开仓库可留空）</label>
            <input
              id="account-field-11"
              v-model.trim="form.picgo.publicBaseUrl"
              type="text"
              placeholder="https://raw.githubusercontent.com/用户名/仓库/main/images/"
              autocomplete="off"
            />
          </div>
          <label class="webdav-switch">
            <input v-model="form.picgo.tinypngEnabled" type="checkbox" />
            <span>上传前使用 TinyPNG 自动压缩</span>
          </label>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-12">TinyPNG API Key</label>
            <input id="account-field-12" v-model.trim="form.picgo.tinypngApiKey" type="password" autocomplete="off" />
          </div>
        </details>
          <button type="button" class="account-group__more" @click.stop="onOpenSection('picgo')">
                测试连接
              </button>
        </div>

        <div class="account-group-wrap">
          <details class="account-group">
          <summary>
            <span>AI 写作助手</span>
          </summary>
          <label class="webdav-switch">
            <input v-model="form.cfAi.enabled" type="checkbox" />
            <span>启用 Cloudflare Workers AI</span>
          </label>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-13">模型名称</label>
            <input
              id="account-field-13"
              v-model.trim="form.cfAi.model"
              type="text"
              placeholder="@cf/meta/llama-3.1-8b-instruct-fast"
            />
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-14">Account ID（留空用环境变量）</label>
              <input
                id="account-field-14"
                v-model.trim="form.cfAi.accountId"
                type="text"
                placeholder="Cloudflare 账户主页右侧"
                autocomplete="off"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-15">API Token（留空用环境变量）</label>
              <input
                id="account-field-15"
                v-model.trim="form.cfAi.apiToken"
                type="password"
                placeholder="需 Workers AI: Read 权限"
                autocomplete="new-password"
              />
            </div>
          </div>
        </details>
          <button type="button" class="account-group__more" @click.stop="onOpenSection('cfAi')">
                测试连接
              </button>
        </div>

        <div class="account-group-wrap">
          <details class="account-group">
          <summary>
            <span>DeepL 翻译</span>
          </summary>
          <label class="webdav-switch">
            <input v-model="form.deepl.enabled" type="checkbox" />
            <span>启用 DeepL 翻译（默认引擎，优先于 AI 精翻）</span>
          </label>
          <div class="webdav-field">
            <span class="webdav-label">连接方式</span>
            <p class="account-inherit-note">
              经顶部云端 Worker 地址 {{ form.workerUrl || '（未填写）' }} 的 /deepl/translate 转发，API Key
              留空时由 Worker 环境变量 DEEPL_API_KEY 兜底
            </p>
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-16">DeepL API Key（留空用环境变量）</label>
              <input
                id="account-field-16"
                v-model.trim="form.deepl.apiKey"
                type="password"
                placeholder="留空使用 Worker 环境变量 DEEPL_API_KEY"
                autocomplete="new-password"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-17">接口类型</label>
              <select id="account-field-17" v-model="form.deepl.plan" class="webdav-select">
                <option value="free">DeepL API Free</option>
                <option value="pro">DeepL API Pro</option>
              </select>
            </div>
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-deepl-source">源语言</label>
              <select id="account-field-deepl-source" v-model="form.deepl.sourceLang" class="webdav-select">
                <option value="auto">自动检测</option>
                <option v-for="lang in deeplLangs" :key="'s-' + lang.code" :value="lang.code">
                  {{ lang.label }}
                </option>
              </select>
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-18">默认目标语言</label>
              <select id="account-field-18" v-model="form.deepl.targetLang" class="webdav-select">
                <option v-for="lang in deeplLangs" :key="lang.code" :value="lang.code">
                  {{ lang.label }}
                </option>
              </select>
            </div>
          </div>
        </details>
          <button type="button" class="account-group__more" @click.stop="onOpenSection('deepl')">
                详细设置
              </button>
        </div>

        <div class="account-group-wrap">
          <details ref="geminiGroup" class="account-group">
            <summary>
              <span>Gemini AI 聊天</span>
            </summary>
          <div class="webdav-field">
            <span class="webdav-label">连接方式</span>
            <p class="account-inherit-note">
              通过 Worker 的 /ai/route 统一入口转发，复用顶部云端 Worker 地址
              {{ form.workerUrl || '（未填写）' }}；Gemini 优先，不可用时自动由 Workers AI 兜底
            </p>
          </div>
          <div class="account-grid">
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-19">Cloudflare Account ID</label>
              <input
                id="account-field-19"
                v-model.trim="form.geminiChat.accountId"
                type="text"
                placeholder="账户主页右侧的 32 位 ID"
                autocomplete="off"
              />
            </div>
            <div class="webdav-field">
              <label class="webdav-label" for="account-field-20">AI Gateway 名称</label>
              <input
                id="account-field-20"
                v-model.trim="form.geminiChat.gatewayId"
                type="text"
                placeholder="创建网关时填的名称"
                autocomplete="off"
              />
            </div>
          </div>
          <div class="webdav-field">
            <div class="account-label-row">
              <label class="webdav-label" for="account-field-21">Google AI Studio API Key</label>
              <button
                type="button"
                class="account-link-btn"
                @click="showGeminiKey = !showGeminiKey"
              >
                {{ showGeminiKey ? '隐藏' : '显示' }}
              </button>
            </div>
            <input
              id="account-field-21"
              v-model.trim="form.geminiChat.apiKey"
              :type="showGeminiKey ? 'text' : 'password'"
              placeholder="AIzaSy... 或 AQ.Ab8..."
              autocomplete="new-password"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-22">AI Gateway Token（可选，网关开启认证时填写）</label>
            <input
              id="account-field-22"
              v-model.trim="form.geminiChat.gatewayToken"
              type="password"
              placeholder="留空表示网关未开启认证"
              autocomplete="new-password"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-23">Gemini 模型</label>
            <input
              id="account-field-23"
              v-model.trim="form.geminiChat.model"
              type="text"
              placeholder="gemini-3.5-flash-lite"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="account-field-24">系统提示词（可选）</label>
            <textarea
              id="account-field-24"
              v-model.trim="form.geminiChat.systemPrompt"
              rows="2"
              class="account-textarea"
              placeholder="设定助手身份与回答风格"
            />
          </div>
          <p v-if="geminiMessage" class="webdav-message" :class="`is-${geminiMessageType}`">
            {{ geminiMessage }}
          </p>
          <p class="webdav-hint">
            在 Cloudflare 控制台创建 AI Gateway 并选择 Google AI Studio，网关地址会自动拼接为
            /google-ai-studio/v1/models/{模型}:generateContent。API Key 支持旧版 AIzaSy
            标准密钥与新版 AQ. 授权密钥，统一通过 x-goog-api-key 请求头传递。Worker
            代理直接复用顶部云端 Worker 地址，可避免浏览器跨域限制，需将
            cloudflare-worker/picgo-upload.js 重新部署到你的 Worker。
          </p>
          </details>
          <button
            type="button"
            class="account-group__more"
            :disabled="geminiTesting"
            @click.stop="onTestGemini"
          >
            {{ geminiTesting ? '测试中…' : '测试连接' }}
          </button>
        </div>

        <p class="webdav-hint">
          WebDAV 服务器地址、用户名与应用密码，以及图床、TinyPNG、AI、DeepL、Gemini
          的全部账号密钥，都会随「上传本机设置到云端」经 AES-GCM 加密后存入当前登录账号专属的
          Cloudflare KV；登录状态下修改任一单项设置也会自动同步。COOKIE_SECRET 等密钥保存在 Worker
          环境变量中，登录凭据只保存在当前浏览器，退出登录不会删除本机设置。
        </p>
        <p v-if="message && session" class="webdav-message" :class="`is-${messageType}`">
          {{ message }}
        </p>
      </div>
      <div class="webdav-footer">
        <button type="button" class="webdav-btn" @click="close">关闭</button>
        <button type="button" class="webdav-btn webdav-btn--primary" @click="onSaveAll">
          保存全部设置
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { DEEPL_LANGS } from '@helper/deepl'
import {
  applyLocalSettings,
  clearWorkerUrlHistory,
  collectLocalSettings,
  deleteCloudSettings,
  fetchCloudSettings,
  getAccountConfig,
  getAccountSession,
  getWorkerUrlHistory,
  rememberWorkerUrl,
  saveAccountConfig,
  saveCloudSettings
} from '@helper/accountSync'
import { webdavFieldHint } from '@helper/webdav'
import { picgoFieldHint } from '@helper/picgo'
import { testGeminiChat, validateGeminiConfig } from '@helper/geminiChat'
import { DEFAULT_WORKER_URL } from '@helper/workerUrl'

function clone(obj) {
  return JSON.parse(JSON.stringify(obj || {}))
}

export default {
  name: 'AccountDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    },
    focusSection: {
      type: String,
      default: ''
    }
  },

  data() {
    const local = collectLocalSettings()
    return {
      defaultWorkerUrl: DEFAULT_WORKER_URL,
      form: {
        workerUrl: getAccountConfig().workerUrl || DEFAULT_WORKER_URL,
        webdav: clone(local.webdav),
        picgo: clone(local.picgo),
        cfAi: clone(local.cfAi),
        deepl: clone(local.deepl),
        geminiChat: clone(local.geminiChat)
      },
      session: getAccountSession(),
      deeplLangs: DEEPL_LANGS,
      workerHistory: getWorkerUrlHistory(),
      workerHistoryOpen: false,
      showGeminiKey: false,
      geminiTesting: false,
      geminiMessage: '',
      geminiMessageType: 'success',
      busy: false,
      message: '',
      messageType: 'success'
    }
  },

  computed: {
    accountName() {
      const user = this.session && this.session.user
      return (user && (user.name || user.login || user.email)) || '已登录用户'
    },
    accountBadge() {
      if (!this.session) return '未登录'
      const user = this.session.user
      return user && user.provider === 'email' ? '已登录邮箱' : '已登录 GitHub'
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.reload()
        document.addEventListener('keydown', this.onKeydown)
        if (this.focusSection === 'gemini') this.$nextTick(this.revealGemini)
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
    // 定位到 Gemini 分区：展开折叠、滚动到视口中央并聚焦首个输入框
    revealGemini() {
      const el = this.$refs.geminiGroup
      if (!el) return
      el.open = true
      if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center' })
      const input = el.querySelector('input, select, textarea')
      if (input && typeof input.focus === 'function') input.focus({ preventScroll: true })
    },
    openLogin() {
      this.close()
      this.$emit('open-login')
    },
    reload() {
      const local = collectLocalSettings()
      this.form = {
        workerUrl: getAccountConfig().workerUrl || DEFAULT_WORKER_URL,
        webdav: clone(local.webdav),
        picgo: clone(local.picgo),
        cfAi: clone(local.cfAi),
        deepl: clone(local.deepl),
        geminiChat: clone(local.geminiChat)
      }
      this.session = getAccountSession()
      this.workerHistory = getWorkerUrlHistory()
      this.workerHistoryOpen = false
      this.geminiMessage = ''
      this.geminiMessageType = 'success'
      this.message = ''
      this.messageType = 'success'
    },
    onWorkerUrlBlur() {
      if (this.form.workerUrl) {
        this.workerHistory = rememberWorkerUrl(this.form.workerUrl)
      }
      this.workerHistoryOpen = false
    },
    pickWorkerHistory(url) {
      this.form.workerUrl = url
      this.workerHistory = rememberWorkerUrl(url)
      this.workerHistoryOpen = false
    },
    clearWorkerHistory() {
      this.workerHistory = clearWorkerUrlHistory()
      this.workerHistoryOpen = false
    },
    validateWorker() {
      const url = String(this.form.workerUrl || '').trim()
      // 留空表示使用默认 Worker 地址，允许不填
      if (!url) return ''
      if (!/^https?:\/\//i.test(url)) return 'Worker 地址需以 http:// 或 https:// 开头'
      return ''
    },
    workerBase() {
      return (
        String(this.form.workerUrl || '')
          .trim()
          .replace(/\/+$/, '') || DEFAULT_WORKER_URL
      )
    },
    emitSettings() {
      // Gemini 统一走 Worker 代理并复用顶部云端 Worker 地址，不再单独保存地址与连接方式
      this.form.geminiChat.workerUrl = ''
      this.form.geminiChat.mode = 'worker'
      this.$emit('settings-changed', applyLocalSettings(this.form))
    },
    async onSaveAll() {
      const invalid =
        this.validateWorker() ||
        webdavFieldHint(this.form.webdav) ||
        picgoFieldHint(this.form.picgo)
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      const base = this.workerBase()
      saveAccountConfig({
        enabled: !!getAccountConfig().enabled,
        workerUrl: base
      })
      this.form.workerUrl = base
      this.workerHistory = rememberWorkerUrl(base)
      this.emitSettings()
      if (!this.session) {
        this.message = '已保存全部设置到当前浏览器；登录 GitHub 或邮箱后可加密同步到 Cloudflare'
        this.messageType = 'success'
        return
      }
      this.busy = true
      this.message = ''
      try {
        await saveCloudSettings({ workerUrl: base }, collectLocalSettings())
        this.message = '已保存全部设置，并加密同步到 Cloudflare 云端'
        this.messageType = 'success'
      } catch (e) {
        this.message = '本机设置已保存，云端同步失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    async onUpload() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      this.busy = true
      this.message = ''
      try {
        const config = { workerUrl: this.workerBase() }
        await saveCloudSettings(config, collectLocalSettings())
        this.message = '已加密上传所有设置到云端，换设备登录后即可恢复'
        this.messageType = 'success'
      } catch (e) {
        this.message = '上传失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    async onRestore() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      this.busy = true
      this.message = ''
      try {
        const res = await fetchCloudSettings({ workerUrl: this.workerBase() })
        if (!res || !res.settings) {
          this.message = '云端尚未保存过设置，请先上传本机设置'
          this.messageType = 'error'
          return
        }
        const applied = applyLocalSettings(res.settings)
        const account = getAccountConfig()
        this.form = Object.assign({}, this.form, {
          workerUrl: account.workerUrl || this.form.workerUrl,
          webdav: clone(applied.webdav),
          picgo: clone(applied.picgo),
          cfAi: clone(applied.cfAi),
          deepl: clone(applied.deepl),
          geminiChat: clone(applied.geminiChat)
        })
        this.$emit('settings-changed', applied)
        this.message = '已从云端恢复全部设置'
        this.messageType = 'success'
      } catch (e) {
        this.message = '恢复失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    async onDeleteCloud() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      this.busy = true
      this.message = ''
      try {
        await deleteCloudSettings({ workerUrl: this.workerBase() })
        this.message = '已删除云端保存的设置，本机设置不受影响'
        this.messageType = 'success'
      } catch (e) {
        this.message = '删除失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    async onTestGemini() {
      const config = {
        ...this.form.geminiChat,
        mode: 'worker',
        workerUrl: this.workerBase()
      }
      const invalid = validateGeminiConfig(config)
      if (invalid) {
        this.geminiMessage = invalid
        this.geminiMessageType = 'error'
        return
      }
      this.geminiTesting = true
      this.geminiMessage = ''
      try {
        const result = await testGeminiChat(config)
        const answer = String((result && result.text) || result || '')
        this.geminiMessage = `连接成功，回复：${answer.slice(0, 60)}`
        this.geminiMessageType = 'success'
      } catch (e) {
        this.geminiMessage = '测试失败：' + ((e && e.message) || '未知错误')
        this.geminiMessageType = 'error'
      } finally {
        this.geminiTesting = false
      }
    },
    onOpenSection(name) {
      this.emitSettings()
      this.close()
      this.$emit('open-section', name)
    }
  }
}
</script>

<style lang="less">
.account-dialog {
  max-width: 560px;
}

.account-card {
  padding: 12px 14px;
  margin-bottom: 12px;
  border: 1px solid #e5e8ee;
  border-radius: 6px;
  background: #f8fafc;

  .webdav-btn {
    height: 34px;
    padding: 0 14px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #2c3545;
    font-size: 13px;
    cursor: pointer;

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

.account-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 12px;
  border: 1px solid #e5e8ee;
  border-radius: 6px;
  background: #f8fafc;

  .account-strip-label {
    font-size: 12px;
    font-weight: 600;
    color: #6b7280;
  }

  .account-strip-status {
    padding: 2px 8px;
    border-radius: 10px;
    background: #f1f5f9;
    color: #64748b;
    font-size: 11px;

    &.is-logged-in {
      background: #e6f6ee;
      color: #16794c;
    }
  }

  .account-user-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    font-size: 13px;
    font-weight: 600;
    color: #1f2937;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .webdav-btn {
    margin-left: auto;
    flex: none;
    height: 30px;
    padding: 0 10px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #2563eb;
    font-size: 12px;
    cursor: pointer;

    &:hover {
      background: #f0f6ff;
    }
  }
}

.account-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.account-divider {
  margin: 14px 0 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e5e8ee;
  font-size: 13px;
  font-weight: 600;
  color: #4b5563;
}

.account-group-wrap {
  position: relative;
  margin-bottom: 8px;
}

.account-group {
  border: 1px solid #e5e8ee;
  border-radius: 6px;
  padding: 8px 12px;

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-right: 68px;
    font-size: 13px;
    font-weight: 600;
    color: #2c3545;
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .webdav-switch {
    margin: 10px 0;
    font-size: 13px;
  }
}

.account-group-wrap .account-group__more {
  position: absolute;
  top: 8px;
  right: 12px;
  z-index: 1;
  padding: 0;
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.account-grid {
  display: flex;
  gap: 10px;

  .webdav-field {
    flex: 1;
    min-width: 0;
  }
}

.account-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.account-link-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.account-textarea {
  width: 100%;
  min-height: 58px;
  padding: 8px 10px;
  border: 1px solid #d9dce3;
  border-radius: 6px;
  background: #ffffff;
  color: #1f2329;
  font-size: 13px;
  font-family: inherit;
  line-height: 1.5;
  box-sizing: border-box;
  outline: none;
  resize: vertical;

  &:focus {
    border-color: #4f8ef7;
  }
}

.account-inherit-note {
  margin: 0;
  padding: 8px 10px;
  border: 1px dashed #d9dce3;
  border-radius: 6px;
  background: #f8fafc;
  color: #5b6576;
  font-size: 12px;
  line-height: 1.6;
  word-break: normal;
  overflow-wrap: break-word;
}

.account-group__more:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  text-decoration: none;
}

.webdav-select {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #d9dce3;
  border-radius: 6px;
  background: #fff;
  color: #1f2329;
  font-size: 13px;
  outline: none;

  &:focus {
    border-color: #4f8ef7;
  }
}

.worker-url-wrap {
  position: relative;
}

.worker-url-history {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 20;
  max-height: 220px;
  overflow-y: auto;
  padding: 4px;
  border: 1px solid #d9dce3;
  border-radius: 6px;
  background: #ffffff;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.worker-url-history__item {
  display: block;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #1f2329;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &:hover {
    background: #f0f4fb;
  }
}

.worker-url-history__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px 4px;
  border-top: 1px solid #edf0f5;
  color: #8a94a3;
  font-size: 11px;

  button {
    padding: 0;
    border: 0;
    background: transparent;
    color: #2563eb;
    font-size: 11px;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
}

html[data-theme='dark'] {
  .account-card {
    background: #1a1c21;
    border-color: #333842;

    .webdav-btn {
      border-color: #3a4048;
      background: #23272f;
      color: #d5d9e0;

      &:hover {
        background: #2c313b;
      }

      &--primary {
        border-color: #4f8ef7;
        background: #4f8ef7;
        color: #ffffff;

        &:hover {
          background: #3b7be4;
        }
      }
    }
  }

  .account-user-name,
  .account-divider,
  .account-group summary {
    color: #d5d9e0;
  }

  .account-strip {
    border-color: #343a44;
    background: #1e2128;

    .account-strip-label {
      color: #9aa4b4;
    }

    .account-strip-status {
      background: #262a32;
      color: #9aa4b4;

      &.is-logged-in {
        background: #183a2c;
        color: #6ee7b7;
      }
    }

    .webdav-btn {
      border-color: #3a4048;
      color: #8ab4f8;

      &:hover {
        background: #262a32;
      }
    }
  }

  .account-divider,
  .account-group {
    border-color: #333842;
  }

  .webdav-select {
    background: #1e212a;
    border-color: #3a4048;
    color: #e3e6ea;
  }

  .account-link-btn {
    color: #8ab4ff;
  }

  .account-textarea {
    background: #1e212a;
    border-color: #3a4048;
    color: #e3e6ea;
  }

  .account-inherit-note {
    background: #1a1c21;
    border-color: #3a4048;
    color: #9aa3af;
  }

  .worker-url-history {
    border-color: #3a4048;
    background: #23272f;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  }

  .worker-url-history__item {
    color: #d5d9e0;

    &:hover {
      background: #2c313b;
    }
  }

  .worker-url-history__footer {
    border-top-color: #333842;
    color: #8d96a3;
  }
}
</style>
