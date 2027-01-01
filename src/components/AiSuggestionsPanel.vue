<!-- @format -->

<template>
  <div v-if="visible" class="ai-suggest-mask" @click.self="close">
    <aside class="ai-suggest-panel" role="dialog" aria-label="AI 建议编辑">
      <div class="ai-suggest-header">
        <div class="ai-suggest-title">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>AI 建议编辑</span>
          <em v-if="pendingCount">{{ pendingCount }}</em>
        </div>
        <div class="ai-suggest-header-actions">
          <button
            v-if="pendingCount > 1"
            type="button"
            class="ai-suggest-text-btn"
            @click="$emit('accept-all')"
          >
            全部接受
          </button>
          <button type="button" class="ai-suggest-close" aria-label="关闭" @click="close">×</button>
        </div>
      </div>

      <div class="ai-suggest-body">
        <div v-if="!suggestions.length" class="ai-suggest-empty">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h10M4 18h7" />
            <path d="m16 15 2 2 3-4" />
          </svg>
          <p>还没有 AI 建议</p>
          <span
            >选中文字后点击工具栏星芒菜单，建议会先展示在这里，点「接受并写入」才会改动正文。</span
          >
        </div>

        <article
          v-for="item in suggestions"
          :key="item.id"
          class="ai-suggest-card"
          :class="`is-${item.status}`"
        >
          <div class="ai-suggest-card-head">
            <span class="ai-suggest-card-label">{{ item.label }}</span>
            <span v-if="item.providerLabel" class="ai-suggest-provider" :title="item.providerLabel">
              {{ item.providerLabel }}
            </span>
            <span class="ai-suggest-status">
              {{
                item.status === 'processing'
                  ? 'AI 已读，处理中…'
                  : item.status === 'pending'
                  ? '待确认'
                  : item.status === 'accepted'
                  ? '已接受'
                  : '已拒绝'
              }}
            </span>
          </div>

          <div v-if="item.original" class="ai-suggest-quote">
            <span class="ai-suggest-block-label">原文批注</span>
            <div class="ai-suggest-quote-text">{{ excerpt(item.original) }}</div>
          </div>

          <div v-if="item.status === 'processing'" class="ai-suggest-loading">
            <span class="ai-suggest-spinner" aria-hidden="true"></span>
            正在根据{{ item.label }}生成建议编辑…
          </div>

          <div v-else-if="item.error" class="ai-suggest-error">{{ item.error }}</div>

          <template v-else>
            <div class="ai-suggest-result">
              <span class="ai-suggest-block-label">建议的编辑</span>
              <div class="ai-suggest-result-text">{{ item.suggested }}</div>
            </div>

            <div v-if="item.status === 'pending'" class="ai-suggest-comment">
              <input
                v-model="drafts[item.id]"
                type="text"
                aria-label="补充批注"
                placeholder="补充批注，例如「语气更简洁」（可选）"
                @keydown.enter="regenerate(item)"
              />
              <button
                type="button"
                :disabled="!drafts[item.id] || item.busy"
                @click="regenerate(item)"
              >
                {{ item.busy ? '处理中…' : '按批注重写' }}
              </button>
            </div>

            <div v-if="item.status === 'pending'" class="ai-suggest-actions">
              <button
                type="button"
                class="ai-suggest-btn ai-suggest-btn--primary"
                @click="$emit('accept', item)"
              >
                接受并写入
              </button>
              <button type="button" class="ai-suggest-btn" @click="$emit('reject', item)">
                拒绝
              </button>
            </div>
          </template>
        </article>
      </div>

      <div class="ai-suggest-footer">
        <span>建议不会自动改动正文，点「接受并写入」后生效</span>
        <button
          v-if="suggestions.length"
          type="button"
          class="ai-suggest-text-btn"
          @click="$emit('clear')"
        >
          清空列表
        </button>
      </div>
    </aside>
  </div>
</template>

<script>
export default {
  name: 'AiSuggestionsPanel',

  props: {
    visible: {
      type: Boolean,
      default: false
    },
    suggestions: {
      type: Array,
      default: () => []
    }
  },

  data() {
    return { drafts: {} }
  },

  computed: {
    pendingCount() {
      return this.suggestions.filter(item => item.status === 'pending').length
    }
  },

  watch: {
    visible(value) {
      if (value) document.addEventListener('keydown', this.onKeydown)
      else document.removeEventListener('keydown', this.onKeydown)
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
      this.$emit('close')
    },
    excerpt(text) {
      const value = String(text || '').trim()
      return value.length > 160 ? value.slice(0, 160) + '…' : value
    },
    regenerate(item) {
      const comment = String((this.drafts[item.id] || '').trim())
      if (!comment) return
      this.$emit('regenerate', { item, comment })
    }
  }
}
</script>

<style lang="less">
.ai-suggest-mask {
  position: fixed;
  inset: 0;
  z-index: 2300;
  background: rgba(15, 23, 42, 0.24);
}

.ai-suggest-panel {
  position: absolute;
  top: 48px;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  width: 380px;
  max-width: 100vw;
  background: #ffffff;
  border-left: 1px solid #e2e5ea;
  box-shadow: -10px 0 32px rgba(15, 23, 42, 0.14);
  color: #1f2937;
  text-align: left;
}

.ai-suggest-header,
.ai-suggest-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
}

.ai-suggest-header {
  padding: 14px 16px;
  border-bottom: 1px solid #e8ebf0;
}

.ai-suggest-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;

  svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: #2563eb;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  em {
    padding: 1px 7px;
    border-radius: 10px;
    background: #e7f0ff;
    color: #1d4ed8;
    font-size: 11px;
    font-style: normal;
    font-weight: 600;
  }
}

.ai-suggest-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-suggest-text-btn {
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.ai-suggest-close {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #6b7280;
  font-size: 19px;
  line-height: 1;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
    color: #1f2937;
  }
}

.ai-suggest-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px;
}

.ai-suggest-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 16px;
  text-align: center;
  color: #64748b;

  svg {
    width: 36px;
    height: 36px;
    margin-bottom: 12px;
    fill: none;
    stroke: #94a3b8;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  p {
    margin: 0 0 6px;
    font-size: 14px;
    font-weight: 600;
    color: #374151;
  }

  span {
    font-size: 12px;
    line-height: 1.6;
  }
}

.ai-suggest-card {
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid #e2e5ea;
  border-radius: 8px;
  background: #fbfcfe;

  &.is-accepted {
    background: #f0fdf4;
    border-color: #bbf7d0;
  }

  &.is-rejected {
    opacity: 0.65;
    background: #f8fafc;
  }
}

.ai-suggest-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.ai-suggest-card-label {
  font-size: 13px;
  font-weight: 700;
  color: #1f2937;
}

.ai-suggest-status {
  padding: 2px 8px;
  border-radius: 10px;
  background: #e7f0ff;
  color: #1d4ed8;
  font-size: 11px;
  flex: none;

  .is-accepted & {
    background: #dcfce7;
    color: #166534;
  }

  .is-rejected & {
    background: #f1f5f9;
    color: #64748b;
  }
}

.ai-suggest-provider {
  flex: 1 1 auto;
  min-width: 0;
  margin-left: 8px;
  color: #8a94a6;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: right;
}

.ai-suggest-block-label {
  display: block;
  margin-bottom: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
}

.ai-suggest-quote,
.ai-suggest-result {
  margin-bottom: 10px;
  padding: 8px 10px;
  border-left: 3px solid #cbd5e1;
  border-radius: 0 4px 4px 0;
  background: #ffffff;
}

.ai-suggest-result {
  border-left-color: #2563eb;
  background: #f0f6ff;
}

.ai-suggest-quote-text,
.ai-suggest-result-text {
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  color: #374151;
}

.ai-suggest-result-text {
  color: #1e3a8a;
}

.ai-suggest-loading,
.ai-suggest-error {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #64748b;
}

.ai-suggest-error {
  color: #b91c1c;
}

.ai-suggest-spinner {
  width: 13px;
  height: 13px;
  border: 2px solid #cbd5e1;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: ai-suggest-spin 0.8s linear infinite;
}

@keyframes ai-suggest-spin {
  to {
    transform: rotate(360deg);
  }
}

.ai-suggest-comment {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;

  input {
    flex: 1 1 auto;
    min-width: 0;
    height: 30px;
    padding: 0 8px;
    border: 1px solid #d7dbe0;
    border-radius: 5px;
    background: #ffffff;
    color: #1f2937;
    font-size: 12px;
  }

  button {
    flex: none;
    height: 30px;
    padding: 0 9px;
    border: 1px solid #d7dbe0;
    border-radius: 5px;
    background: #ffffff;
    color: #2563eb;
    font-size: 12px;
    cursor: pointer;

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  }
}

.ai-suggest-actions {
  display: flex;
  gap: 8px;
}

.ai-suggest-btn {
  flex: 1 1 0;
  height: 34px;
  border: 1px solid #d7dbe0;
  border-radius: 6px;
  background: #ffffff;
  color: #4b5563;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: #f4f6f9;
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

.ai-suggest-footer {
  gap: 10px;
  padding: 10px 16px;
  border-top: 1px solid #e8ebf0;
  font-size: 11px;
  color: #64748b;
}

html[data-theme='dark'] .ai-suggest-mask {
  background: rgba(0, 0, 0, 0.42);
}

html[data-theme='dark'] .ai-suggest-panel {
  background: #1a1c21;
  border-left-color: #2c3038;
  color: #e3e6ea;
  box-shadow: -10px 0 32px rgba(0, 0, 0, 0.45);
}

html[data-theme='dark'] .ai-suggest-header,
html[data-theme='dark'] .ai-suggest-footer {
  border-color: #2c3038;
}

html[data-theme='dark'] .ai-suggest-title svg {
  stroke: #8ab4f8;
}

html[data-theme='dark'] .ai-suggest-title em {
  background: #1f2c40;
  color: #8ab4f8;
}

html[data-theme='dark'] .ai-suggest-text-btn {
  color: #8ab4f8;
}

html[data-theme='dark'] .ai-suggest-close {
  color: #9aa3af;

  &:hover {
    background: #262a32;
    color: #e8ebef;
  }
}

html[data-theme='dark'] .ai-suggest-empty p,
html[data-theme='dark'] .ai-suggest-card-label {
  color: #e8ebef;
}

html[data-theme='dark'] .ai-suggest-empty,
html[data-theme='dark'] .ai-suggest-block-label,
html[data-theme='dark'] .ai-suggest-footer {
  color: #9aa4b4;
}

html[data-theme='dark'] .ai-suggest-card {
  border-color: #343a44;
  background: #1e2128;

  &.is-accepted {
    background: #142a20;
    border-color: #235842;
  }
}

html[data-theme='dark'] .ai-suggest-quote,
html[data-theme='dark'] .ai-suggest-result {
  background: #242830;
}

html[data-theme='dark'] .ai-suggest-result {
  background: #1f2c40;
}

html[data-theme='dark'] .ai-suggest-quote-text,
html[data-theme='dark'] .ai-suggest-result-text {
  color: #d5d9e0;
}

html[data-theme='dark'] .ai-suggest-result-text {
  color: #b8d4ff;
}

html[data-theme='dark'] .ai-suggest-status {
  background: #1f2c40;
  color: #8ab4f8;

  .is-accepted & {
    background: #183a2c;
    color: #6ee7b7;
  }

  .is-rejected & {
    background: #262a32;
    color: #9aa4b4;
  }
}

html[data-theme='dark'] .ai-suggest-comment input,
html[data-theme='dark'] .ai-suggest-comment button {
  border-color: #3a4048;
  background: #1e212a;
  color: #e3e6ea;
}

html[data-theme='dark'] .ai-suggest-comment button {
  color: #8ab4f8;
}

html[data-theme='dark'] .ai-suggest-btn {
  border-color: #3a4048;
  background: #252932;
  color: #d5d9e0;

  &--primary {
    border-color: #4f8ef7;
    background: #4f8ef7;
    color: #ffffff;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ai-suggest-spinner {
    animation: none;
  }
}
</style>
