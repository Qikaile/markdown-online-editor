<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div
      class="webdav-dialog ai-image-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="AI 生图"
    >
      <div class="webdav-header">
        <h3 class="webdav-title">AI 生图 · FLUX.2 klein 4B</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <p v-if="!ready" class="webdav-message is-error">
          尚未配置 Workers AI 凭证，请先点击下方按钮填写 Cloudflare Account ID 与 API Token。
        </p>

        <div class="ai-image-presets">
          <button
            v-for="item in presets"
            :key="item.key"
            type="button"
            class="ai-image-preset"
            :class="{ 'is-active': form.preset === item.key }"
            @click="pickPreset(item.key)"
          >
            {{ item.label }}
          </button>
        </div>

        <div class="webdav-field">
          <label class="webdav-label" for="ai-image-prompt">画面描述（支持中文，英文提示词更稳定）</label>
          <textarea
            id="ai-image-prompt"
            v-model="form.prompt"
            class="ai-image-textarea"
            rows="3"
            placeholder="例如：清晨的电力巡检站，远处是高压输电塔，扁平插画风格，色彩清爽"
          ></textarea>
        </div>

        <div class="ai-image-row">
          <div class="webdav-field">
            <label class="webdav-label" for="ai-image-style">风格</label>
            <select id="ai-image-style" v-model="form.style" class="ai-image-select">
              <option v-for="item in styles" :key="item.key" :value="item.key">
                {{ item.label }}
              </option>
            </select>
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="ai-image-width">宽度</label>
            <input
              id="ai-image-width"
              v-model.number="form.width"
              type="number"
              min="256"
              max="1920"
              step="64"
              :disabled="form.preset !== 'custom'"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="ai-image-height">高度</label>
            <input
              id="ai-image-height"
              v-model.number="form.height"
              type="number"
              min="256"
              max="1920"
              step="64"
              :disabled="form.preset !== 'custom'"
            />
          </div>
        </div>

        <div class="webdav-field ai-image-seed-row">
          <label class="webdav-label" for="ai-image-seed">随机种子（可选，相同种子可复现画面）</label>
          <input
            id="ai-image-seed"
            v-model.trim="form.seed"
            type="text"
            inputmode="numeric"
            placeholder="留空随机"
            autocomplete="off"
          />
        </div>

        <p v-if="message" class="webdav-message" :class="`is-${messageType}`">{{ message }}</p>

        <div class="ai-image-result">
          <div v-if="busy" class="ai-image-loading">
            <span class="ai-image-spinner" aria-hidden="true"></span>
            正在生成图片，通常需要 10 至 30 秒…
          </div>
          <img v-else-if="result" :src="result.image" alt="AI 生成的图片" class="ai-image-preview" />
          <p v-else class="ai-image-placeholder">生成的图片会显示在这里，确认满意后再插入文档。</p>
        </div>

        <p class="webdav-hint">
          生图由 Workers AI 的 @cf/black-forest-labs/flux-2-klein-4b 提供，消耗每日 10000
          Neurons 免费额度；插入文档时若已启用 PicGo 图床将上传为远程链接，否则以 Base64 内嵌。
        </p>
      </div>
      <div class="webdav-footer">
        <button v-if="!ready" type="button" class="webdav-btn" @click="openSettings">
          前往 AI 设置
        </button>
        <button type="button" class="webdav-btn" :disabled="busy" @click="generate">
          {{ busy ? '生成中…' : result ? '重新生成' : '开始生成' }}
        </button>
        <button
          type="button"
          class="webdav-btn webdav-btn--primary"
          :disabled="!result || busy"
          @click="insert"
        >
          插入文档
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { generateAiImage, isAiRouterReady } from '@helper/aiRouter'

const PRESETS = [
  { key: 'cover', label: '文章封面 16:9', width: 1280, height: 720, suffix: '，适合作为文章封面，主体突出，四周留白' },
  { key: 'avatar', label: '头像 1:1', width: 1024, height: 1024, suffix: '，适合作为头像，主体居中，背景简洁' },
  { key: 'sticker', label: '表情包 1:1', width: 1024, height: 1024, suffix: '，表情包贴纸风格，主体夸张可爱，纯色背景' },
  { key: 'custom', label: '自定义尺寸', width: 1024, height: 1024, suffix: '' }
]

const STYLES = [
  { key: '', label: '不指定', suffix: '' },
  { key: 'flat', label: '扁平插画', suffix: '扁平化矢量插画风格，色块干净，构图简洁' },
  { key: 'cartoon3d', label: '3D 卡通', suffix: '3D 卡通渲染风格，圆润可爱，柔和光照' },
  { key: 'watercolor', label: '水彩手绘', suffix: '水彩手绘风格，笔触自然，色彩通透' },
  { key: 'tech', label: '科技感', suffix: '科技感视觉，冷色调，干净的光影与几何元素' },
  { key: 'line', label: '极简线稿', suffix: '极简线稿风格，单色线条，留白充足' }
]

export default {
  name: 'ImageGenDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      presets: PRESETS,
      styles: STYLES,
      form: {
        preset: 'cover',
        prompt: '',
        style: '',
        width: 1280,
        height: 720,
        seed: ''
      },
      busy: false,
      ready: true,
      result: null,
      message: '',
      messageType: 'success'
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.ready = isAiRouterReady()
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
    openSettings() {
      this.close()
      this.$emit('open-settings')
    },
    pickPreset(key) {
      this.form.preset = key
      const preset = PRESETS.find(item => item.key === key)
      if (preset) {
        this.form.width = preset.width
        this.form.height = preset.height
      }
    },
    buildPrompt() {
      const preset = PRESETS.find(item => item.key === this.form.preset)
      const style = STYLES.find(item => item.key === this.form.style)
      const parts = [String(this.form.prompt || '').trim()]
      if (style && style.suffix) parts.push(style.suffix)
      if (preset && preset.suffix) parts.push(preset.suffix.replace(/^，/, ''))
      return parts.filter(Boolean).join('，')
    },
    async generate() {
      if (this.busy) return
      this.ready = isAiRouterReady()
      if (!this.ready) {
        this.message = '请先在 AI 设置中填写 Cloudflare Account ID 与 API Token'
        this.messageType = 'error'
        return
      }
      const prompt = this.buildPrompt()
      if (!prompt) {
        this.message = '请先填写画面描述'
        this.messageType = 'error'
        return
      }
      this.busy = true
      this.message = ''
      this.messageType = 'success'
      try {
        const seedText = String(this.form.seed || '').trim()
        const data = await generateAiImage({
          prompt,
          width: this.form.width,
          height: this.form.height,
          seed: seedText && /^\d+$/.test(seedText) ? Number(seedText) : undefined
        })
        this.result = data
        this.message = `生成完成，模型：${data.model || 'flux-2-klein-4b'}`
        this.messageType = 'success'
      } catch (e) {
        this.result = null
        this.message = '生图失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.busy = false
      }
    },
    insert() {
      if (!this.result || !this.result.image) return
      this.$emit('insert', {
        image: this.result.image,
        prompt: this.buildPrompt()
      })
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.ai-image-dialog {
  max-width: 640px;
}

.ai-image-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.ai-image-preset {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #d7dbe0;
  border-radius: 15px;
  background: #ffffff;
  color: #4b5563;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;

  &:hover {
    border-color: #2563eb;
    color: #2563eb;
  }

  &.is-active {
    border-color: #2563eb;
    background: #eef4ff;
    color: #1d4ed8;
    font-weight: 600;
  }
}

.ai-image-dialog .webdav-body {
  .ai-image-textarea,
  .ai-image-select {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #1f2937;
    font-size: 14px;
    font-family: inherit;
    outline: none;

    &:focus {
      border-color: #2563eb;
    }
  }

  .ai-image-textarea {
    resize: vertical;
    line-height: 1.6;
  }

  .ai-image-row {
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr;
    gap: 10px;
  }

  .ai-image-seed-row {
    max-width: 220px;
  }
}

.ai-image-result {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  margin-top: 6px;
  padding: 12px;
  border: 1px dashed #d7dbe0;
  border-radius: 6px;
  background: #f8fafc;
}

.ai-image-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
  font-size: 13px;
}

.ai-image-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid #cbd5e1;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: ai-image-spin 0.8s linear infinite;
}

@keyframes ai-image-spin {
  to {
    transform: rotate(360deg);
  }
}

.ai-image-preview {
  display: block;
  max-width: 100%;
  max-height: 320px;
  border-radius: 4px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);
}

.ai-image-placeholder {
  margin: 0;
  color: #94a3b8;
  font-size: 13px;
}

html[data-theme='dark'] .ai-image-preset {
  border-color: #3a4048;
  background: #252932;
  color: #d5d9e0;

  &.is-active {
    border-color: #4f8ef7;
    background: #1f2c40;
    color: #b8d4ff;
  }
}

html[data-theme='dark'] .ai-image-dialog .webdav-body {
  .ai-image-textarea,
  .ai-image-select {
    border-color: #3a4048;
    background: #1e212a;
    color: #e3e6ea;
  }
}

html[data-theme='dark'] .ai-image-result {
  border-color: #3a4048;
  background: #1e2128;
}

html[data-theme='dark'] .ai-image-placeholder {
  color: #7c8594;
}
</style>
