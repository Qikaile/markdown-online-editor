<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div
      class="webdav-dialog ai-voice-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="语音转文字"
    >
      <div class="webdav-header">
        <h3 class="webdav-title">智能会议 · 录音转写与会议纪要</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <p v-if="!ready" class="webdav-message is-error">
          尚未配置 Workers AI 凭证，请先填写 Cloudflare Account ID 与 API Token。
        </p>

        <div class="ai-voice-modes" role="tablist" aria-label="智能会议模式">
          <button
            v-for="item in modeOptions"
            :key="item.value"
            type="button"
            role="tab"
            class="ai-voice-mode"
            :class="{ 'is-active': mode === item.value }"
            :aria-selected="mode === item.value"
            :disabled="recording || busy"
            @click="switchMode(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
        <p class="webdav-hint ai-voice-mode-hint">{{ modeHint }}</p>

        <div class="ai-voice-tabs">
          <button
            type="button"
            class="ai-voice-tab"
            :class="{ 'is-active': tab === 'record' }"
            :disabled="recording || busy"
            @click="tab = 'record'"
          >
            直接录音
          </button>
          <button
            type="button"
            class="ai-voice-tab"
            :class="{ 'is-active': tab === 'upload' }"
            :disabled="recording || busy"
            @click="tab = 'upload'"
          >
            上传音频
          </button>
        </div>

        <template v-if="tab === 'record'">
          <div class="ai-voice-recorder">
            <button
              type="button"
              class="ai-voice-record-btn"
              :class="{ 'is-recording': recording }"
              :disabled="busy"
              @click="recording ? stopRecord() : startRecord()"
            >
              <span class="ai-voice-dot" aria-hidden="true"></span>
              {{ recording ? '停止并转写' : '开始录音' }}
            </button>
            <span class="ai-voice-timer">{{ timerText }}</span>
          </div>
          <p class="webdav-hint">
            浏览器会请求麦克风权限，录音通过 Workers AI Whisper 转写；单段建议不超过 5
            分钟，长会议可分段录制后分别转写再合并纪要。
          </p>
        </template>

        <template v-else>
          <div class="webdav-field">
            <label class="webdav-label" for="ai-voice-file">选择音频文件（mp3 / wav / m4a / webm / ogg）</label>
            <input
              id="ai-voice-file"
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg,.flac"
              :disabled="busy || recording"
              @change="onFileChange"
            />
          </div>
          <p class="webdav-hint">
            单个音频不超过 12MB，适合会议录音、访谈、备忘录等已有音频的一键转写。
          </p>
        </template>

        <div class="webdav-field ai-voice-lang-row">
          <label class="webdav-label" for="ai-voice-lang">识别语言</label>
          <select id="ai-voice-lang" v-model="language" class="ai-voice-select" :disabled="busy">
            <option value="auto">自动检测</option>
            <option value="zh">中文</option>
            <option value="en">英语</option>
            <option value="ja">日语</option>
            <option value="ko">韩语</option>
          </select>
        </div>

        <p v-if="message" class="webdav-message" :class="`is-${messageType}`">{{ message }}</p>

        <div v-if="busy" class="ai-voice-loading">
          <span class="ai-voice-spinner" aria-hidden="true"></span>
          正在转写音频，请稍候…
        </div>

        <div v-if="transcript" class="ai-voice-block">
          <div class="ai-voice-block-head">
            <span>转写文本（可手动修正）</span>
            <div class="ai-voice-block-actions">
              <button type="button" class="ai-voice-link" :disabled="busy" @click="insertTranscript">
                插入正文
              </button>
              <button
                v-if="mode === 'minutes'"
                type="button"
                class="ai-voice-link"
                :disabled="busy"
                @click="makeMinutes"
              >
                {{ minutes ? '重新生成纪要' : '生成会议纪要' }}
              </button>
            </div>
          </div>
          <textarea
            v-model="transcript"
            class="ai-voice-textarea"
            rows="5"
            placeholder="转写结果"
          ></textarea>
        </div>

        <div v-if="mode === 'minutes' && minutes" class="ai-voice-block">
          <div class="ai-voice-block-head">
            <span>会议纪要{{ minutesProvider ? `（${minutesProvider}）` : '' }}</span>
            <div class="ai-voice-block-actions">
              <button type="button" class="ai-voice-link" @click="insertMinutes">插入纪要</button>
            </div>
          </div>
          <textarea v-model="minutes" class="ai-voice-textarea" rows="7"></textarea>
        </div>

        <p class="webdav-hint">
          语音转写由 Workers AI Whisper large-v3-turbo 完成，偶发失败会自动回退基础版 Whisper；会议纪要由
          AI Gateway 统一路由，优先 Gemini，不可用时自动切换 Workers AI。录音单段建议不超过 5
          分钟，长会议可分段录制后分别转写再合并纪要。
        </p>
      </div>
      <div class="webdav-footer">
        <button v-if="!ready" type="button" class="webdav-btn" @click="openSettings">
          前往 AI 设置
        </button>
        <button type="button" class="webdav-btn" :disabled="busy || recording" @click="close">
          关闭
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { blobToDataUrl, isAiRouterReady, runAiTask, transcribeAiAudio } from '@helper/aiRouter'

export default {
  name: 'VoiceDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      tab: 'record',
      mode: 'transcribe',
      modeOptions: [
        { value: 'transcribe', label: '语音转写' },
        { value: 'minutes', label: '会议纪要' }
      ],
      language: 'auto',
      ready: true,
      recording: false,
      busy: false,
      elapsed: 0,
      timer: 0,
      startedAt: 0,
      chunks: [],
      recorder: null,
      stream: null,
      transcript: '',
      minutes: '',
      minutesProvider: '',
      message: '',
      messageType: 'success'
    }
  },

  computed: {
    timerText() {
      const total = Math.floor(this.elapsed / 1000)
      const mm = String(Math.floor(total / 60)).padStart(2, '0')
      const ss = String(total % 60).padStart(2, '0')
      return `${mm}:${ss}`
    },
    modeHint() {
      if (this.mode === 'minutes') {
        return '会议纪要模式：录音或上传音频后自动转写并生成纪要，无需再点按钮；转写文本可先修正再重新生成。'
      }
      return '语音转写模式：录音或上传音频后转写为文字，可手动修正后插入正文。'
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
        this.stopTimer()
        this.releaseStream()
        document.removeEventListener('keydown', this.onKeydown)
      }
    }
  },

  beforeDestroy() {
    this.stopTimer()
    this.releaseStream()
    document.removeEventListener('keydown', this.onKeydown)
  },

  methods: {
    onKeydown(event) {
      if (event.key === 'Escape' && !this.recording && !this.busy) this.close()
    },
    close() {
      if (this.recording) this.stopRecord(false)
      this.$emit('update:visible', false)
    },
    async switchMode(next) {
      if (this.busy || this.recording || this.mode === next) return
      this.mode = next
      this.setMessage('success', '')
      // 切到会议纪要时，如果已有转写文本但还没生成纪要，直接补生成，避免看起来和语音转写没区别
      if (next === 'minutes' && String(this.transcript || '').trim() && !this.minutes) {
        await this.makeMinutes()
      }
    },
    openSettings() {
      this.close()
      this.$emit('open-settings')
    },
    setMessage(type, text) {
      this.messageType = type
      this.message = text
    },
    stopTimer() {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = 0
      }
    },
    releaseStream() {
      if (this.stream && typeof this.stream.getTracks === 'function') {
        this.stream.getTracks().forEach(track => track.stop())
      }
      this.stream = null
      this.recorder = null
    },
    pickMimeType() {
      if (typeof MediaRecorder === 'undefined') return ''
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4'
      ]
      return (
        candidates.find(type => {
          try {
            return MediaRecorder.isTypeSupported(type)
          } catch (e) {
            return false
          }
        }) || ''
      )
    },
    async startRecord() {
      if (this.recording || this.busy) return
      this.ready = isAiRouterReady()
      if (!this.ready) {
        this.setMessage('error', '请先在 AI 设置中填写 Cloudflare Account ID 与 API Token')
        return
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.setMessage('error', '当前浏览器不支持麦克风录音，请改用 Chrome / Edge 或上传音频文件')
        return
      }
      if (typeof MediaRecorder === 'undefined') {
        this.setMessage('error', '当前浏览器不支持 MediaRecorder，请先上传已有音频文件')
        return
      }
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch (e) {
        this.setMessage('error', '无法访问麦克风，请检查浏览器权限设置')
        return
      }
      const mimeType = this.pickMimeType()
      try {
        this.recorder = mimeType
          ? new MediaRecorder(this.stream, { mimeType })
          : new MediaRecorder(this.stream)
      } catch (e) {
        this.releaseStream()
        this.setMessage('error', '初始化录音器失败：' + ((e && e.message) || '未知错误'))
        return
      }
      this.chunks = []
      this.transcript = ''
      this.minutes = ''
      this.setMessage('success', '')
      this.recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) this.chunks.push(event.data)
      }
      this.recorder.onstop = () => {
        const blob = new Blob(this.chunks, {
          type: (this.recorder && this.recorder.mimeType) || 'audio/webm'
        })
        const shouldTranscribe = this.pendingTranscribe !== false
        this.pendingTranscribe = true
        this.recording = false
        this.stopTimer()
        this.releaseStream()
        if (shouldTranscribe) this.transcribeBlob(blob)
      }
      this.recorder.start()
      this.recording = true
      this.startedAt = Date.now()
      this.elapsed = 0
      this.timer = setInterval(() => {
        this.elapsed = Date.now() - this.startedAt
      }, 500)
    },
    stopRecord(transcribe) {
      this.pendingTranscribe = transcribe !== false
      if (this.recorder && this.recorder.state !== 'inactive') {
        try {
          this.recorder.stop()
        } catch (e) {
          this.recording = false
          this.stopTimer()
          this.releaseStream()
        }
      } else {
        this.recording = false
        this.stopTimer()
        this.releaseStream()
      }
    },
    async transcribeBlob(blob) {
      if (!blob || !blob.size) {
        this.setMessage('error', '没有录到有效音频，请重试')
        return
      }
      if (blob.size > 10 * 1024 * 1024) {
        this.setMessage('error', '录音超过 10MB，请分段录制后重试')
        return
      }
      this.busy = true
      try {
        const audio = await blobToDataUrl(blob)
        const result = await transcribeAiAudio({
          audio,
          language: this.language
        })
        this.transcript = result.text
        this.minutes = ''
        this.minutesProvider = ''
        this.setMessage(
          'success',
          `转写完成，模型：${result.model || 'whisper-large-v3-turbo'}`
        )
        // 会议纪要模式：转写完成后直接生成纪要，不再手动点按钮
        if (this.mode === 'minutes') {
          await this.makeMinutes()
        }
      } catch (e) {
        this.setMessage('error', '转写失败：' + ((e && e.message) || '未知错误'))
      } finally {
        this.busy = false
      }
    },
    onFileChange(event) {
      const file = event.target && event.target.files && event.target.files[0]
      if (!file) return
      if (!/^audio\//.test(file.type || '') && !/\.(mp3|wav|m4a|webm|ogg|flac|aac)$/i.test(file.name || '')) {
        this.setMessage('error', '请选择音频文件')
        event.target.value = ''
        return
      }
      if (file.size > 12 * 1024 * 1024) {
        this.setMessage('error', '音频文件超过 12MB，请压缩或分段后重试')
        event.target.value = ''
        return
      }
      this.transcribeBlob(file)
      event.target.value = ''
    },
    insertTranscript() {
      const text = String(this.transcript || '').trim()
      if (!text) return
      this.$emit('insert-text', text)
    },
    async makeMinutes() {
      const source = String(this.transcript || '').trim()
      if (!source) return
      if (!isAiRouterReady()) {
        this.setMessage('error', '请先在 AI 设置中填写 Cloudflare Account ID 与 API Token')
        return
      }
      this.busy = true
      this.setMessage('success', '')
      try {
        const result = await runAiTask('minutes', { text: source })
        this.minutes = result.text
        const name = result.provider === 'gemini' ? 'Gemini' : 'Workers AI'
        this.minutesProvider =
          name + (result.provider === 'workers-ai' && result.fallback ? ' 兜底' : '')
        this.setMessage('success', `会议纪要已生成（${this.minutesProvider}）`)
        if (result.fallback) {
          this.$message({ type: 'info', message: 'Gemini 暂不可用，会议纪要已由 Workers AI 兜底生成' })
        }
      } catch (e) {
        this.setMessage('error', '生成会议纪要失败：' + ((e && e.message) || '未知错误'))
      } finally {
        this.busy = false
      }
    },
    insertMinutes() {
      const text = String(this.minutes || '').trim()
      if (!text) return
      this.$emit('insert-text', text)
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.ai-voice-dialog {
  max-width: 600px;
}

.ai-voice-modes {
  display: flex;
  margin-bottom: 6px;
  border-bottom: 1px solid #e2e6ec;
}

.ai-voice-mode {
  flex: 1 1 0;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #4b5563;
  font-size: 13px;
  cursor: pointer;

  &.is-active {
    border-bottom-color: #2563eb;
    color: #1d4ed8;
    font-weight: 600;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.ai-voice-mode-hint {
  margin: 0 0 12px;
}

.ai-voice-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
  padding: 3px;
  border-radius: 6px;
  background: #f1f5f9;
}

.ai-voice-tab {
  flex: 1 1 0;
  height: 30px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #4b5563;
  font-size: 13px;
  cursor: pointer;

  &.is-active {
    background: #ffffff;
    color: #1d4ed8;
    font-weight: 600;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.ai-voice-recorder {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.ai-voice-record-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 18px;
  border: 1px solid #2563eb;
  border-radius: 19px;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &.is-recording {
    border-color: #dc2626;
    background: #dc2626;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.ai-voice-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ffffff;

  .is-recording & {
    border-radius: 1px;
  }
}

.ai-voice-timer {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: #374151;
}

.ai-voice-lang-row {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
  margin-top: 10px;

  .webdav-label {
    flex: none;
  }
}

.ai-voice-select {
  height: 32px;
  padding: 0 8px;
  border: 1px solid #d7dbe0;
  border-radius: 4px;
  background: #ffffff;
  color: #1f2937;
  font-size: 13px;
}

.ai-voice-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #4b5563;
  cursor: pointer;

  input {
    width: 14px;
    height: 14px;
    margin: 0;
    accent-color: #2563eb;
  }
}

.ai-voice-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: #64748b;
  font-size: 13px;
}

.ai-voice-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid #cbd5e1;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: ai-voice-spin 0.8s linear infinite;
}

@keyframes ai-voice-spin {
  to {
    transform: rotate(360deg);
  }
}

.ai-voice-block {
  margin-top: 14px;
}

.ai-voice-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}

.ai-voice-block-actions {
  display: flex;
  gap: 10px;
}

.ai-voice-link {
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
    opacity: 0.55;
    cursor: not-allowed;
  }
}

.ai-voice-textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #d7dbe0;
  border-radius: 4px;
  background: #ffffff;
  color: #1f2937;
  font-size: 13px;
  font-family: inherit;
  line-height: 1.7;
  resize: vertical;
  outline: none;

  &:focus {
    border-color: #2563eb;
  }
}

.ai-voice-dialog .webdav-message.is-error {
  color: #b91c1c;
}

html[data-theme='dark'] .ai-voice-modes {
  border-bottom-color: #3a4048;
}

html[data-theme='dark'] .ai-voice-mode {
  color: #9aa4b4;

  &.is-active {
    border-bottom-color: #8ab4f8;
    color: #8ab4f8;
  }
}

html[data-theme='dark'] .ai-voice-tabs {
  background: #262a32;
}

html[data-theme='dark'] .ai-voice-tab {
  color: #9aa4b4;

  &.is-active {
    background: #1e212a;
    color: #8ab4f8;
  }
}

html[data-theme='dark'] .ai-voice-timer,
html[data-theme='dark'] .ai-voice-block-head {
  color: #d5d9e0;
}

html[data-theme='dark'] .ai-voice-select,
html[data-theme='dark'] .ai-voice-textarea {
  border-color: #3a4048;
  background: #1e212a;
  color: #e3e6ea;
}

html[data-theme='dark'] .ai-voice-check {
  color: #9aa4b4;
}

html[data-theme='dark'] .ai-voice-link {
  color: #8ab4f8;
}
</style>
