<!-- @format -->

<template>
  <div v-if="visible" class="save-prompt-mask" @click.self="onCancel">
    <div
      class="save-prompt"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-prompt-title"
      aria-describedby="save-prompt-desc"
    >
      <h3 id="save-prompt-title" class="save-prompt__title">保存</h3>
      <div id="save-prompt-desc" class="save-prompt__body">
        <p class="save-prompt__line">是否保存更改？</p>
        <p class="save-prompt__line">如果不保存，您的更改将会丢失。</p>
      </div>
      <p v-if="error" class="save-prompt__error">{{ error }}</p>
      <div class="save-prompt__actions">
        <button
          type="button"
          class="save-prompt__btn save-prompt__btn--primary"
          :disabled="busy"
          @click="$emit('save')"
        >
          {{ busy ? '保存中…' : '保存' }}
        </button>
        <button type="button" class="save-prompt__btn" :disabled="busy" @click="$emit('discard')">
          丢弃
        </button>
        <button
          type="button"
          class="save-prompt__btn save-prompt__btn--cancel"
          :disabled="busy"
          @click="onCancel"
        >
          取消
        </button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'SaveConfirmDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    },
    busy: {
      type: Boolean,
      default: false
    },
    error: {
      type: String,
      default: ''
    }
  },

  watch: {
    visible(value) {
      if (value) {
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
      if (event.key === 'Escape') {
        event.preventDefault()
        this.onCancel()
      }
    },
    onCancel() {
      if (this.busy) return
      this.$emit('cancel')
    }
  }
}
</script>

<style lang="less">
.save-prompt-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.38);
}

.save-prompt {
  width: 100%;
  max-width: 640px;
  padding: 26px 28px 30px;
  border-radius: 2px;
  background: #ffffff;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.24);
  color: #333333;
  font-family: 'Times New Roman', 'Noto Serif SC', 'Songti SC', 'SimSun', serif;
  text-align: left;

  .save-prompt__title {
    margin: 0 0 24px;
    font-size: 26px;
    font-weight: 400;
    line-height: 1.3;
    color: #222222;
  }

  .save-prompt__body {
    margin: 0;
  }

  .save-prompt__line {
    margin: 0;
    font-size: 17px;
    line-height: 1.9;
    color: #333333;
  }

  .save-prompt__error {
    margin: 12px 0 0;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.6;
    color: #dc2626;
  }

  .save-prompt__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 34px;
  }

  .save-prompt__btn {
    min-width: 96px;
    height: 46px;
    padding: 0 18px;
    border: 0;
    border-radius: 2px;
    background: #e8e8e8;
    color: #333333;
    font-family: inherit;
    font-size: 17px;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background: #dddddd;
    }

    &:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }

    &--primary {
      background: #2f7d6b;
      color: #ffffff;

      &:hover {
        background: #286b5b;
      }
    }

    &--cancel {
      margin-left: auto;
    }
  }
}
</style>
