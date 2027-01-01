<!-- @format -->

<template>
  <div v-if="visible" class="ai-mask" @click.self="close">
    <aside class="ai-drawer" role="dialog" aria-modal="true" aria-label="Gemini AI 聊天">
      <div class="ai-header">
        <div class="ai-header-title">
          <span class="ai-dot" />
          <span>Gemini AI 聊天</span>
          <span class="ai-mode-tag">Worker 代理</span>
        </div>
        <div class="ai-header-actions">
          <button
            type="button"
            class="ai-icon-btn"
            title="连接设置（账号与云端设置）"
            aria-label="连接设置"
            @click="$emit('open-settings')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
              />
            </svg>
          </button>
          <button
            type="button"
            class="ai-icon-btn"
            title="清空对话"
            aria-label="清空对话"
            @click="onClearChat"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 6h18" />
              <path
                d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
              />
            </svg>
          </button>
          <button type="button" class="ai-icon-btn" title="关闭" aria-label="关闭" @click="close">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      <div ref="messageList" class="ai-messages">
        <div v-if="!messages.length" class="ai-empty">
          <p class="ai-empty-title">开始与 Gemini 对话</p>
          <p>可以直接讨论文档内容，也可以把满意的回复插入编辑器。</p>
          <button
            v-if="!isReady"
            type="button"
            class="ai-btn ai-btn--primary"
            @click="$emit('open-settings')"
          >
            先配置连接信息
          </button>
        </div>
        <div v-for="(msg, index) in messages" :key="index" class="ai-msg" :class="`is-${msg.role}`">
          <div class="ai-msg-body">{{ msg.text }}</div>
          <div
            v-if="msg.role === 'assistant' && !msg.pending && !msg.text.startsWith('请求失败：')"
            class="ai-msg-actions"
          >
            <button type="button" @click="onInsert(msg.text)">插入文档</button>
            <button type="button" @click="onCopy(msg.text)">复制</button>
          </div>
        </div>
      </div>

      <div class="ai-composer">
        <textarea
          v-model="draft"
          rows="2"
          aria-label="聊天消息"
          placeholder="输入消息，Enter 发送，Shift + Enter 换行"
          :disabled="sending"
          @keydown.enter.exact.prevent="onSend"
        />
        <div class="ai-composer-bar">
          <span class="ai-composer-hint">{{
            isReady ? '已就绪' : '请在「账号与云端设置」中配置 Gemini'
          }}</span>
          <div class="ai-composer-actions">
            <button
              v-if="messages.length"
              type="button"
              class="ai-btn ai-btn--ghost"
              :disabled="sending"
              @click="onClearChat"
            >
              清除消息
            </button>
            <button
              type="button"
              class="ai-btn ai-btn--primary"
              :disabled="sending || !draft.trim() || !isReady"
              @click="onSend"
            >
              {{ sending ? '发送中…' : '发送' }}
            </button>
          </div>
        </div>
      </div>
    </aside>
  </div>
</template>

<script>
import {
  getGeminiChatConfig,
  getGeminiHistory,
  saveGeminiHistory,
  validateGeminiConfig,
  sendGeminiChat
} from '@helper/geminiChat'

export default {
  name: 'GeminiChatDrawer',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      form: getGeminiChatConfig(),
      messages: getGeminiHistory(),
      draft: '',
      sending: false
    }
  },

  computed: {
    isReady() {
      return !validateGeminiConfig(this.form)
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.form = getGeminiChatConfig()
        this.messages = getGeminiHistory()
        document.addEventListener('keydown', this.onKeydown)
        this.$nextTick(this.scrollToBottom)
      } else {
        document.removeEventListener('keydown', this.onKeydown)
      }
    },
    messages: {
      deep: true,
      handler(value) {
        saveGeminiHistory(value)
        this.$nextTick(this.scrollToBottom)
      }
    }
  },

  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown)
  },

  methods: {
    onKeydown(event) {
      if (event.key !== 'Escape') return
      // 账号设置弹窗叠在抽屉上方时，Esc 只关闭弹窗
      if (document.querySelector('.account-dialog')) return
      this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
    reloadConfig() {
      this.form = getGeminiChatConfig()
    },
    scrollToBottom() {
      const list = this.$refs.messageList
      if (list) list.scrollTop = list.scrollHeight
    },
    async onSend() {
      const text = String(this.draft || '').trim()
      if (!text || this.sending || !this.isReady) return
      const history = this.messages.filter(item => !item.pending)
      this.messages = history.concat([
        { role: 'user', text },
        { role: 'assistant', text: '', pending: true }
      ])
      this.draft = ''
      this.sending = true
      try {
        const result = await sendGeminiChat(this.form, history.concat([{ role: 'user', text }]))
        const answer = (result && result.text) || ''
        this.messages = this.messages.map(item =>
          item.pending ? { role: 'assistant', text: answer } : item
        )
        if (result && result.fallback) {
          this.$message &&
            this.$message({ type: 'info', message: 'Gemini 暂不可用，已由 Workers AI 兜底回答' })
        }
      } catch (e) {
        this.messages = this.messages.map(item =>
          item.pending
            ? { role: 'assistant', text: `请求失败：${(e && e.message) || '未知错误'}` }
            : item
        )
      } finally {
        this.sending = false
      }
    },
    onClearChat() {
      if (this.sending) return
      if (!this.messages.length) return
      this.messages = []
      this.$message && this.$message({ type: 'success', message: '已清除聊天消息' })
    },
    onInsert(text) {
      this.$emit('insert-text', text)
    },
    onCopy(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {})
      }
      this.$message && this.$message({ type: 'success', message: '已复制到剪贴板' })
    }
  }
}
</script>

<style lang="less">
.ai-mask {
  position: fixed;
  inset: 0;
  z-index: 2200;
  background: rgba(15, 23, 42, 0.36);
}

.ai-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  width: 420px;
  max-width: 100vw;
  background: #ffffff;
  box-shadow: -8px 0 28px rgba(15, 23, 42, 0.12);
  font-size: 13px;
}

.ai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid #e8ebf0;
}

.ai-header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.ai-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10a37f;
}

.ai-mode-tag {
  padding: 2px 7px;
  border-radius: 10px;
  background: #eef6f3;
  color: #167a61;
  font-size: 11px;
  font-weight: 400;
}

.ai-header-actions {
  display: flex;
  gap: 4px;
}

.ai-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;

  svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  &:hover,
  &.is-active {
    background: #f1f5f9;
    color: #1d6b59;
  }
}

.ai-btn {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #d7dbe0;
  border-radius: 5px;
  background: #ffffff;
  color: #2c3545;
  font-size: 12px;
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &--primary {
    border-color: #1d6b59;
    background: #1d6b59;
    color: #ffffff;

    &:hover:not(:disabled) {
      background: #155447;
    }
  }

  &--ghost {
    border-color: transparent;
    background: transparent;
    color: #64748b;

    &:hover:not(:disabled) {
      background: #f1f5f9;
      color: #b45309;
    }
  }
}

.ai-messages {
  flex: 1;
  padding: 14px 16px;
  overflow-y: auto;
}

.ai-empty {
  margin-top: 60px;
  color: #5c6678;
  text-align: center;

  p {
    margin: 0 0 10px;
    font-size: 12px;
    line-height: 1.7;
  }

  .ai-empty-title {
    color: #475569;
    font-size: 15px;
    font-weight: 600;
  }
}

.ai-msg {
  margin-bottom: 14px;

  &.is-user {
    display: flex;
    justify-content: flex-end;

    .ai-msg-body {
      background: #1d6b59;
      color: #ffffff;
    }
  }

  &.is-assistant {
    .ai-msg-body {
      background: #f2f5f8;
      color: #1f2937;
    }
  }
}

.ai-msg-body {
  max-width: 88%;
  padding: 9px 12px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

.ai-msg-actions {
  margin-top: 4px;
  display: flex;
  gap: 10px;

  button {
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
}

.ai-composer {
  padding: 10px 16px 14px;
  border-top: 1px solid #e8ebf0;

  textarea {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid #d9dee7;
    border-radius: 6px;
    background: #ffffff;
    color: #1f2937;
    font-size: 13px;
    font-family: inherit;
    box-sizing: border-box;
    resize: none;
  }
}

.ai-composer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
}

.ai-composer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-composer-hint {
  color: #94a3b8;
  font-size: 11px;
}

html[data-theme='dark'] {
  .ai-drawer {
    background: #191d24;
    box-shadow: -8px 0 28px rgba(0, 0, 0, 0.35);
  }

  .ai-header,
  .ai-composer {
    border-color: #303744;
  }

  .ai-header-title,
  .ai-msg.is-assistant .ai-msg-body {
    color: #e6ebf2;
  }

  .ai-mode-tag {
    background: #1e3a34;
    color: #6fd3bd;
  }

  .ai-icon-btn {
    color: #a2adbc;
  }

  .ai-composer textarea {
    border-color: #3d4553;
    background: #252c36;
    color: #e6ebf2;
  }

  .ai-btn {
    border-color: #3d4553;
    background: #252c36;
    color: #e6ebf2;
  }

  .ai-btn--ghost {
    border-color: transparent;
    background: transparent;
    color: #a2adbc;

    &:hover:not(:disabled) {
      background: #2a3340;
      color: #f0b35e;
    }
  }

  .ai-msg.is-assistant .ai-msg-body {
    background: #272f3a;
  }

  .ai-msg-actions button {
    color: #6fd3bd;
  }
}
</style>
