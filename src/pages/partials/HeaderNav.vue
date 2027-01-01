<!-- @format -->

<template>
  <header class="header-wrapper">
    <div class="header-inner">
      <div class="header-left">
        <h1 class="visually-hidden">Nibora 云笺 · 在线 Markdown 编辑器</h1>
        <a href="/" class="header-brand" aria-label="Nibora 云笺 · 在线 Markdown 编辑器">
          <img
            class="brand-logo brand-logo--light"
            src="@assets/images/nibora-mark.png"
            alt=""
            aria-hidden="true"
          />
          <img
            class="brand-logo brand-logo--dark"
            src="@assets/images/nibora-mark-dark.png"
            alt=""
            aria-hidden="true"
          />
          <span class="brand-text">
            <span class="brand-name">{{ brandName }}</span>
            <span class="brand-subtitle">{{ brandSubtitle }}</span>
          </span>
        </a>
      </div>
      <nav class="header-right" aria-label="快捷入口">
        <router-link to="/about-Nibora" class="header-link">使用文档</router-link>
        <button
          type="button"
          class="nav-icon-btn"
          data-tip="导入 Markdown"
          aria-label="导入 Markdown"
          @click="onImportClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </button>
        <input
          ref="mdFileInput"
          type="file"
          class="import-file-input"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          @change="onMarkdownFileChange"
        />
        <el-dropdown
          trigger="click"
          @command="handleExportCommand"
          @visible-change="onExportVisible"
        >
          <button
            type="button"
            class="nav-icon-btn nav-icon-btn--export"
            :class="{ 'is-menu-open': exportMenuOpen }"
            data-tip="导出"
            aria-label="导出"
            aria-haspopup="menu"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <svg class="nav-caret" viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          <el-dropdown-menu slot="dropdown">
            <el-dropdown-item command="/export/png">
              <icon class="dropdown-icon" name="download" />
              <span class="dropdown-text">{{ exportTextMap['/export/png'] }}</span>
            </el-dropdown-item>
            <el-dropdown-item command="/export/jpeg">
              <icon class="dropdown-icon" name="download" />
              <span class="dropdown-text">{{ exportTextMap['/export/jpeg'] }}</span>
            </el-dropdown-item>
            <el-dropdown-item command="/export/pdf">
              <icon class="dropdown-icon" name="download" />
              <span class="dropdown-text">{{ exportTextMap['/export/pdf'] }}</span>
            </el-dropdown-item>
            <el-dropdown-item command="/export/html">
              <icon class="dropdown-icon" name="download" />
              <span class="dropdown-text">导出 HTML</span>
            </el-dropdown-item>
            <el-dropdown-item command="/export/word">
              <icon class="dropdown-icon" name="download" />
              <span class="dropdown-text">导出 Word</span>
            </el-dropdown-item>
          </el-dropdown-menu>
        </el-dropdown>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--save"
          :class="{ 'is-saving': saving }"
          :disabled="saving"
          data-tip="保存文档"
          aria-label="保存文档"
          @click="onSaveClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--clear"
          data-tip="清空文档"
          aria-label="清空文档"
          @click="onClearClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18" />
            <path
              d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
            />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </button>
        <span class="nav-sep" aria-hidden="true"></span>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--line-number"
          :class="{ 'is-active': lineNumbers }"
          data-tip="显示行号"
          aria-label="显示行号"
          :aria-pressed="lineNumbers"
          @click="onLineNumberClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h11M4 17h16" />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--ppt"
          data-tip="PPT 预览"
          aria-label="PPT 预览"
          @click="onPptClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2" y="4" width="20" height="13" rx="2" />
            <path d="M10 8.5 15 11l-5 2.5z" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn"
          data-tip="全屏切换"
          aria-label="全屏切换"
          @click="onFullScreenClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"
            />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn"
          :data-tip="themeTip"
          :aria-label="themeTip"
          @click="onThemeToggle"
        >
          <svg v-if="theme === 'dark'" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </button>
        <span class="nav-sep" aria-hidden="true"></span>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--knowledge"
          data-tip="个人知识库"
          aria-label="个人知识库"
          @click="$emit('open-knowledge')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--ai-chat"
          data-tip="Gemini AI 聊天"
          aria-label="Gemini AI 聊天"
          @click="$emit('open-gemini-chat')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
            />
          </svg>
        </button>
        <button
          type="button"
          class="nav-icon-btn nav-icon-btn--account"
          :class="{ 'is-active': accountEnabled }"
          data-tip="登录与云端账号"
          aria-label="登录与云端账号"
          @click="onAccountClick"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20a8 8 0 0 1 16 0" />
          </svg>
        </button>
        <a
          href="https://github.com/Qikaile/markdown-online-editor"
          class="nav-icon-btn nav-icon-btn--minor"
          data-tip="GitHub 仓库"
          aria-label="GitHub 仓库"
          target="_blank"
          rel="noopener"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"
            />
          </svg>
        </a>
      </nav>
    </div>
  </header>
</template>

<script>
import { brandName, brandSubtitle, exportTextMap } from '@config/constant'
import { getTheme, saveTheme } from '@helper/theme'

export default {
  name: 'HeaderNav',

  props: {
    lineNumbers: {
      type: Boolean,
      default: false
    },
    saving: {
      type: Boolean,
      default: false
    },
    accountEnabled: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      brandName,
      brandSubtitle,
      exportTextMap,
      exportMenuOpen: false,
      theme: getTheme()
    }
  },

  computed: {
    themeTip() {
      return this.theme === 'dark' ? '切换亮色模式' : '切换暗色模式'
    }
  },

  mounted() {
    this.observeExportAria()
  },

  beforeDestroy() {
    if (this.exportAriaObserver) {
      this.exportAriaObserver.disconnect()
      this.exportAriaObserver = null
    }
  },

  methods: {
    // Element UI 下拉会给触发器写入无效的 aria-haspopup="list"，这里统一改为合法的 menu；
    // 组件初始化时机不固定，用 MutationObserver 持续纠正，避免被再次写回
    fixExportAria() {
      this.$nextTick(() => {
        const btn = this.$el.querySelector('.nav-icon-btn--export')
        if (btn && btn.getAttribute('aria-haspopup') !== 'menu') {
          btn.setAttribute('aria-haspopup', 'menu')
        }
      })
    },
    observeExportAria() {
      const btn = this.$el.querySelector('.nav-icon-btn--export')
      if (!btn) return
      this.fixExportAria()
      if (typeof MutationObserver === 'undefined') return
      this.exportAriaObserver = new MutationObserver(() => {
        if (btn.getAttribute('aria-haspopup') !== 'menu') {
          btn.setAttribute('aria-haspopup', 'menu')
        }
      })
      this.exportAriaObserver.observe(btn, {
        attributes: true,
        attributeFilter: ['aria-haspopup']
      })
    },
    onThemeToggle() {
      this.theme = saveTheme(this.theme === 'dark' ? 'light' : 'dark')
      this.$emit('theme-change', this.theme)
    },
    onLineNumberClick() {
      this.$emit('toggle-line-numbers')
    },
    onExportVisible(visible) {
      this.exportMenuOpen = visible
      this.fixExportAria()
    },
    onAccountClick() {
      this.$emit('open-account')
    },
    onPptClick() {
      this.$emit('flush-save')
      window.open('/export/ppt', '_blank')
    },
    launchFullScreen() {
      const element = document.getElementById('vditor')
      if (!element) return
      if (element.requestFullscreen) {
        element.requestFullscreen()
      } else if (element.msRequestFullscreen) {
        element.msRequestFullscreen()
      } else if (element.mozRequestFullScreen) {
        element.mozRequestFullScreen()
      } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen(Element.ALLOW_KEYBOARD_INPUT)
      }
    },
    cancelFullScreen() {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen()
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen()
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen()
      }
    },
    onFullScreenClick() {
      const isFullScreen =
        document.fullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement ||
        document.webkitFullscreenElement
      isFullScreen ? this.cancelFullScreen() : this.launchFullScreen()
    },
    onSaveClick() {
      this.$emit('save-document')
    },
    onClearClick() {
      this.$emit('clear-document')
    },
    onImportClick() {
      const input = this.$refs.mdFileInput
      if (input) input.click()
    },
    onMarkdownFileChange(event) {
      const input = event.target
      const file = input.files && input.files[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        this.$emit('import-markdown', { name: file.name, text: String(reader.result || '') })
      }
      reader.onerror = () => {
        this.$emit('import-error', file.name)
      }
      reader.readAsText(file, 'utf-8')
      input.value = ''
    },
    handleExportCommand(command) {
      if (command === '/export/html') {
        this.$emit('export-html')
        return
      }
      if (command === '/export/word') {
        this.$emit('export-word')
        return
      }
      this.$router.push(command)
    }
  }
}
</script>

<style lang="less">
@import './../../assets/styles/style.less';

.header-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: @header-height;
  z-index: @hint-css-zindex;
  background-color: #f5f6f3;
  border-bottom: 1px solid #e0e0e0;
  transition: border 0.5s cubic-bezier(0.455, 0.03, 0.515, 0.955),
    background 0.5s cubic-bezier(0.455, 0.03, 0.515, 0.955);

  .header-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 100%;
    padding: 0 12px;
  }

  .header-left {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .header-brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 100%;
    color: #2c2c2c;
    text-decoration: none;

    .brand-logo {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      display: block;
    }

    .brand-text {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.2px;
      white-space: nowrap;
    }
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .header-link {
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 8px;
    color: #22c55e;
    font-size: 13px;
    font-weight: 400;
    white-space: nowrap;
    text-decoration: none;
    transition: opacity 0.15s;

    &:hover {
      opacity: 0.8;
      text-decoration: underline;
    }
  }

  .import-file-input {
    display: none;
  }

  .el-dropdown {
    display: inline-flex;
    align-items: center;
    height: 32px;
  }

  .nav-icon-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #666;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.15s, color 0.15s;

    svg {
      width: 18px;
      height: 18px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    &:hover {
      background: #f2f4f7;
      color: #2c2c2c;
    }

    &:active {
      transform: scale(0.95);
    }

    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 1px;
    }

    &--export {
      width: auto;
      min-width: 32px;
      padding: 0 5px;
      gap: 2px;

      svg {
        flex: 0 0 auto;
      }

      .nav-caret {
        width: 10px;
        height: 10px;
        stroke-width: 2.2;
      }
    }

    &--line-number.is-active {
      color: #4a7cf6;

      &:hover {
        color: #3b6ae8;
      }
    }

    &--save.is-saving {
      color: #4a7cf6;
      cursor: wait;
    }

    &--account.is-active {
      color: #1d6b59;
    }

    &--clear:hover {
      color: #dc2626;
    }

    &[data-tip]::after {
      content: attr(data-tip);
      position: absolute;
      top: calc(100% + 8px);
      left: 50%;
      z-index: 20;
      padding: 5px 10px;
      border-radius: 4px;
      background: #2c2c2c;
      color: #fff;
      font-size: 12px;
      line-height: 1.4;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transform: translate(-50%, -2px);
      transition: opacity 0.12s ease, transform 0.12s ease;
    }

    &[data-tip]::before {
      content: '';
      position: absolute;
      top: calc(100% + 3px);
      left: 50%;
      z-index: 21;
      border: 5px solid transparent;
      border-bottom-color: #2c2c2c;
      opacity: 0;
      pointer-events: none;
      transform: translateX(-50%);
      transition: opacity 0.12s ease;
    }

    &[data-tip]:hover::after,
    &[data-tip]:hover::before {
      opacity: 1;
    }

    &[data-tip]:hover::after {
      transform: translate(-50%, 0);
    }

    &.is-menu-open[data-tip]::after,
    &.is-menu-open[data-tip]::before {
      opacity: 0;
    }

    &:last-child[data-tip]::after {
      right: 0;
      left: auto;
      transform: translate(0, -2px);
    }

    &:last-child[data-tip]::before {
      right: 12px;
      left: auto;
      transform: none;
    }

    &:last-child[data-tip]:hover::after {
      transform: translate(0, 0);
    }
  }
}

.el-dropdown-menu {
  margin: 0;
  .dropdown-icon {
    fill: @deep-black;
    vertical-align: middle;
    margin-right: 10px;
  }
  .dropdown-text {
    vertical-align: middle;
  }
}

@media (max-width: 960px) {
  .header-wrapper {
    .header-inner {
      padding: 0 8px;
    }
    .header-brand .brand-text {
      display: none;
    }
    .header-link {
      padding: 0 4px;
      font-size: 12px;
    }
    .nav-icon-btn--minor {
      display: none;
    }
  }
}

@media (max-width: 640px) {
  .header-wrapper {
    .header-link {
      display: none;
    }
    .nav-icon-btn {
      width: 30px;
      height: 30px;
    }
  }
}
</style>
