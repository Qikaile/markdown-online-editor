<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div class="webdav-dialog ai-gateway-dialog" role="dialog" aria-modal="true" aria-label="AI 设置">
      <div class="webdav-header">
        <h3 class="webdav-title">AI 设置 · Gateway 统一路由</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <label class="webdav-switch">
          <input v-model="form.enabled" type="checkbox" />
          <span>启用 AI 能力（写作助手、精翻、生图、语音转写）</span>
        </label>

        <div class="webdav-field">
          <label class="webdav-label" for="cfai-field-1">Worker 地址（可选，留空继承云端 Worker 地址）</label>
          <input
            id="cfai-field-1"
            v-model.trim="form.workerUrl"
            type="text"
            placeholder="留空默认使用「账号与云端设置」里的云端 Worker 地址"
            spellcheck="false"
            autocomplete="off"
          />
        </div>

        <div class="ai-settings-section">Cloudflare 与 AI Gateway 凭证</div>
        <div class="webdav-field">
          <label class="webdav-label" for="cfai-field-3">Cloudflare Account ID</label>
          <input
            id="cfai-field-3"
            v-model.trim="form.accountId"
            type="text"
            placeholder="留空则使用 Worker 环境变量 CF_ACCOUNT_ID"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-field">
          <div class="webdav-label-row">
            <label class="webdav-label" for="cfai-field-4">Cloudflare API Token（Workers AI Read）</label>
            <button type="button" class="webdav-token-toggle" @click="showCfToken = !showCfToken">
              {{ showCfToken ? '隐藏' : '显示' }}
            </button>
          </div>
          <input
            id="cfai-field-4"
            v-model.trim="form.cfApiToken"
            :type="showCfToken ? 'text' : 'password'"
            placeholder="留空则使用 Worker 环境变量 CF_API_TOKEN"
            spellcheck="false"
            autocomplete="new-password"
          />
        </div>
        <div class="ai-settings-row">
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-5">AI Gateway 名称</label>
            <input
              id="cfai-field-5"
              v-model.trim="form.gatewayId"
              type="text"
              placeholder="例如 default"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <div class="webdav-label-row">
              <label class="webdav-label" for="cfai-field-6">Gateway 认证 Token（可选）</label>
              <button
                type="button"
                class="webdav-token-toggle"
                @click="showGatewayToken = !showGatewayToken"
              >
                {{ showGatewayToken ? '隐藏' : '显示' }}
              </button>
            </div>
            <input
              id="cfai-field-6"
              v-model.trim="form.gatewayToken"
              :type="showGatewayToken ? 'text' : 'password'"
              placeholder="网关未开启认证时留空"
              spellcheck="false"
              autocomplete="new-password"
            />
          </div>
        </div>
        <div class="ai-settings-row">
          <div class="webdav-field">
            <div class="webdav-label-row">
              <label class="webdav-label" for="cfai-field-7">Gemini API Key（可选）</label>
              <button type="button" class="webdav-token-toggle" @click="showGeminiKey = !showGeminiKey">
                {{ showGeminiKey ? '隐藏' : '显示' }}
              </button>
            </div>
            <input
              id="cfai-field-7"
              v-model.trim="form.geminiApiKey"
              :type="showGeminiKey ? 'text' : 'password'"
              placeholder="留空则全部任务走 Workers AI"
              spellcheck="false"
              autocomplete="new-password"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-8">Gemini 模型</label>
            <input
              id="cfai-field-8"
              v-model.trim="form.geminiModel"
              type="text"
              placeholder="gemini-3.5-flash-lite"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
        </div>

        <div class="ai-settings-section">Workers AI 模型映射</div>
        <div class="ai-settings-row">
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-9">快速模型（Llama 3.1 8B）</label>
            <input
              id="cfai-field-9"
              v-model.trim="form.models.fast"
              type="text"
              placeholder="@cf/meta/llama-3.1-8b-instruct-fast"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-10">推理模型（Llama 3.1 70B）</label>
            <input
              id="cfai-field-10"
              v-model.trim="form.models.reasoning"
              type="text"
              placeholder="@cf/meta/llama-3.3-70b-instruct-fp8-fast"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
        </div>
        <div class="ai-settings-row">
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-11">长文档模型（Mistral 7B v0.2）</label>
            <input
              id="cfai-field-11"
              v-model.trim="form.models.longdoc"
              type="text"
              placeholder="@cf/mistral/mistral-7b-instruct-v0.2-lora"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-12">生图模型（FLUX.2 klein 4B）</label>
            <input
              id="cfai-field-12"
              v-model.trim="form.models.image"
              type="text"
              placeholder="@cf/black-forest-labs/flux-2-klein-4b"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
        </div>
        <div class="ai-settings-row">
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-13">语音转写模型（Whisper）</label>
            <input
              id="cfai-field-13"
              v-model.trim="form.models.asr"
              type="text"
              placeholder="@cf/openai/whisper-large-v3-turbo"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="cfai-field-14">语音兜底模型</label>
            <input
              id="cfai-field-14"
              v-model.trim="form.models.asrFallback"
              type="text"
              placeholder="@cf/openai/whisper"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
        </div>

        <div class="ai-settings-section">路由策略</div>
        <ul class="ai-route-list">
          <li v-for="item in routeOverview" :key="item.scene">
            <span class="ai-route-scene">{{ item.scene }}</span>
            <span class="ai-route-target">{{ item.route }}</span>
          </li>
        </ul>

        <p class="webdav-hint">
          所有请求经云端 Worker 的 /ai/route、/ai/image、/ai/transcribe 转发到 Cloudflare AI
          Gateway：短、快、多的任务（标题、润色、续写）走 Workers AI；长、难、少的任务（全文摘要、整段重构、会议纪要、多语种精翻）走
          Gemini；任一通道失败自动切换到备用模型。API Token 需勾选 Workers AI: Read（经网关调用还需
          AI Gateway Run）；Gemini Key 可选，留空时全部任务由 Workers AI 承担。模型 ID 已按现役型号预填，可手动覆盖。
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
import { getCfAiConfig, saveCfAiConfig } from '@helper/cfAi'
import { getGeminiChatConfig, saveGeminiChatConfig } from '@helper/geminiChat'
import { validateWorkerUrlField } from '@helper/workerUrl'
import {
  AI_ROUTE_OVERVIEW,
  getAiRouterConfig,
  saveAiRouterConfig,
  testAiRouter
} from '@helper/aiRouter'

export default {
  name: 'CfAiDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      form: this.buildForm(),
      routeOverview: AI_ROUTE_OVERVIEW,
      showCfToken: false,
      showGatewayToken: false,
      showGeminiKey: false,
      testing: false,
      message: '',
      messageType: 'success'
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.form = this.buildForm()
        this.showCfToken = false
        this.showGatewayToken = false
        this.showGeminiKey = false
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
    buildForm() {
      const router = getAiRouterConfig()
      const cf = getCfAiConfig()
      return {
        enabled: router.enabled,
        workerUrl: cf.workerUrl || '',
        accountId: router.accountId,
        cfApiToken: router.cfApiToken,
        gatewayId: router.gatewayId,
        gatewayToken: router.gatewayToken,
        geminiApiKey: router.geminiApiKey,
        geminiModel: router.geminiModel,
        models: Object.assign({}, router.models)
      }
    },
    onKeydown(event) {
      if (event.key === 'Escape') this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
    validate() {
      const urlError = validateWorkerUrlField(this.form.workerUrl)
      if (urlError) return urlError
      if (this.form.enabled) {
        if (!this.form.accountId) return '请填写 Cloudflare Account ID'
        if (!this.form.cfApiToken) return '请填写 Cloudflare API Token（Workers AI Read）'
      }
      return ''
    },
    persist() {
      const cfConfig = saveCfAiConfig({
        enabled: !!this.form.enabled,
        workerUrl: this.form.workerUrl,
        model: this.form.models.fast,
        accountId: this.form.accountId,
        apiToken: this.form.cfApiToken
      })
      const gemini = getGeminiChatConfig()
      saveGeminiChatConfig(
        Object.assign({}, gemini, {
          enabled: true,
          workerUrl: '',
          accountId: this.form.accountId,
          gatewayId: this.form.gatewayId,
          apiKey: this.form.geminiApiKey,
          gatewayToken: this.form.gatewayToken,
          model: this.form.geminiModel
        })
      )
      saveAiRouterConfig({
        enabled: !!this.form.enabled,
        models: Object.assign({}, this.form.models)
      })
      return cfConfig
    },
    async onTest() {
      const error = this.validate()
      if (error) {
        this.message = error
        this.messageType = 'error'
        return
      }
      if (!this.form.enabled) {
        this.message = '请先勾选启用 AI 能力再测试'
        this.messageType = 'error'
        return
      }
      this.testing = true
      this.message = ''
      try {
        // 测试前先把当前表单写入本地，runAiTask 读取的始终是已保存配置
        this.persist()
        const result = await testAiRouter()
        const name =
          result.provider === 'gemini'
            ? 'Gemini'
            : result.provider === 'workers-ai'
            ? 'Workers AI'
            : result.provider || 'AI'
        const fallback = result.fallback ? '（兜底）' : ''
        this.message = `连接成功，${name}${fallback} / ${result.model} 回复：${result.text.slice(
          0,
          60
        )}`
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
      const config = this.persist()
      this.$emit('saved', config)
      this.close()
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.ai-gateway-dialog {
  max-width: 620px;
}

.ai-settings-section {
  margin: 16px 0 10px;
  padding-top: 12px;
  border-top: 1px solid #e8ebf0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #1d4ed8;
}

.ai-settings-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.webdav-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.webdav-token-toggle {
  padding: 0;
  border: 0;
  background: transparent;
  color: #1d6b59;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.ai-route-list {
  margin: 0 0 10px;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    border-bottom: 1px dashed #e5e9f0;
    font-size: 12px;
    line-height: 1.5;

    &:last-child {
      border-bottom: 0;
    }
  }
}

.ai-route-scene {
  color: #374151;
}

.ai-route-target {
  flex: none;
  max-width: 55%;
  text-align: right;
  color: #1d4ed8;
}

html[data-theme='dark'] .webdav-token-toggle,
html[data-theme='dark'] .ai-settings-section,
html[data-theme='dark'] .ai-route-target {
  color: #5ec8b0;
}

html[data-theme='dark'] .ai-settings-section {
  border-top-color: #2c3038;
}

html[data-theme='dark'] .ai-route-list li {
  border-bottom-color: #2c3038;
}

html[data-theme='dark'] .ai-route-scene {
  color: #d5d9e0;
}

@media (max-width: 560px) {
  .ai-settings-row {
    grid-template-columns: 1fr;
  }
}
</style>
