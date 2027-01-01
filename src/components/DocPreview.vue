<!-- @format -->

<template>
  <div class="doc-preview" v-loading="rendering" element-loading-text="正在排版，请稍候...">
    <div ref="stage" class="doc-preview__stage">
      <div ref="pages" class="doc-preview-pages" :class="'doc-preview--' + mode" />
    </div>
  </div>
</template>

<script>
import { prepareContent, getPreviewReset } from '@helper/exportHtml'
import { paginateDocument } from '@helper/docPaginate'
import { ensureDocPageStyle } from '@helper/docPageStyle'

export default {
  name: 'DocPreview',

  props: {
    mode: {
      type: String,
      default: 'pdf'
    },
    text: {
      type: String,
      default: ''
    }
  },

  data() {
    return {
      rendering: false,
      pageCount: 0
    }
  },

  watch: {
    mode() {
      this.scheduleRender(0)
    },
    text() {
      this.scheduleRender(700)
    }
  },

  created() {
    ensureDocPageStyle()
  },

  mounted() {
    this.scheduleRender(0)
    this.onWindowResize = () => this.scheduleFit()
    window.addEventListener('resize', this.onWindowResize)
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.scheduleFit())
      this.resizeObserver.observe(this.$el)
    }
  },

  beforeDestroy() {
    this.destroyed = true
    clearTimeout(this.timer)
    clearTimeout(this.retryTimer)
    if (this.fitRaf) cancelAnimationFrame(this.fitRaf)
    window.removeEventListener('resize', this.onWindowResize)
    if (this.resizeObserver) this.resizeObserver.disconnect()
  },

  methods: {
    scheduleRender(delay) {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => this.render(), delay)
    },

    async render() {
      if (this.destroyed) return
      if (this.rendering) {
        clearTimeout(this.retryTimer)
        this.retryTimer = setTimeout(() => this.render(), 250)
        return
      }
      const mode = this.mode
      const reset = getPreviewReset()
      const pagesEl = this.$refs.pages
      if (!reset || !pagesEl) return
      this.rendering = true
      try {
        const html = await prepareContent(reset)
        if (this.destroyed || mode !== this.mode) return
        const result = paginateDocument(pagesEl, html, { mode })
        this.pageCount = result.pageCount
        this.applyFit()
      } catch (e) {
        console.error('[DocPreview] 排版失败', e)
      } finally {
        this.rendering = false
      }
    },

    scheduleFit() {
      if (this.fitRaf) return
      this.fitRaf = requestAnimationFrame(() => {
        this.fitRaf = 0
        this.applyFit()
      })
    },

    // 纸张固定 794px 宽，按右侧预览栏可用宽度等比缩放，效果类似 Overleaf 的适宽显示
    applyFit() {
      const pages = this.$refs.pages
      const stage = this.$refs.stage
      if (!pages || !stage) return
      const avail = Math.max(200, this.$el.clientWidth - 48)
      const scale = Math.min(1, avail / 794)
      pages.style.transform = `translateX(-50%) scale(${scale})`
      stage.style.height = `${Math.ceil(pages.offsetHeight * scale)}px`
    },

    refresh() {
      return this.render()
    },

    getPagesElement() {
      return this.$refs.pages
    }
  }
}
</script>

<style lang="less" scoped>
.doc-preview {
  flex: 1 1 50%;
  min-width: 0;
  height: 100%;
  padding: 48px 24px 24px;
  box-sizing: border-box;
  overflow: auto;
  background: #eceff3;
  border-left: 1px solid #dfe3e8;
  text-align: left;
}
.doc-preview__stage {
  position: relative;
  width: 100%;
  overflow: hidden;
}
.doc-preview__stage ::v-deep .doc-preview-pages {
  position: absolute;
  top: 0;
  left: 50%;
  transform-origin: top center;
}
html[data-theme='dark'] .doc-preview {
  background: #14161b;
  border-left-color: #2c3038;
}
</style>
