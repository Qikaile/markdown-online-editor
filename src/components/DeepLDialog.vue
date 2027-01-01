<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div class="webdav-dialog" role="dialog" aria-modal="true" aria-label="DeepL 翻译设置">
      <div class="webdav-header">
        <h3 class="webdav-title">DeepL 翻译设置</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <label class="webdav-switch">
          <input v-model="form.enabled" type="checkbox" />
          <span>启用 DeepL 翻译（默认引擎，优先于 AI 精翻）</span>
        </label>
        <div class="webdav-field">
          <label class="webdav-label" for="deepl-field-1">Worker 地址（可选，留空继承云端 Worker 地址）</label>
          <input
            id="deepl-field-1"
            v-model.trim="form.workerUrl"
            type="text"
            placeholder="留空默认使用「账号与云端设置」里的云端 Worker 地址"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="deepl-field-2">DeepL API Key（留空使用 Worker 环境变量）</label>
          <input
            id="deepl-field-2"
            v-model.trim="form.apiKey"
            type="password"
            placeholder="留空时使用 Worker 环境变量 DEEPL_API_KEY"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-row">
          <div class="webdav-field">
            <label class="webdav-label" for="deepl-field-3">接口类型</label>
            <select id="deepl-field-3" v-model="form.plan" class="webdav-select">
              <option value="free">DeepL API Free</option>
              <option value="pro">DeepL API Pro</option>
            </select>
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="deepl-field-4">源语言</label>
            <select id="deepl-field-4" v-model="form.sourceLang" class="webdav-select">
              <option value="auto">自动检测</option>
              <option v-for="lang in deeplLangs" :key="'s-' + lang.code" :value="lang.code">
                {{ lang.label }}
              </option>
            </select>
          </div>
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="deepl-field-5">目标语言</label>
          <select id="deepl-field-5" v-model="form.targetLang" class="webdav-select">
            <option v-for="lang in deeplLangs" :key="'t-' + lang.code" :value="lang.code">
              {{ lang.label }}
            </option>
          </select>
        </div>
        <p class="webdav-hint">
          翻译引擎固定为 DeepL 优先：已启用时先走 DeepL，不可用或未启用时自动回退 AI
          精翻（Gemini 为主，Workers AI 兜底）。API Key 留空时由 Worker 环境变量 DEEPL_API_KEY
          提供。DeepL 官方接口不允许浏览器直接跨域，翻译请求会经云端 Worker 的 /deepl/translate
          转发，API Key 仅保存在当前浏览器本地，并随账号登录加密同步。Worker 脚本见
          cloudflare-worker/picgo-upload.js，与图床、TinyPNG、AI 写作共用同一个部署。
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
import { DEEPL_LANGS, getDeeplConfig, saveDeeplConfig, testDeepl } from '@helper/deepl'
import { validateWorkerUrlField } from '@helper/workerUrl'

export default {
  name: 'DeepLDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      form: getDeeplConfig(),
      deeplLangs: DEEPL_LANGS,
      testing: false,
      message: '',
      messageType: 'success'
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.form = getDeeplConfig()
        this.message = ''
        this.messageType = 'success'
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
      const workerError = validateWorkerUrlField(this.form.workerUrl)
      if (workerError) return workerError
      return ''
    },
    async onTest() {
      const error = this.validate()
      if (error) {
        this.message = error
        this.messageType = 'error'
        return
      }
      this.testing = true
      this.message = ''
      try {
        const result = await testDeepl(this.form)
        this.message = `连接成功，翻译结果：${result.slice(0, 80)}`
        this.messageType = 'success'
      } catch (e) {
        this.message = '测试失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.testing = false
      }
    },
    onSave() {
      const error = this.validate()
      if (error) {
        this.message = error
        this.messageType = 'error'
        return
      }
      const config = saveDeeplConfig(this.form)
      this.$emit('saved', config)
      this.close()
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.webdav-row {
  display: flex;
  gap: 12px;

  .webdav-field {
    flex: 1;
    min-width: 0;
  }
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
html[data-theme='dark'] .webdav-select {
  background: #1e212a;
  border-color: #3a4048;
  color: #e3e6ea;

  &:focus {
    border-color: #4f8ef7;
  }
}
</style>
