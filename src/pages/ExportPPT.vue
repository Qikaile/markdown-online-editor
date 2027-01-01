<!-- @format -->

<template>
  <div class="export-ppt" :class="{ 'ppt-dark': pptDark, 'ppt-editing': editing }">
    <div class="ppt-toolbar">
      <button
        type="button"
        class="ppt-tool-btn"
        :title="editing ? '退出编辑' : '手动编辑幻灯片'"
        @click="toggleEdit"
      >
        <span aria-hidden="true">{{ editing ? '✓' : '✎' }}</span>
        <span>{{ editing ? saveLabel : '编辑' }}</span>
      </button>
      <button
        v-if="editing"
        type="button"
        class="ppt-tool-btn"
        title="在当前页后新增一页"
        @click="addSlide"
      >
        <span aria-hidden="true">+</span><span>新增页</span>
      </button>
      <button
        v-if="editing"
        type="button"
        class="ppt-tool-btn"
        title="删除当前页"
        @click="deleteSlide"
      >
        <span aria-hidden="true">−</span><span>删页</span>
      </button>
      <button
        type="button"
        class="ppt-tool-btn"
        :title="pptDark ? '切换浅色主题' : '切换深色主题'"
        @click="toggleTheme"
      >
        <span aria-hidden="true">{{ pptDark ? '☀' : '☾' }}</span>
        <span>{{ pptDark ? '浅色' : '深色' }}</span>
      </button>
      <button type="button" class="ppt-tool-btn" title="退出 PPT 预览" @click="exitPreview">
        <span class="ppt-exit-btn__icon" aria-hidden="true">×</span><span>退出预览</span>
      </button>
    </div>
    <div class="reveal">
      <div ref="slides" class="slides" v-html="slidesHtml" @input="onSlidesInput" />
    </div>
  </div>
</template>

<script>
import Reveal from 'reveal.js/js/reveal'
import 'reveal.js/css/reset.css'
import 'reveal.js/css/reveal.css'
import '@assets/styles/ppt-theme.css'
import {
  getActiveDocumentContent,
  getActiveDocumentId,
  saveDocumentContent
} from '@helper/documents'
import { buildSlidesHtml } from '@helper/pptSlides'
import { serializeSlidesToMarkdown } from '@helper/pptMarkdown'

const EDITABLE = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,td,th'

export default {
  name: 'export-ppt',

  data() {
    return {
      savedMdContent: '',
      pptDark: false,
      editing: false,
      saveLabel: '编辑中',
      activeDocId: ''
    }
  },

  computed: {
    slidesHtml() {
      return buildSlidesHtml(this.savedMdContent)
    }
  },

  created() {
    this.$utils.updateHtmlStyle()
    this.savedMdContent = getActiveDocumentContent()
    this.activeDocId = getActiveDocumentId()
    try {
      const saved = localStorage.getItem('pptTheme')
      this.pptDark = saved === 'dark' || (!saved && localStorage.getItem('vditorTheme') === 'dark')
    } catch (e) {
      this.pptDark = false
    }
  },

  mounted() {
    this.initReveal()
  },

  beforeDestroy() {
    clearTimeout(this.saveTimer)
    clearTimeout(this.labelTimer)
    if (this.editing) this.flushSave()
  },

  methods: {
    toggleTheme() {
      this.pptDark = !this.pptDark
      try {
        localStorage.setItem('pptTheme', this.pptDark ? 'dark' : 'light')
      } catch (e) {
        // 忽略存储不可用
      }
    },
    toggleEdit() {
      this.editing = !this.editing
      this.applyEditable()
      if (window.Reveal && window.Reveal.configure) {
        window.Reveal.configure({ keyboard: !this.editing })
      }
      if (this.editing) {
        this.saveLabel = '编辑中'
      } else {
        this.flushSave()
      }
    },
    applyEditable() {
      const slides = this.$refs.slides
      if (!slides) return
      slides.querySelectorAll(EDITABLE).forEach(el => {
        el.setAttribute('contenteditable', this.editing ? 'true' : 'false')
        el.spellcheck = false
      })
    },
    onSlidesInput() {
      if (!this.editing) return
      this.saveLabel = '保存中'
      clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => this.flushSave(), 700)
    },
    flushSave() {
      clearTimeout(this.saveTimer)
      const slides = this.$refs.slides
      if (!slides) return
      const markdown = serializeSlidesToMarkdown(slides)
      if (!markdown || markdown === this.savedMdContent) {
        this.saveLabel = '已保存'
        return
      }
      this.savedMdContent = markdown
      if (this.activeDocId) saveDocumentContent(this.activeDocId, markdown)
      try {
        localStorage.setItem(
          'pptDocSync',
          JSON.stringify({ id: this.activeDocId, content: markdown, ts: Date.now() })
        )
      } catch (e) {
        // 忽略存储不可用
      }
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(
            { type: 'ppt-doc-updated', id: this.activeDocId, content: markdown },
            window.location.origin
          )
        } catch (e) {
          // 忽略跨源限制
        }
      }
      this.saveLabel = '已自动保存'
      clearTimeout(this.labelTimer)
      this.labelTimer = setTimeout(() => {
        if (this.editing) this.saveLabel = '编辑中'
      }, 2500)
    },
    addSlide() {
      const slides = this.$refs.slides
      if (!slides) return
      this.flushSave()
      const current = window.Reveal ? window.Reveal.getCurrentSlide() : null
      const top = current ? current.closest('.slides > section') : null
      const section = document.createElement('section')
      section.className = 'ppt-content'
      section.innerHTML = '<h2>新页面</h2><p>点击此处输入内容</p>'
      if (top && top.parentNode === slides) {
        top.parentNode.insertBefore(section, top.nextSibling)
      } else {
        slides.appendChild(section)
      }
      if (window.Reveal && window.Reveal.sync) window.Reveal.sync()
      this.applyEditable()
      this.onSlidesInput()
      if (window.Reveal && window.Reveal.slide) {
        const index = Array.from(slides.children).indexOf(section)
        window.Reveal.slide(index)
      }
    },
    deleteSlide() {
      const slides = this.$refs.slides
      if (!slides) return
      const indices =
        window.Reveal && window.Reveal.getIndices ? window.Reveal.getIndices() : { h: 0, v: 0 }
      const index = indices.h || 0
      const top = slides.children[index]
      if (!top) return
      const nested = Array.from(top.children).filter(el => el.tagName === 'SECTION')
      const target = nested.length > 1 && nested[indices.v || 0] ? nested[indices.v || 0] : top
      if (target.parentNode) target.parentNode.removeChild(target)
      if (!slides.querySelectorAll('section').length) {
        const blank = document.createElement('section')
        blank.className = 'ppt-content'
        blank.innerHTML = '<h2>新页面</h2>'
        slides.appendChild(blank)
      }
      if (window.Reveal && window.Reveal.sync) window.Reveal.sync()
      this.onSlidesInput()
      if (window.Reveal && window.Reveal.slide) {
        window.Reveal.slide(Math.max(0, Math.min(index, slides.children.length - 1)))
      }
    },
    exitPreview() {
      if (this.editing) this.flushSave()
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.focus()
          window.close()
        } catch (err) {
          // 浏览器阻止关闭时退回编辑器
        }
        setTimeout(() => {
          if (!window.closed) window.location.assign('/')
        }, 200)
        return
      }
      window.location.assign('/')
    },
    initReveal() {
      window.Reveal = Reveal
      this.applyEditable()
      Reveal.initialize({
        controls: true,
        progress: true,
        center: true,
        hash: true,
        transition: 'slide',
        slideNumber: 'c/t',
        width: 1280,
        height: 720,
        margin: 0.04,
        display: 'block'
      })
    }
  }
}
</script>
