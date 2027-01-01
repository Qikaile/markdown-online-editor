<!-- @format -->

<template>
  <div class="preview-vditor" v-loading="isLoading" element-loading-text="正在努力，请稍候...">
    <div id="khaleesi" class="vditor-preview" />
  </div>
</template>

<script>
import Vditor from 'vditor'
import { danyaTransform } from '@helper/danyaTransform'
import { bindVegaAutoRender } from '@helper/vegaRenderer'
import { bindInfographicAutoRender } from '@helper/infographicRenderer'

export default {
  name: 'PreviewVditor',

  data() {
    return {
      isLoading: true
    }
  },

  props: {
    pdata: {
      type: String,
      required: true,
      default: ''
    }
  },

  created() {
    this.$utils.updateHtmlStyle()
    this.setDefaultText()
  },

  components: {},

  mounted() {
    // 含 echarts 代码块时先等 6.1.0 加载完成再渲染预览，保证导出时图表已就绪
    const hasEcharts = /```\s*echarts\b/.test(this.pdata || '')
    if (hasEcharts && typeof window.__loadEcharts === 'function') {
      window.__loadEcharts().then(() => this.initVditor())
    } else {
      this.initVditor()
    }
    this.$utils.hideVditorTextarea()
  },

  beforeDestroy() {
    clearTimeout(this.previewTimer)
  },

  methods: {
    initVditor() {
      const options = {
        cdn: 'https://cdn.jsdmirror.com/npm/vditor@3.4.6',
        width: '61.8%',
        mode: 'sv',
        preview: {
          delay: 100,
          show: true,
          transform: danyaTransform,
          cdn: 'https://cdn.jsdmirror.com/npm/vditor@3.4.6',
          theme: {
            path: 'https://cdn.jsdmirror.com/npm/vditor@3.4.6/dist/css/content-theme'
          }
        }
      }
      this.vditor = new Vditor('khaleesi', options)
      const root = document.getElementById('khaleesi')
      if (root) {
        bindVegaAutoRender(root)
        bindInfographicAutoRender(root)
        const unlock = () => {
          root.querySelectorAll('input[type="checkbox"][disabled]').forEach(box => {
            box.removeAttribute('disabled')
          })
        }
        unlock()
        const observer = new MutationObserver(unlock)
        observer.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['disabled']
        })
      }
      this.$nextTick(() => {
        this.waitPreviewReady()
      })
    },

    // 预览内容由 Vditor 异步渲染，确认 .vditor-reset 已有内容后再结束 loading，避免导出空内容
    waitPreviewReady() {
      const start = Date.now()
      const check = () => {
        const root = document.getElementById('khaleesi')
        const reset = root && root.querySelector('.vditor-content .vditor-preview .vditor-reset')
        if ((reset && reset.childNodes.length) || Date.now() - start > 3000) {
          this.isLoading = false
          return
        }
        this.previewTimer = setTimeout(check, 100)
      }
      check()
    },

    setDefaultText() {
      localStorage.setItem('vditorkhaleesi', String(this.pdata || ''))
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';

.preview-vditor {
  width: 100%;
  height: 100%;
  min-height: 100vh;
  background-color: @white;
  .flex-box-center(column);
  #khaleesi {
    max-width: 960px;
    height: 100%;
    min-height: 100vh;
    margin: 20px auto;
    text-align: left;
    .vditor-toolbar {
      display: none;
    }
    .vditor-content {
      .vditor-sv {
        display: none !important;
      }
    }
    .vditor-preview {
      padding: 0 20px;
      box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.1);
      .vditor-preview__action {
        display: none;
      }
      .vditor-reset {
        h1 {
          text-align: center;
        }
      }
    }
  }
  .vditor {
    border: 0;
  }
}

@media (max-width: 768px) {
  .preview-vditor {
    #khaleesi {
      width: 100% !important;
      margin: 0 !important;
    }
    .vditor-preview {
      padding: 0 10px;
    }
    .vditor-reset {
      table {
        display: inline-block;
        overflow-x: auto;
      }
    }
  }
}
</style>
