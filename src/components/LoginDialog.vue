<!-- @format -->

<template>
  <div v-if="visible" class="login-mask" @click.self="close">
    <div class="login-dialog" role="dialog" aria-modal="true" aria-label="登录云端账号">
      <div class="login-header">
        <div class="login-heading">
          <span class="login-logo" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <div>
            <h3 class="login-title">登录云端账号</h3>
            <p class="login-subtitle">登录后可加密同步全部配置，换设备一键恢复</p>
          </div>
        </div>
        <button type="button" class="login-close" aria-label="关闭" @click="close">×</button>
      </div>

      <div class="login-body">
        <div class="login-field">
          <label class="login-label" for="login-worker-url">云端 Worker 地址</label>
          <input
            id="login-worker-url"
            v-model.trim="form.workerUrl"
            type="text"
            placeholder="留空默认使用 https://md.qikaile.eu.org"
            spellcheck="false"
            autocomplete="off"
          />
          <p class="login-hint">留空即使用默认地址 {{ defaultWorkerUrl }}</p>
        </div>

        <template v-if="session">
          <div class="login-account">
            <span class="login-avatar" aria-hidden="true">{{ accountInitial }}</span>
            <div class="login-account-info">
              <span class="login-account-name">{{ accountName }}</span>
              <span class="login-account-badge">{{ accountBadge }}</span>
            </div>
          </div>
          <div class="login-actions">
            <button type="button" class="login-btn login-btn--primary" @click="openSettings">
              管理云端设置
            </button>
            <button type="button" class="login-btn" :disabled="busy" @click="onLogout">
              {{ busy ? '处理中…' : '退出登录' }}
            </button>
          </div>
          <p v-if="message" class="login-message" :class="`is-${messageType}`">{{ message }}</p>
        </template>

        <template v-else>
          <div class="login-tabs" role="tablist" aria-label="登录方式">
            <button
              id="login-tab-email"
              type="button"
              role="tab"
              class="login-tab"
              :class="{ 'is-active': method === 'email' }"
              :aria-selected="method === 'email'"
              aria-controls="login-panel-email"
              @click="method = 'email'"
            >
              邮箱验证码
            </button>
            <button
              id="login-tab-github"
              type="button"
              role="tab"
              class="login-tab"
              :class="{ 'is-active': method === 'github' }"
              :aria-selected="method === 'github'"
              aria-controls="login-panel-github"
              @click="method = 'github'"
            >
              GitHub
            </button>
          </div>

          <div
            v-if="method === 'email'"
            id="login-panel-email"
            role="tabpanel"
            aria-labelledby="login-tab-email"
          >
            <div class="login-field">
              <label class="login-label" for="login-email">邮箱地址</label>
              <input
                id="login-email"
                v-model.trim="emailForm.email"
                type="email"
                placeholder="your@example.com"
                autocomplete="email"
                spellcheck="false"
              />
            </div>
            <div class="login-field">
              <label class="login-label" for="login-code">6 位验证码</label>
              <div class="login-inline">
                <input
                  id="login-code"
                  v-model.trim="emailForm.code"
                  type="text"
                  maxlength="6"
                  inputmode="numeric"
                  placeholder="请输入邮件中的验证码"
                  autocomplete="one-time-code"
                />
                <button
                  type="button"
                  class="login-btn"
                  :disabled="emailSending || emailCountdown > 0"
                  @click="onSendEmailCode"
                >
                  {{
                    emailCountdown > 0
                      ? `${emailCountdown} 秒后重发`
                      : emailSending
                      ? '发送中…'
                      : '发送验证码'
                  }}
                </button>
              </div>
            </div>
            <p class="login-hint">
              验证码 10 分钟内有效；需在 Worker 配置发信服务，可用 EMAIL_ALLOWLIST 限制可登录邮箱。
            </p>
            <button
              type="button"
              class="login-btn login-btn--primary login-btn--block"
              :disabled="emailLoggingIn"
              @click="onEmailLogin"
            >
              {{ emailLoggingIn ? '登录中…' : '使用邮箱验证码登录' }}
            </button>
          </div>

          <div v-else id="login-panel-github" role="tabpanel" aria-labelledby="login-tab-github">
            <p class="login-note">
              通过 GitHub OAuth 授权登录，无需输入密码。需在 Worker 配置 GITHUB_CLIENT_ID 与
              GITHUB_CLIENT_SECRET。
            </p>
            <button
              type="button"
              class="login-btn login-btn--primary login-btn--block"
              :disabled="busy"
              @click="onGithubLogin"
            >
              {{ busy ? '等待授权…' : '使用 GitHub 登录' }}
            </button>
            <p v-if="busy" class="login-hint">
              已打开授权窗口，请在弹出的窗口中完成授权；若未看到窗口，请允许浏览器弹出窗口后重试。
            </p>
          </div>

          <p v-if="message" class="login-message" :class="`is-${messageType}`">{{ message }}</p>
        </template>
      </div>

      <div class="login-footer">
        <button type="button" class="login-link-btn" @click="openSettings">
          管理 Worker 地址与全部云端设置 →
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import {
  applyLocalSettings,
  clearAccountSession,
  collectLocalSettings,
  fetchCloudSettings,
  getAccountSession,
  loginWithGithub,
  logoutAccount,
  rememberWorkerUrl,
  saveAccountConfig,
  sendEmailCode,
  verifyEmailCode
} from '@helper/accountSync'
import { DEFAULT_WORKER_URL } from '@helper/workerUrl'

export default {
  name: 'LoginDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      defaultWorkerUrl: DEFAULT_WORKER_URL,
      form: { workerUrl: DEFAULT_WORKER_URL },
      session: getAccountSession(),
      method: 'email',
      emailForm: { email: '', code: '' },
      emailSending: false,
      emailLoggingIn: false,
      emailCountdown: 0,
      emailTimer: 0,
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
      const user = this.session && this.session.user
      return user && user.provider === 'email' ? '已登录邮箱' : '已登录 GitHub'
    },
    accountInitial() {
      return this.accountName.slice(0, 1).toUpperCase()
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.reload()
        document.addEventListener('keydown', this.onKeydown)
      } else {
        document.removeEventListener('keydown', this.onKeydown)
      }
    }
  },

  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown)
    clearInterval(this.emailTimer)
  },

  methods: {
    onKeydown(event) {
      if (event.key === 'Escape') this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
    openSettings() {
      this.close()
      this.$emit('open-settings')
    },
    reload() {
      this.form.workerUrl = DEFAULT_WORKER_URL
      this.session = getAccountSession()
      this.emailForm = { email: '', code: '' }
      this.method = 'email'
      this.message = ''
      this.messageType = 'success'
    },
    workerBase() {
      return (
        String(this.form.workerUrl || '')
          .trim()
          .replace(/\/+$/, '') || DEFAULT_WORKER_URL
      )
    },
    validateWorker() {
      const url = String(this.form.workerUrl || '').trim()
      if (!url) return ''
      if (!/^https?:\/\//i.test(url)) return 'Worker 地址需以 http:// 或 https:// 开头'
      return ''
    },
    async onSendEmailCode() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      const email = String(this.emailForm.email || '')
        .trim()
        .toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.message = '请输入有效的邮箱地址'
        this.messageType = 'error'
        return
      }
      this.emailSending = true
      this.message = ''
      try {
        await sendEmailCode({ workerUrl: this.workerBase() }, email)
        clearInterval(this.emailTimer)
        this.emailCountdown = 60
        this.emailTimer = setInterval(() => {
          this.emailCountdown -= 1
          if (this.emailCountdown <= 0) {
            clearInterval(this.emailTimer)
            this.emailCountdown = 0
          }
        }, 1000)
        this.message = `验证码已发送到 ${email}，10 分钟内有效`
        this.messageType = 'success'
      } catch (e) {
        this.message = '发送失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.emailSending = false
      }
    },
    async onEmailLogin() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      const email = String(this.emailForm.email || '')
        .trim()
        .toLowerCase()
      const code = String(this.emailForm.code || '').trim()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.message = '请输入有效的邮箱地址'
        this.messageType = 'error'
        return
      }
      if (!/^\d{6}$/.test(code)) {
        this.message = '请输入 6 位数字验证码'
        this.messageType = 'error'
        return
      }
      const base = this.workerBase()
      this.emailLoggingIn = true
      this.message = ''
      try {
        const session = await verifyEmailCode({ workerUrl: base }, email, code)
        this.emailForm.code = ''
        await this.afterLogin(session, base, '邮箱')
      } catch (e) {
        this.message = '邮箱登录失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.emailLoggingIn = false
      }
    },
    async onGithubLogin() {
      const invalid = this.validateWorker()
      if (invalid) {
        this.message = invalid
        this.messageType = 'error'
        return
      }
      const base = this.workerBase()
      this.busy = true
      this.message = ''
      try {
        const session = await loginWithGithub({ workerUrl: base })
        await this.afterLogin(session, base, 'GitHub')
      } catch (e) {
        this.message = '登录失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    async afterLogin(session, base, providerLabel) {
      saveAccountConfig({ enabled: true, workerUrl: base })
      rememberWorkerUrl(base)
      this.session = session
      this.$emit('login', session)
      const name =
        (session.user && (session.user.name || session.user.login || session.user.email)) || '成功'
      try {
        const cloud = await fetchCloudSettings({ workerUrl: base })
        if (cloud && cloud.settings) {
          const local = collectLocalSettings()
          const hasLocal = !!(
            local.webdav.username ||
            local.webdav.password ||
            local.picgo.githubToken ||
            local.cfAi.apiToken ||
            local.deepl.apiKey
          )
          if (!hasLocal) {
            applyLocalSettings(cloud.settings)
            this.$emit('settings-changed', collectLocalSettings())
            this.message = `已通过${providerLabel}登录：${name}，并已自动从云端恢复全部设置`
          } else {
            this.message = `已通过${providerLabel}登录：${name}。云端已有备份，可在「管理云端设置」中恢复或上传`
          }
        } else {
          this.message = `已通过${providerLabel}登录：${name}。云端暂无备份，可在「管理云端设置」中上传`
        }
      } catch (e) {
        this.message = `已通过${providerLabel}登录：${name}，但读取云端备份失败：${(e &&
          e.message) ||
          '未知错误'}`
      }
      this.messageType = 'success'
    },
    async onLogout() {
      this.busy = true
      this.message = ''
      try {
        await logoutAccount({ workerUrl: this.workerBase() })
      } finally {
        clearAccountSession()
        this.session = null
        this.busy = false
        this.message = '已退出登录，本机设置已保留'
        this.messageType = 'success'
        this.$emit('logout')
      }
    }
  }
}
</script>

<style lang="less">
.login-mask {
  position: fixed;
  inset: 0;
  z-index: 3100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
}

.login-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 440px;
  max-height: calc(100vh - 40px);
  overflow: hidden;
  border: 1px solid #e2e5ea;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 20px 56px rgba(15, 23, 42, 0.18);
  color: #1f2937;
  text-align: left;
}

.login-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex: none;
  padding: 20px 22px 12px;
}

.login-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}

.login-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 10px;
  background: #e7f0ff;
  color: #2563eb;

  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
}

.login-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #1f2937;
}

.login-subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  color: #64748b;
}

.login-close {
  width: 30px;
  height: 30px;
  flex: none;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #6b7280;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: #f1f5f9;
    color: #1f2937;
  }
}

.login-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 22px 12px;
}

.login-field {
  margin-bottom: 14px;
}

.login-label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
}

.login-body input[type='text'],
.login-body input[type='email'] {
  width: 100%;
  height: 38px;
  padding: 0 11px;
  border: 1px solid #d7dbe0;
  border-radius: 6px;
  background: #ffffff;
  color: #1f2937;
  font-size: 13px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;

  &:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
  }

  &::placeholder {
    color: #94a3b8;
  }
}

.login-inline {
  display: flex;
  gap: 8px;

  input {
    flex: 1 1 auto;
    min-width: 0;
  }

  .login-btn {
    flex: none;
    white-space: nowrap;
  }
}

.login-hint,
.login-note {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #64748b;
}

.login-note {
  margin: 0 0 16px;
}

.login-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  padding: 4px;
  border-radius: 8px;
  background: #f1f5f9;
}

.login-tab {
  flex: 1 1 0;
  height: 34px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    color: #1f2937;
  }

  &.is-active {
    background: #ffffff;
    color: #2563eb;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
  }
}

.login-btn {
  height: 38px;
  padding: 0 14px;
  border: 1px solid #d7dbe0;
  border-radius: 6px;
  background: #ffffff;
  color: #2c3545;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover:not(:disabled) {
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

    &:hover:not(:disabled) {
      background: #1d4ed8;
    }
  }

  &--block {
    width: 100%;
    margin-top: 12px;
  }
}

.login-account {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  margin-bottom: 14px;
  border: 1px solid #e2e5ea;
  border-radius: 8px;
  background: #f8fafc;
}

.login-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  background: #2563eb;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
}

.login-account-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.login-account-name {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.login-account-badge {
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 10px;
  background: #e6f6ee;
  color: #16794c;
  font-size: 11px;
}

.login-actions {
  display: flex;
  gap: 8px;

  .login-btn {
    flex: 1 1 0;
  }
}

.login-message {
  margin: 12px 0 0;
  padding: 9px 11px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.6;

  &.is-success {
    background: #ecfdf5;
    color: #166534;
  }

  &.is-error {
    background: #fef2f2;
    color: #b91c1c;
  }
}

.login-footer {
  display: flex;
  justify-content: center;
  flex: none;
  padding: 10px 22px 16px;
  border-top: 1px solid #eef0f3;
}

.login-link-btn {
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

html[data-theme='dark'] .login-mask {
  background: rgba(0, 0, 0, 0.6);
}

html[data-theme='dark'] .login-dialog {
  border-color: #343a44;
  background: #1a1c21;
  color: #e3e6ea;
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.55);
}

html[data-theme='dark'] .login-title {
  color: #e8ebef;
}

html[data-theme='dark'] .login-subtitle,
html[data-theme='dark'] .login-hint,
html[data-theme='dark'] .login-note {
  color: #9aa4b4;
}

html[data-theme='dark'] .login-logo {
  background: #1f2c40;
  color: #8ab4f8;
}

html[data-theme='dark'] .login-close {
  color: #9aa3af;

  &:hover {
    background: #262a32;
    color: #e8ebef;
  }
}

html[data-theme='dark'] .login-label {
  color: #c4cbd5;
}

html[data-theme='dark'] .login-body input[type='text'],
html[data-theme='dark'] .login-body input[type='email'] {
  border-color: #3a4048;
  background: #1e212a;
  color: #e3e6ea;

  &:focus {
    border-color: #6fa8f5;
    box-shadow: 0 0 0 3px rgba(111, 168, 245, 0.16);
  }

  &::placeholder {
    color: #6f7885;
  }
}

html[data-theme='dark'] .login-tabs {
  background: #22252b;
}

html[data-theme='dark'] .login-tab {
  color: #9aa4b4;

  &:hover {
    color: #e3e6ea;
  }

  &.is-active {
    background: #2f3540;
    color: #8ab4f8;
  }
}

html[data-theme='dark'] .login-btn {
  border-color: #3a4048;
  background: #252932;
  color: #d5d9e0;

  &:hover:not(:disabled) {
    background: #2d323c;
  }

  &--primary {
    border-color: #4f8ef7;
    background: #4f8ef7;
    color: #ffffff;

    &:hover:not(:disabled) {
      background: #3b7be4;
    }
  }
}

html[data-theme='dark'] .login-account {
  border-color: #343a44;
  background: #1e2128;
}

html[data-theme='dark'] .login-account-name {
  color: #e8ebef;
}

html[data-theme='dark'] .login-account-badge {
  background: #183a2c;
  color: #6ee7b7;
}

html[data-theme='dark'] .login-message.is-success {
  background: #143026;
  color: #6ee7b7;
}

html[data-theme='dark'] .login-message.is-error {
  background: #3a1f24;
  color: #fca5a5;
}

html[data-theme='dark'] .login-footer {
  border-top-color: #2c3038;
}

html[data-theme='dark'] .login-link-btn {
  color: #8ab4f8;
}
</style>
