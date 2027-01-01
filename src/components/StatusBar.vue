<!-- @format -->

<template>
  <footer class="status-bar" aria-label="编辑器状态">
    <div class="status-left">
      <span class="status-item" :class="{ 'status-item--dirty': !saved }">{{
        saved ? '已保存' : '未保存'
      }}</span>
      <span class="status-sep">|</span>
      <span class="status-item">{{ wordCount }} 字</span>
      <span class="status-sep">|</span>
      <span class="status-item">行 {{ line }}, 列 {{ col }}</span>
      <template v-if="webdavStatus">
        <span class="status-sep">|</span>
        <span
          class="status-item status-cloud"
          :class="`is-${webdavStatus}`"
          :title="webdavMessage || 'WebDAV 自动保存'"
          role="button"
          tabindex="0"
          @click="$emit('open-webdav')"
          @keydown.enter.prevent="$emit('open-webdav')"
          >{{ webdavText }}</span
        >
      </template>
    </div>
    <div class="status-right">
      <label class="sync-scroll-label">
        <input
          type="checkbox"
          :checked="syncScroll"
          @change="$emit('update:syncScroll', $event.target.checked)"
        />
        <span>同步滚动</span>
      </label>
    </div>
  </footer>
</template>

<script>
export default {
  name: 'StatusBar',

  props: {
    saved: {
      type: Boolean,
      default: true
    },
    wordCount: {
      type: Number,
      default: 0
    },
    line: {
      type: Number,
      default: 1
    },
    col: {
      type: Number,
      default: 1
    },
    syncScroll: {
      type: Boolean,
      default: true
    },
    webdavStatus: {
      type: String,
      default: ''
    },
    webdavMessage: {
      type: String,
      default: ''
    }
  },

  computed: {
    webdavText() {
      if (this.webdavStatus === 'saving') return '云端同步中…'
      if (this.webdavStatus === 'saved') return '已同步到云端'
      if (this.webdavStatus === 'error') return '云端同步失败'
      return ''
    }
  }
}
</script>

<style lang="less">
.status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  height: 28px;
  padding: 0 16px;
  border-top: 1px solid #e0e0e0;
  background: #fff;
  color: #999;
  font-size: 12px;
  line-height: 1;
  text-align: left;
  user-select: none;

  .status-left,
  .status-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-item {
    white-space: nowrap;
  }

  .status-item--dirty {
    color: #e6a23c;
  }

  .status-cloud {
    cursor: pointer;

    &.is-saving {
      color: #e6a23c;
    }

    &.is-saved {
      color: #16a34a;
    }

    &.is-error {
      color: #dc2626;
    }
  }

  .status-sep {
    color: #e0e0e0;
  }

  .sync-scroll-label {
    display: flex;
    align-items: center;
    gap: 4px;
    color: #999;
    font-size: 12px;
    cursor: pointer;
    user-select: none;

    input[type='checkbox'] {
      position: relative;
      width: 14px;
      height: 14px;
      margin: 0;
      border: 1px solid #c3c9d2;
      border-radius: 3px;
      background-color: #ffffff;
      background-repeat: no-repeat;
      background-position: center;
      background-size: 10px 10px;
      cursor: pointer;
      appearance: none;
      -webkit-appearance: none;
      transition: background-color 0.15s ease, border-color 0.15s ease;

      &:checked {
        border-color: #2563eb;
        background-color: #2563eb;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.4 6.2 4.9 8.7 9.6 3.5' fill='none' stroke='%23ffffff' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      }

      &:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 1px;
      }
    }
  }
}

@media (max-width: 768px) {
  .status-bar {
    padding: 0 10px;
    .status-sep {
      display: none;
    }
  }
}
</style>
