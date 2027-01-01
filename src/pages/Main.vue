<!-- @format -->

<template>
  <div class="index-page" v-loading="isLoading">
    <HeaderNav
      :line-numbers="lineNumbers"
      :saving="manualSaving"
      :account-enabled="accountEnabled"
      @toggle-line-numbers="toggleLineNumbers"
      @save-document="onSaveDocument"
      @clear-document="onClearDocument"
      @import-markdown="onImportMarkdown"
      @import-error="onImportError"
      @export-html="onExportHtml"
      @export-word="onExportWord"
      @flush-save="flushDocumentSave"
      @theme-change="onThemeChange"
      @open-account="onOpenAccount"
      @open-gemini-chat="onOpenGeminiChat"
      @open-knowledge="onOpenKnowledge"
    />
    <main class="editor-body">
      <FileSidebar
        :documents="documents"
        :active-id="activeDocId"
        :headings="headings"
        :active-heading="activeHeading"
        :tab.sync="sidebarTab"
        :rename-target="renameTarget"
        :cloud-documents="cloudDocuments"
        :cloud-tree="cloudTree"
        :cloud-loading="cloudLoading"
        :cloud-error="cloudError"
        :cloud-configured="cloudConfigured"
        :cloud-folder-busy="cloudFolderBusy"
        :active-cloud-title="activeCloudTitle"
        :active-cloud-dir="activeCloudDir"
        :active-cloud-doc-dir="activeCloudDocDir"
        @select="onSelectDocument"
        @create="onCreateDocument"
        @rename="onRenameDocument"
        @delete="onDeleteDocument"
        @select-heading="onSelectHeading"
        @refresh-cloud="loadCloudDocuments"
        @open-cloud="onOpenCloudDocument"
        @select-cloud-dir="onSelectCloudDir"
        @create-cloud-doc="onCreateDocument"
        @create-cloud-folder="onCreateCloudFolder"
        @move-doc="onMoveCloudItem"
      />
      <div id="vditor" class="vditor" />
    </main>
    <StatusBar
      :saved="saved"
      :word-count="wordCount"
      :line="cursorLine"
      :col="cursorCol"
      :sync-scroll.sync="syncScroll"
      :webdav-status="webdavStatus"
      :webdav-message="webdavMessage"
      @open-webdav="onOpenWebDav"
    />
    <WebDavDialog :visible.sync="webdavDialogVisible" @saved="onWebDavSaved" />
    <PicgoDialog :visible.sync="picgoDialogVisible" @saved="onPicgoSaved" />
    <CfAiDialog :visible.sync="cfAiDialogVisible" @saved="onCfAiSaved" />
    <DeepLDialog :visible.sync="deeplDialogVisible" @saved="onDeeplSaved" />
    <GeminiChatDrawer
      ref="geminiChatDrawer"
      :visible.sync="geminiChatVisible"
      @insert-text="onInsertGeminiText"
      @open-settings="onOpenGeminiSettings"
    />
    <AccountDialog
      :visible.sync="accountDialogVisible"
      :focus-section="accountFocusSection"
      @settings-changed="onAccountSettingsChanged"
      @open-section="onOpenAccountSection"
      @open-login="loginDialogVisible = true"
    />
    <LoginDialog
      :visible.sync="loginDialogVisible"
      @login="onAccountSettingsChanged"
      @logout="onAccountSettingsChanged"
      @settings-changed="onAccountSettingsChanged"
      @open-settings="accountDialogVisible = true"
    />
    <AiSuggestionsPanel
      :visible="aiSuggestionsVisible"
      :suggestions="aiSuggestions"
      @accept="onAcceptAiSuggestion"
      @accept-all="onAcceptAllAiSuggestions"
      @reject="onRejectAiSuggestion"
      @regenerate="onRegenerateAiSuggestion"
      @clear="aiSuggestions = []"
      @close="aiSuggestionsVisible = false"
    />
    <ImageGenDialog
      :visible.sync="imageGenVisible"
      @insert="onInsertGeneratedImage"
      @open-settings="cfAiDialogVisible = true"
    />
    <VoiceDialog
      :visible.sync="voiceDialogVisible"
      @insert-text="onVoiceInsertText"
      @run-command="onVoiceRunCommand"
      @open-settings="cfAiDialogVisible = true"
    />
    <KnowledgeDialog
      :visible.sync="knowledgeVisible"
      :current-title="knowledgeTitle"
      :current-content="knowledgeContent"
      @insert-text="onInsertKnowledgeText"
      @open-login="loginDialogVisible = true"
    />
    <SaveConfirmDialog
      :visible="savePromptVisible"
      :busy="savePromptBusy"
      :error="savePromptError"
      @save="onSavePromptSave"
      @discard="onSavePromptDiscard"
      @cancel="onSavePromptCancel"
    />
  </div>
</template>

<script>
import Vditor from 'vditor'
import HeaderNav from './partials/HeaderNav'
import { danyaTransform } from '@helper/danyaTransform'
import { bindVegaAutoRender } from '@helper/vegaRenderer'
import { bindInfographicAutoRender } from '@helper/infographicRenderer'
import { applyCodeLineNumbersTo } from '@helper/codeLineNumbers'
import { applyIrDanyaEnhance } from '@helper/irDanyaEnhance'
import { applyOutlineCollapse } from '@helper/outlineCollapse'
import { bindAlertDirectEdit } from '@helper/alertDirectEdit'
import { bindAlertEnterContinuation } from '@helper/alertEnterContinuation'
import { bindCodeCopy } from '@helper/codeCopy'
import { applyInlineFormatToggle } from '@helper/inlineFormatToggle'
import { YUQUE_TOOLBAR, applyYuqueToolbarIcons } from '@helper/yuqueToolbar'
import { applyYuqueAction, bindYuqueExtraMenus, restoreCaretRange } from '@helper/yuqueExtras'
import StatusBar from '@components/StatusBar'
import FileSidebar from '@components/FileSidebar'
import WebDavDialog from '@components/WebDavDialog'
import PicgoDialog from '@components/PicgoDialog'
import CfAiDialog from '@components/CfAiDialog'
import DeepLDialog from '@components/DeepLDialog'
import GeminiChatDrawer from '@components/GeminiChatDrawer'
import AccountDialog from '@components/AccountDialog'
import LoginDialog from '@components/LoginDialog'
import AiSuggestionsPanel from '@components/AiSuggestionsPanel'
import ImageGenDialog from '@components/ImageGenDialog'
import VoiceDialog from '@components/VoiceDialog'
import KnowledgeDialog from '@components/KnowledgeDialog'
import SaveConfirmDialog from '@components/SaveConfirmDialog'
import { getAccountConfig, getAccountSession, syncLocalSettingsToCloud } from '@helper/accountSync'
import { getPicgoConfig, insertImageWithPicgo } from '@helper/picgo'
import { getCfAiConfig } from '@helper/cfAi'
import { getAiTaskMeta, isAiRouterReady, runAiTask } from '@helper/aiRouter'
import { getDeeplConfig, isDeeplReady, translateWithDeepl } from '@helper/deepl'
import { getTheme } from '@helper/theme'
import {
  createDocument,
  deleteDocument,
  getDocumentContent,
  getDocuments,
  initDocuments,
  renameDocument,
  saveDocumentContent,
  sanitizeFileName,
  setActiveDocument
} from '@helper/documents'
import {
  clearSyncedTitle,
  collectCloudDocuments,
  createWebDavFolder,
  deleteWebDav,
  downloadWebDav,
  getSyncedDir,
  getSyncedHash,
  getSyncedTitle,
  getWebDavConfig,
  hashContent,
  isWebDavReady,
  listWebDavTree,
  resolveVirtualDir,
  setSyncedTitle,
  uploadWebDav
} from '@helper/webdav'
import { exportStandaloneHtml, downloadTextFile } from '@helper/exportHtml'
import { exportWordDocument } from '@helper/exportWord'

// 翻译语言：菜单与语音支持的四种目标语言，DeepL 目标代码与界面中文名在这里统一维护
const TRANSLATE_LABELS = { zh: '简体中文', en: '英文', ja: '日文', ko: '韩文' }
const DEEPL_TARGET_CODES = { zh: 'ZH', en: 'EN-US', ja: 'JA', ko: 'KO' }

// 从 Markdown 源码提取标题，生成侧栏大纲（跳过代码围栏内的 # 行）
function parseHeadings(text) {
  const lines = String(text || '').split('\n')
  const headings = []
  let fence = ''
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fenceMatch) {
      const mark = fenceMatch[1][0]
      if (!fence) fence = mark
      else if (fence === mark) fence = ''
      continue
    }
    if (fence) continue
    const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (!match) continue
    const title = match[2]
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim()
    if (!title) continue
    headings.push({ level: match[1].length, text: title, index: headings.length })
  }
  return headings
}

const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6'
const PREVIEW_HEADING_SELECTOR =
  '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, ' +
  '.vditor-reset h4, .vditor-reset h5, .vditor-reset h6'
// 只匹配源码视图中标题行的正文 span，避免语法高亮把行内 span.hN 也算成标题
const SV_HEADING_SELECTOR =
  'span[data-type="text"].h1, span[data-type="text"].h2, ' +
  'span[data-type="text"].h3, span[data-type="text"].h4, ' +
  'span[data-type="text"].h5, span[data-type="text"].h6'

export default {
  name: 'index-page',

  data() {
    return {
      isLoading: true,
      isMobile: window.innerWidth <= 960,
      vditor: null,
      saved: true,
      wordCount: 0,
      cursorLine: 1,
      cursorCol: 1,
      syncScroll: true,
      documents: [],
      activeDocId: '',
      headings: [],
      activeHeading: -1,
      sidebarTab: 'files',
      renameTarget: null,
      lineNumbers: false,
      manualSaving: false,
      webdavConfig: getWebDavConfig(),
      webdavDialogVisible: false,
      cloudDocuments: [],
      cloudTree: null,
      cloudLoading: false,
      cloudOpening: false,
      cloudFolderBusy: false,
      cloudError: '',
      activeCloudTitle: '',
      activeCloudDir: '',
      picgoConfig: getPicgoConfig(),
      picgoDialogVisible: false,
      cfAiConfig: getCfAiConfig(),
      cfAiDialogVisible: false,
      deeplConfig: getDeeplConfig(),
      deeplDialogVisible: false,
      geminiChatVisible: false,
      accountDialogVisible: false,
      accountFocusSection: '',
      loginDialogVisible: false,
      aiSuggestionsVisible: false,
      aiSuggestions: [],
      imageGenVisible: false,
      voiceDialogVisible: false,
      knowledgeVisible: false,
      knowledgeTitle: '',
      knowledgeContent: '',
      accountSession: getAccountSession(),
      aiBusy: false,
      webdavStatus: '',
      webdavMessage: '',
      savePromptVisible: false,
      savePromptBusy: false,
      savePromptError: '',
      lastText: '',
      wordExporting: false
    }
  },

  computed: {
    activeDocTitle() {
      const doc = this.documents.find(item => item.id === this.activeDocId)
      return doc ? doc.title : '未命名文档'
    },
    accountEnabled() {
      return !!(this.accountSession && this.accountSession.token)
    },
    cloudConfigured() {
      return isWebDavReady(this.webdavConfig)
    },
    activeCloudDocDir() {
      return getSyncedDir(this.activeDocId) || resolveVirtualDir(this.webdavConfig)
    }
  },

  watch: {
    syncScroll(value) {
      if (value) this.syncPreviewToEditor()
    },
    accountDialogVisible(value) {
      if (!value) this.accountFocusSection = ''
    }
  },

  created() {
    const store = initDocuments()
    this.documents = store.list
    this.activeDocId = store.activeId
    try {
      const savedTab = localStorage.getItem('vditorSidebarTab')
      if (savedTab === 'files' || savedTab === 'outline') this.sidebarTab = savedTab
    } catch (e) {
      /* 忽略读取失败 */
    }
    this.lastText = ''
    this.savedTimer = 0
    this.statsTimer = 0
    this.selectionRaf = 0
    this.webdavTimer = 0
    this.webdavLastText = ''
    this.webdavSeq = 0
    this.webdavLastError = ''
    this.webdavPending = null
    this.docSaveTimer = 0
    this.pendingContent = null
    this.renameSeq = 0
    this.pendingLeave = null
    this.skipBeforeUnload = false
    this.lineNumberRaf = 0
    this.lineNumberObserver = null
    try {
      this.lineNumbers = localStorage.getItem('vditorLineNumbers') === '1'
    } catch (e) {
      this.lineNumbers = false
    }
  },

  components: {
    HeaderNav,
    StatusBar,
    FileSidebar,
    WebDavDialog,
    PicgoDialog,
    CfAiDialog,
    DeepLDialog,
    GeminiChatDrawer,
    AccountDialog,
    LoginDialog,
    AiSuggestionsPanel,
    ImageGenDialog,
    VoiceDialog,
    KnowledgeDialog,
    SaveConfirmDialog
  },

  mounted() {
    this.initVditor()
    this.bindStatusBar()
    this.bindRefreshShortcuts()
    this.loadCloudDocuments()
    window.addEventListener('beforeunload', this.onBeforeUnload)
    window.addEventListener('message', this.onPptDocMessage)
    window.addEventListener('storage', this.onPptDocStorage)
    this.$nextTick(() => {
      this.isLoading = false
    })
  },

  beforeDestroy() {
    this.flushDocumentSave()
    clearTimeout(this.savedTimer)
    clearTimeout(this.webdavTimer)
    clearTimeout(this.docSaveTimer)
    clearInterval(this.statsTimer)
    if (this.selectionRaf) cancelAnimationFrame(this.selectionRaf)
    document.removeEventListener('selectionchange', this.onSelectionChange)
    window.removeEventListener('beforeunload', this.onBeforeUnload)
    window.removeEventListener('message', this.onPptDocMessage)
    window.removeEventListener('storage', this.onPptDocStorage)
    window.removeEventListener('keydown', this.onRefreshKeydown, true)
    window.removeEventListener('resize', this.onLineNumberResize)
    if (this.lineNumberRaf) cancelAnimationFrame(this.lineNumberRaf)
    if (this.lineNumberObserver) this.lineNumberObserver.disconnect()
    const root = document.getElementById('vditor')
    if (root) {
      const sv = root.querySelector('.vditor-sv')
      if (sv) sv.removeEventListener('scroll', this.onEditorScroll)
      root.removeEventListener('click', this.onToolbarModeClick, true)
    }
  },

  // 站内路由跳转前检查云端是否还有未同步的更改
  beforeRouteLeave(to, from, next) {
    this.flushDocumentSave()
    if (this.skipBeforeUnload) {
      next()
      return
    }
    this.requestLeave(() => next())
  },

  methods: {
    onPptDocMessage(event) {
      const data = event && event.data
      if (!data || data.type !== 'ppt-doc-updated') return
      if (data.id && data.id !== this.activeDocId) return
      this.applyPptDocUpdate(data.content)
    },
    onPptDocStorage(event) {
      if (event.key !== 'pptDocSync' || !event.newValue) return
      try {
        const data = JSON.parse(event.newValue)
        if (data.id && data.id !== this.activeDocId) return
        this.applyPptDocUpdate(data.content)
      } catch (e) {
        // 忽略无效同步数据
      }
    },
    applyPptDocUpdate(content) {
      if (typeof content !== 'string' || !this.vditor) return
      if (this.vditor.getValue() === content) return
      this.pendingContent = null
      this.loadDocumentIntoEditor(this.activeDocId, content)
      saveDocumentContent(this.activeDocId, content)
      this.$message({ type: 'success', message: 'PPT 中的修改已同步到源码' })
    },
    // 文档出现 echarts 代码块时提前加载 6.1.0，避免 Vditor 退回内置的旧版
    ensureEchartsFor(text) {
      if (typeof text !== 'string' || !/```\s*echarts\b/.test(text)) return
      if (typeof window.__loadEcharts === 'function') window.__loadEcharts()
    },
    initVditor() {
      const initialTheme = getTheme()
      const initialContent = getDocumentContent(this.activeDocId)
      this.ensureEchartsFor(initialContent)
      const options = {
        cdn: 'https://cdn.jsdmirror.com/npm/vditor@3.4.6',
        value: initialContent,
        cache: { enable: false },
        width: '100%',
        height: '0',
        tab: '\t',
        counter: '999999',
        typewriterMode: true,
        mode: 'sv',
        placeholder: '✍ 开始你的写作之旅吧！',
        theme: initialTheme === 'dark' ? 'dark' : 'classic',
        input: text => {
          this.ensureEchartsFor(text)
          this.applyStats(text)
        },
        after: () => {
          this.initStats()
          this.bindSyncScroll()
          this.initLineNumbers()
          this.fixVditorA11y()
        },
        // 参考语雀菜单栏重排，移除「更多」下拉并补齐下划线、上下标、颜色、对齐等按钮
        toolbar: YUQUE_TOOLBAR.map(item => {
          if (!item || typeof item !== 'object') return item
          if (item.name === 'underline') {
            return Object.assign({}, item, { click: () => this.applyUnderline() })
          }
          if (item.yuqueAction) {
            return Object.assign({}, item, {
              click: () => {
                const btn = document.querySelector(
                  `#vditor .vditor-toolbar__item button[data-type="${item.name}"]`
                )
                applyYuqueAction(this.vditor, item.yuqueAction, btn, {
                  localImageHandler: file => this.handleImageFiles([file]),
                  onCfAiAction: (action, selected) => this.runCfAiAction(action, selected),
                  onDeeplAction: (scope, target, selected) =>
                    this.runDeeplAction(scope, target, selected)
                })
              }
            })
          }
          return item
        }),
        preview: {
          delay: 100,
          show: !this.isMobile,
          // 默认桌面版预览，隐藏设备切换栏（Desktop / Tablet / Mobile/Wechat / 公众号 / 知乎）
          actions: [],
          math: { engine: 'KaTeX', inlineDigit: true, macros: {} },
          transform: danyaTransform,
          cdn: 'https://cdn.jsdmirror.com/npm/vditor@3.4.6',
          theme: {
            current: initialTheme === 'dark' ? 'dark' : 'light',
            path: `${process.env.BASE_URL}vditor-content-theme`
          }
        },
        outline: false,
        upload: {
          max: 5 * 1024 * 1024,
          // 仅作为 Vditor 开启粘贴图片上传的开关，实际上传由 handler 接管
          url: '/picgo-upload',
          handler: files => this.handleImageFiles(files)
        }
      }
      this.vditor = new Vditor('vditor', options)
      applyYuqueToolbarIcons(document.getElementById('vditor'))
      bindYuqueExtraMenus(document.getElementById('vditor'))
      applyOutlineCollapse(document.getElementById('vditor'))
      this.fixVditorA11y()
      bindVegaAutoRender(document.getElementById('vditor'))
      bindInfographicAutoRender(document.getElementById('vditor'))
      this.bindChartResize()
      this.bindPreviewCheckbox()
      bindAlertDirectEdit(document.getElementById('vditor'), () => this.vditor)
      bindAlertEnterContinuation(document.getElementById('vditor'), () => this.vditor)
      bindCodeCopy(document.getElementById('vditor'))
      this.bindInlineToggle()
      this.bindEmojiPanel()
      this.bindModeShortcuts()
      this.vditor.focus()
    },
    // 状态栏：字数统计、保存状态与光标行列
    initStats() {
      if (!this.vditor) return
      const text = this.vditor.getValue() || ''
      this.lastText = text
      this.wordCount = text.replace(/\s+/g, '').length
      this.saved = true
      this.updateHeadings(text)
    },
    applyStats(text) {
      const value = typeof text === 'string' ? text : ''
      if (value === this.lastText) return
      this.lastText = value
      this.wordCount = value.replace(/\s+/g, '').length
      this.saved = false
      this.updateHeadings(value)
      this.queueDocumentSave(value)
      this.scheduleLineNumbers()
      clearTimeout(this.savedTimer)
      this.savedTimer = setTimeout(() => {
        this.saved = true
      }, 600)
      this.scheduleWebDavUpload(value)
    },
    updateHeadings(text) {
      this.headings = parseHeadings(text)
      if (this.activeHeading >= this.headings.length) this.activeHeading = -1
    },
    // 本地多文档：正文延迟写入 localStorage，切换、新建、删除或关闭页面前立即落盘
    queueDocumentSave(text) {
      this.pendingContent = text
      clearTimeout(this.docSaveTimer)
      this.docSaveTimer = setTimeout(() => this.flushDocumentSave(), 300)
    },
    flushDocumentSave() {
      clearTimeout(this.docSaveTimer)
      if (this.pendingContent === null || !this.activeDocId) return
      const text = this.pendingContent
      this.pendingContent = null
      const updated = saveDocumentContent(this.activeDocId, text)
      if (!updated) return
      const doc = this.documents.find(item => item.id === this.activeDocId)
      if (doc) doc.updatedAt = updated.updatedAt
    },
    onBeforeUnload(event) {
      this.flushDocumentSave()
      if (this.skipBeforeUnload) return
      if (!this.isCloudDirty()) return
      // 浏览器不允许自定义离开弹窗，这里触发原生确认框作为关闭标签页或刷新按钮的兜底
      event.preventDefault()
      event.returnValue = ''
      return ''
    },
    // 云端是否还有未同步的更改：启用 WebDAV 后，当前内容与最近一次成功上传的内容不一致
    isCloudDirty() {
      if (!isWebDavReady(this.webdavConfig) || !this.vditor) return false
      const text = this.vditor.getValue() || ''
      const hash = getSyncedHash(this.activeDocId)
      if (!hash) return !!text.trim()
      return hashContent(text) !== hash
    },
    // 离开页面前的统一入口：有未同步更改时弹出保存提示，否则直接执行离开动作
    requestLeave(proceed) {
      if (!this.isCloudDirty()) {
        proceed()
        return
      }
      this.pendingLeave = proceed
      this.savePromptError = ''
      this.savePromptBusy = false
      this.savePromptVisible = true
    },
    reloadPage() {
      this.skipBeforeUnload = true
      this.flushDocumentSave()
      window.location.reload()
    },
    // 拦截 F5 与 Ctrl/Cmd+R，让刷新也走自定义保存提示；浏览器刷新按钮仍由原生确认框兜底
    bindRefreshShortcuts() {
      this.onRefreshKeydown = event => {
        if (event.isComposing || event.defaultPrevented) return
        const key = (event.key || '').toLowerCase()
        const isReloadKey = key === 'f5' || ((event.ctrlKey || event.metaKey) && key === 'r')
        if (!isReloadKey) return
        if (!this.isCloudDirty()) return
        event.preventDefault()
        event.stopPropagation()
        this.requestLeave(() => this.reloadPage())
      }
      window.addEventListener('keydown', this.onRefreshKeydown, true)
    },
    finishSavePrompt() {
      this.savePromptVisible = false
      this.savePromptError = ''
      this.savePromptBusy = false
      const proceed = this.pendingLeave
      this.pendingLeave = null
      if (typeof proceed === 'function') proceed()
    },
    async onSavePromptSave() {
      if (this.savePromptBusy) return
      this.flushDocumentSave()
      if (!isWebDavReady(this.webdavConfig)) {
        this.finishSavePrompt()
        return
      }
      this.savePromptBusy = true
      this.savePromptError = ''
      const docId = this.activeDocId
      const title = this.activeDocTitle
      const text = this.vditor ? this.vditor.getValue() || '' : ''
      clearTimeout(this.webdavTimer)
      this.webdavSeq += 1
      this.webdavStatus = 'saving'
      this.webdavMessage = '正在上传到云端'
      try {
        const dir = this.activeCloudDocDir
        await uploadWebDav(this.webdavConfig, text, title, dir)
        setSyncedTitle(docId, title, hashContent(text), dir)
        this.webdavLastText = text
        this.webdavLastError = ''
        this.webdavStatus = 'saved'
        this.webdavMessage = '已同步到云端'
        this.finishSavePrompt()
      } catch (e) {
        const message = e.message || String(e)
        this.webdavStatus = 'error'
        this.webdavMessage = message
        this.savePromptError = '保存失败：' + message
        this.savePromptBusy = false
      }
    },
    onSavePromptDiscard() {
      // 丢弃：不再上传云端，直接继续离开；本地已自动保存的草稿保留
      this.finishSavePrompt()
    },
    onSavePromptCancel() {
      if (this.savePromptBusy) return
      this.savePromptVisible = false
      this.savePromptError = ''
      this.pendingLeave = null
    },
    // 把指定文档载入编辑器，并重置统计、大纲与云端状态
    loadDocumentIntoEditor(id, text) {
      const value = typeof text === 'string' ? text : ''
      this.ensureEchartsFor(value)
      // Vditor 空文档的 getValue 返回换行符，提前按相同值记录避免误判为未保存
      const fallback = value || '\n'
      this.activeDocId = id
      this.lastText = fallback
      this.wordCount = value.replace(/\s+/g, '').length
      this.saved = true
      this.cursorLine = 1
      this.cursorCol = 1
      this.activeHeading = -1
      this.updateHeadings(value)
      clearTimeout(this.webdavTimer)
      this.webdavSeq += 1
      this.webdavPending = null
      this.webdavLastText = fallback
      this.webdavStatus = ''
      this.webdavMessage = ''
      this.webdavLastError = ''
      let needsSync = false
      if (this.vditor) {
        this.vditor.setValue(value, true)
        const normalized = this.vditor.getValue() || ''
        this.lastText = normalized
        this.wordCount = normalized.replace(/\s+/g, '').length
        needsSync =
          isWebDavReady(this.webdavConfig) &&
          !!normalized.trim() &&
          hashContent(normalized) !== getSyncedHash(id)
        this.webdavLastText = needsSync ? '' : normalized
        const root = document.getElementById('vditor')
        if (root) {
          const sv = root.querySelector('.vditor-sv')
          if (sv) sv.scrollTop = 0
          this.setPreviewScrollTop(0)
        }
      }
      if (needsSync) this.scheduleWebDavUpload(this.lastText, 0)
      this.scheduleLineNumbers()
    },
    onSelectDocument(id) {
      if (!this.vditor || id === this.activeDocId) return
      if (!this.documents.some(doc => doc.id === id)) return
      this.flushDocumentSave()
      this.flushPendingWebDav()
      setActiveDocument(id)
      this.loadDocumentIntoEditor(id, getDocumentContent(id))
      this.activeCloudTitle = getSyncedTitle(id) || ''
      this.vditor.focus()
    },
    onCreateDocument() {
      if (!this.vditor) return
      this.flushDocumentSave()
      this.flushPendingWebDav()
      const result = createDocument()
      this.documents = result.list
      // 在云端目录树中选定某个文件夹后新建的文档，自动归属到该文件夹
      const dir = this.activeCloudDir || resolveVirtualDir(this.webdavConfig)
      if (isWebDavReady(this.webdavConfig) && dir) {
        setSyncedTitle(result.activeId, result.doc.title, '', dir)
      }
      this.loadDocumentIntoEditor(result.activeId, '')
      this.activeCloudTitle = ''
      this.sidebarTab = 'files'
      this.renameSeq += 1
      this.renameTarget = { id: result.doc.id, seq: this.renameSeq }
    },
    onRenameDocument({ id, title }) {
      const doc = this.documents.find(item => item.id === id)
      if (!doc) return
      const clean = String(title || '')
        .trim()
        .slice(0, 60)
      if (!clean || clean === doc.title) return
      const oldTitle = doc.title
      const updated = renameDocument(id, clean)
      if (!updated) return
      this.documents = getDocuments()
      if (!isWebDavReady(this.webdavConfig) || !getSyncedTitle(id)) return
      if (updated.title === oldTitle) return
      const content =
        id === this.activeDocId ? this.vditor.getValue() || '' : getDocumentContent(id)
      if (id === this.activeDocId) {
        clearTimeout(this.webdavTimer)
        this.webdavSeq += 1
      }
      this.syncRenamedDocument(updated, oldTitle, content)
    },
    async syncRenamedDocument(doc, oldTitle, content) {
      const config = this.webdavConfig
      const dir = getSyncedDir(doc.id) || resolveVirtualDir(config)
      try {
        await uploadWebDav(config, content, doc.title, dir)
        setSyncedTitle(doc.id, doc.title, hashContent(content), dir)
        if (oldTitle && oldTitle !== doc.title) {
          await deleteWebDav(config, oldTitle, dir)
        }
        if (doc.id === this.activeDocId) {
          this.webdavLastText = content
          this.webdavLastError = ''
          this.webdavStatus = 'saved'
          this.webdavMessage = '已同步到云端'
          this.activeCloudTitle = doc.title
        }
        this.loadCloudDocuments()
      } catch (e) {
        if (doc.id === this.activeDocId) {
          this.webdavStatus = 'error'
          this.webdavMessage = e.message || String(e)
        }
      }
    },
    onDeleteDocument(id) {
      const doc = this.documents.find(item => item.id === id)
      if (!doc) return
      const wasActive = id === this.activeDocId
      if (wasActive) {
        this.flushDocumentSave()
        this.flushPendingWebDav()
      }
      const syncedTitle = getSyncedTitle(id)
      const syncedDir = getSyncedDir(id)
      const store = deleteDocument(id)
      if (!store) return
      this.documents = store.list
      clearSyncedTitle(id)
      if (isWebDavReady(this.webdavConfig) && syncedTitle) {
        deleteWebDav(this.webdavConfig, syncedTitle, syncedDir).then(() =>
          this.loadCloudDocuments()
        )
      }
      if (!wasActive) return
      this.loadDocumentIntoEditor(store.activeId, getDocumentContent(store.activeId))
      this.activeCloudTitle = getSyncedTitle(store.activeId) || ''
      if (this.vditor) this.vditor.focus()
    },
    // 以滚动容器视口为基准计算目标偏移，避免 offsetParent 不是滚动容器导致定位偏差
    scrollToHeadingTarget(container, target, offset) {
      if (!container || !target) return
      const cRect = container.getBoundingClientRect()
      const tRect = target.getBoundingClientRect()
      const top = Math.max(container.scrollTop + tRect.top - cRect.top - offset, 0)
      const allow = container.__allowProgrammaticScroll
      if (allow !== undefined) container.__allowProgrammaticScroll = true
      try {
        container.scrollTop = top
      } finally {
        if (allow !== undefined) container.__allowProgrammaticScroll = allow
      }
    },
    onSelectHeading(index) {
      this.activeHeading = index
      const root = document.getElementById('vditor')
      if (!root || !this.vditor) return
      const mode = this.vditor.getCurrentMode()
      if (mode === 'sv') {
        const preview = root.querySelector('.vditor-preview')
        const sv = root.querySelector('.vditor-sv')
        const previewTarget = preview && preview.querySelectorAll(PREVIEW_HEADING_SELECTOR)[index]
        const svTarget = sv && sv.querySelectorAll(SV_HEADING_SELECTOR)[index]
        this.scrollToHeadingTarget(preview, previewTarget, 16)
        this.scrollToHeadingTarget(sv, svTarget, 48)
        // Vditor 的同步滚动监听会在 scroll 事件里回写另一侧，下一帧再对齐一次，确保两边同步落位
        requestAnimationFrame(() => {
          this.scrollToHeadingTarget(sv, svTarget, 48)
          this.scrollToHeadingTarget(preview, previewTarget, 16)
        })
        return
      }
      const editable = root.querySelector(
        mode === 'ir' ? '.vditor-ir > .vditor-reset' : '.vditor-wysiwyg > .vditor-reset'
      )
      if (!editable) return
      const scroller = [editable, editable.parentElement, root.querySelector('.vditor-content')].find(
        el => el && el.scrollHeight > el.clientHeight + 4
      ) || editable
      this.scrollToHeadingTarget(scroller, editable.querySelectorAll(HEADING_SELECTOR)[index], 16)
    },
    // 顶栏保存按钮：立即落盘并触发一次云端同步，跳过自动上传的延迟等待
    async onSaveDocument() {
      if (this.manualSaving) return
      this.syncStats()
      this.flushDocumentSave()
      clearTimeout(this.savedTimer)
      this.saved = true
      if (!isWebDavReady(this.webdavConfig)) {
        const text = this.vditor ? this.vditor.getValue() || '' : ''
        downloadTextFile(
          `${sanitizeFileName(this.activeDocTitle)}.md`,
          text,
          'text/markdown;charset=utf-8'
        )
        this.$message({ type: 'success', message: '已保存到本地并下载 Markdown 文件' })
        return
      }
      this.manualSaving = true
      clearTimeout(this.webdavTimer)
      this.webdavSeq += 1
      const seq = this.webdavSeq
      this.webdavPending = null
      const docId = this.activeDocId
      const title = this.activeDocTitle
      const text = this.vditor ? this.vditor.getValue() || '' : ''
      const dir = this.activeCloudDocDir
      this.webdavStatus = 'saving'
      this.webdavMessage = '正在上传到云端'
      try {
        await uploadWebDav(this.webdavConfig, text, title, dir)
        setSyncedTitle(docId, title, hashContent(text), dir)
        if (seq !== this.webdavSeq) {
          this.$message({ type: 'success', message: '已保存到本地' })
          return
        }
        this.webdavLastText = text
        this.webdavLastError = ''
        this.webdavStatus = 'saved'
        this.webdavMessage = '已同步到云端'
        this.activeCloudTitle = title
        this.loadCloudDocuments()
        this.$message({ type: 'success', message: '已保存到本地并同步到云端' })
      } catch (e) {
        const message = e.message || String(e)
        if (seq === this.webdavSeq) {
          this.webdavStatus = 'error'
          this.webdavMessage = message
          this.webdavLastError = message
        }
        this.$message({ type: 'error', message: '已保存到本地，云端同步失败：' + message })
      } finally {
        this.manualSaving = false
      }
    },
    // 顶栏清空按钮：只清空当前文档正文，不改变文档列表与标题，并同步本地与云端
    onClearDocument() {
      if (!this.vditor) return
      this.vditor.setValue('', true)
      const text = this.vditor.getValue() || ''
      this.lastText = text
      this.wordCount = 0
      this.saved = true
      this.activeHeading = -1
      this.updateHeadings('')
      clearTimeout(this.savedTimer)
      clearTimeout(this.docSaveTimer)
      this.pendingContent = null
      saveDocumentContent(this.activeDocId, '')
      this.scheduleLineNumbers()
      this.scheduleWebDavUpload('', 0)
      this.vditor.focus()
      this.$message({ type: 'success', message: '已清空当前文档内容' })
    },
    // WebDAV 自动保存：打开设置弹窗
    onOpenWebDav() {
      this.webdavDialogVisible = true
    },
    // 登录 GitHub 后，任意设置保存都自动加密同步到 Cloudflare KV
    async syncSettingsIfLoggedIn() {
      if (!this.accountEnabled) return
      const result = await syncLocalSettingsToCloud(getAccountConfig())
      if (result.synced) {
        this.$message({ type: 'success', message: '设置已加密同步到 Cloudflare 云端' })
      } else if (result.error) {
        this.$message({
          type: 'warning',
          message:
            '本机设置已保存，云端同步失败：' +
            ((result.error && result.error.message) || '未知错误')
        })
      }
    },
    // 保存 WebDAV 配置后，若已启用则立即同步当前文档
    onWebDavSaved(config) {
      this.webdavConfig = config
      this.syncSettingsIfLoggedIn()
      if (!isWebDavReady(config)) {
        clearTimeout(this.webdavTimer)
        this.webdavSeq += 1
        this.webdavPending = null
        this.webdavStatus = ''
        this.webdavMessage = ''
        this.webdavLastText = ''
        this.cloudDocuments = []
        this.cloudTree = null
        this.cloudError = ''
        this.activeCloudTitle = ''
        this.activeCloudDir = ''
        return
      }
      const text = this.vditor ? this.vditor.getValue() || '' : ''
      this.webdavLastText = ''
      this.webdavLastError = ''
      this.webdavPending = null
      this.activeCloudDir = ''
      this.loadCloudDocuments()
      this.scheduleWebDavUpload(text, 0)
    },
    // 读取云端目录树与其中的 Markdown 文档，供左侧文件夹树展示
    async loadCloudDocuments() {
      if (!isWebDavReady(this.webdavConfig)) {
        this.cloudDocuments = []
        this.cloudTree = null
        this.cloudError = ''
        this.cloudLoading = false
        this.activeCloudTitle = ''
        this.activeCloudDir = ''
        return
      }
      this.cloudLoading = true
      this.cloudError = ''
      try {
        const tree = await listWebDavTree(this.webdavConfig)
        this.cloudTree = tree
        this.cloudDocuments = collectCloudDocuments(tree)
      } catch (e) {
        this.cloudDocuments = []
        this.cloudTree = null
        this.cloudError = '读取云端目录失败：' + ((e && e.message) || '未知错误')
      } finally {
        this.cloudLoading = false
      }
    },
    onSelectCloudDir(dir) {
      this.activeCloudDir = dir
    },
    async onCreateCloudFolder({ dir, name }) {
      if (this.cloudFolderBusy || !isWebDavReady(this.webdavConfig)) return
      this.cloudFolderBusy = true
      this.cloudError = ''
      try {
        const created = await createWebDavFolder(this.webdavConfig, dir, name)
        await this.loadCloudDocuments()
        this.activeCloudDir = String(created.path || '').replace(/\/+$/, '')
        this.$message({ type: 'success', message: `已新建文件夹「${name}」` })
      } catch (e) {
        this.cloudError = '新建文件夹失败：' + ((e && e.message) || '未知错误')
        this.$message({ type: 'error', message: this.cloudError })
      } finally {
        this.cloudFolderBusy = false
      }
    },
    // 拖拽文档到文件夹：草稿仅调整归属目录，云端文档先写入新路径再清理旧路径
    async onMoveCloudItem(item) {
      if (!item || !item.targetDir || this.cloudFolderBusy || !isWebDavReady(this.webdavConfig)) return
      const { kind, id, title, dir, filePath, localDoc, targetDir } = item
      if (!title || dir === targetDir) return
      const folderName = String(targetDir).split('/').pop() || '云端根目录'
      if (kind === 'local-file') {
        if (!id) return
        this.flushDocumentSave()
        setSyncedTitle(id, title, getSyncedHash(id), targetDir)
        if (id === this.activeDocId) this.activeCloudDir = targetDir
        this.$message({ type: 'success', message: `已移动到「${folderName}」` })
        return
      }
      if (this.cloudDocuments.some(doc => doc.dir === targetDir && doc.title === title)) {
        this.$message({ type: 'warning', message: `目标文件夹已存在同名文档「${title}」` })
        return
      }
      this.cloudFolderBusy = true
      this.cloudError = ''
      const config = this.webdavConfig
      const activeLocal = !!(localDoc && localDoc.id === this.activeDocId)
      try {
        this.flushDocumentSave()
        let content
        if (activeLocal && this.vditor) {
          content = this.vditor.getValue() || ''
          clearTimeout(this.webdavTimer)
          this.webdavSeq += 1
          this.webdavPending = null
        } else {
          content = await downloadWebDav(config, filePath)
        }
        await uploadWebDav(config, content, title, targetDir)
        const removed = await deleteWebDav(config, title, dir)
        if (!removed.ok && removed.status !== 404) {
          this.$message({
            type: 'warning',
            message: '文档已保存到新位置，但旧位置删除失败，可刷新后手动清理'
          })
        }
        if (localDoc) {
          setSyncedTitle(localDoc.id, title, hashContent(content), targetDir)
          if (activeLocal) {
            this.webdavLastText = content
            this.webdavLastError = ''
            this.webdavStatus = 'saved'
            this.webdavMessage = '已同步到云端'
            this.activeCloudTitle = title
          }
        }
        await this.loadCloudDocuments()
        this.activeCloudDir = targetDir
        this.$message({ type: 'success', message: `已移动「${title}」到「${folderName}」` })
      } catch (e) {
        this.cloudError = '移动文档失败：' + ((e && e.message) || '未知错误')
        this.$message({ type: 'error', message: this.cloudError })
      } finally {
        this.cloudFolderBusy = false
      }
    },
    // 打开云端文档：下载正文载入编辑器，并在本地建立同名文档以便继续编辑与同步
    async onOpenCloudDocument(doc) {
      if (!this.vditor || !doc || this.cloudOpening) return
      if (!isWebDavReady(this.webdavConfig)) {
        this.$message({ type: 'warning', message: '请先配置 WebDAV 再打开云端文档' })
        return
      }
      this.cloudOpening = true
      this.flushDocumentSave()
      this.flushPendingWebDav()
      try {
        const content = await downloadWebDav(this.webdavConfig, doc.filePath)
        const title = doc.title || '未命名文档'
        const local = this.documents.find(item => item.title === title)
        let targetId = ''
        if (local) {
          const localText =
            local.id === this.activeDocId
              ? this.vditor.getValue() || ''
              : getDocumentContent(local.id)
          if (localText.trim() && localText !== content) {
            try {
              await this.$confirm(
                `本地已有同名文档「${title}」，打开云端版本会覆盖本地内容，是否继续？`,
                '打开云端文档',
                { type: 'warning', confirmButtonText: '覆盖本地', cancelButtonText: '取消' }
              )
            } catch (e) {
              return
            }
          }
          this.flushDocumentSave()
          this.flushPendingWebDav()
          saveDocumentContent(local.id, content)
          setActiveDocument(local.id)
          targetId = local.id
        } else {
          const created = createDocument(title)
          this.documents = created.list
          saveDocumentContent(created.doc.id, content)
          targetId = created.doc.id
        }
        this.loadDocumentIntoEditor(targetId, content)
        // 云端内容与本地保持一致，不触发额外上传
        clearTimeout(this.webdavTimer)
        this.webdavSeq += 1
        this.webdavPending = null
        this.webdavLastText = this.lastText
        this.webdavStatus = 'saved'
        this.webdavMessage = '已同步到云端'
        setSyncedTitle(targetId, title, hashContent(this.lastText), doc.dir)
        this.activeCloudTitle = title
        this.activeCloudDir = doc.dir
        this.sidebarTab = 'files'
        this.$message({ type: 'success', message: `已打开云端文档「${title}」` })
        this.vditor.focus()
      } catch (e) {
        this.$message({
          type: 'error',
          message: '打开云端文档失败：' + ((e && e.message) || '未知错误')
        })
      } finally {
        this.cloudOpening = false
      }
    },
    // 内容变化后延迟上传，避免连续输入时频繁请求
    scheduleWebDavUpload(text, delay = 2000) {
      if (!isWebDavReady(this.webdavConfig)) return
      const value = typeof text === 'string' ? text : ''
      if (value === this.webdavLastText && this.webdavStatus !== 'error') {
        clearTimeout(this.webdavTimer)
        this.webdavPending = null
        return
      }
      clearTimeout(this.webdavTimer)
      this.webdavSeq += 1
      const seq = this.webdavSeq
      this.webdavPending = { text: value }
      this.webdavTimer = setTimeout(() => this.flushWebDavUpload(value, seq), delay)
    },
    // 切换、新建或删除文档前，把尚未发出的云端上传立即执行，避免定时器被取消后丢失同步
    flushPendingWebDav() {
      if (!isWebDavReady(this.webdavConfig) || !this.vditor || !this.webdavPending) return
      const text = this.webdavPending.text
      clearTimeout(this.webdavTimer)
      this.webdavSeq += 1
      const seq = this.webdavSeq
      this.webdavPending = null
      this.flushWebDavUpload(text, seq)
    },
    async flushWebDavUpload(text, seq) {
      if (!isWebDavReady(this.webdavConfig)) return
      if (seq === this.webdavSeq) this.webdavPending = null
      const docId = this.activeDocId
      const title = this.activeDocTitle
      const dir = this.activeCloudDocDir
      this.webdavStatus = 'saving'
      this.webdavMessage = '正在上传到云端'
      try {
        await uploadWebDav(this.webdavConfig, text, title, dir)
        setSyncedTitle(docId, title, hashContent(text), dir)
        if (seq !== this.webdavSeq) return
        this.webdavLastText = text
        this.webdavLastError = ''
        this.webdavStatus = 'saved'
        this.webdavMessage = '已同步到云端'
      } catch (e) {
        if (seq !== this.webdavSeq) return
        const message = e.message || String(e)
        this.webdavStatus = 'error'
        this.webdavMessage = message
        if (this.webdavLastError !== message) {
          this.webdavLastError = message
          this.$message({ type: 'error', message: '云端同步失败：' + message })
        }
      }
    },
    syncStats() {
      if (!this.vditor) return
      const text = this.vditor.getValue() || ''
      if (text !== this.lastText) this.applyStats(text)
    },
    bindStatusBar() {
      document.addEventListener('selectionchange', this.onSelectionChange)
      clearInterval(this.statsTimer)
      this.statsTimer = setInterval(() => this.syncStats(), 400)
    },
    onSelectionChange() {
      if (this.selectionRaf) return
      this.selectionRaf = requestAnimationFrame(() => {
        this.selectionRaf = 0
        this.updateCursorPosition()
      })
    },
    updateCursorPosition() {
      const root = document.getElementById('vditor')
      if (!root || !this.vditor) return
      const sel = window.getSelection && window.getSelection()
      if (!sel || !sel.rangeCount) return
      const range = sel.getRangeAt(0)
      const mode = this.vditor.getCurrentMode()
      if (mode === 'sv') {
        const editable = root.querySelector('.vditor-sv')
        if (!editable || !editable.contains(range.startContainer)) return
        const pre = document.createRange()
        pre.selectNodeContents(editable)
        pre.setEnd(range.startContainer, range.startOffset)
        const lines = pre.toString().split('\n')
        this.cursorLine = lines.length
        this.cursorCol = lines[lines.length - 1].length + 1
        return
      }
      const editable = root.querySelector(
        mode === 'ir' ? '.vditor-ir > .vditor-reset' : '.vditor-wysiwyg > .vditor-reset'
      )
      if (!editable || !editable.contains(range.startContainer)) return
      const blockSelector = 'p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, tr'
      const blocks = Array.from(editable.querySelectorAll(blockSelector))
      const startNode =
        range.startContainer.nodeType === 1
          ? range.startContainer
          : range.startContainer.parentElement
      const block = startNode && startNode.closest ? startNode.closest(blockSelector) : null
      if (!block || !editable.contains(block)) {
        this.cursorLine = 1
        this.cursorCol = 1
        return
      }
      const index = blocks.indexOf(block)
      const blockRange = document.createRange()
      blockRange.selectNodeContents(block)
      blockRange.setEnd(range.startContainer, range.startOffset)
      this.cursorLine = (index < 0 ? 0 : index) + 1
      this.cursorCol = blockRange.toString().length + 1
    },
    // 接管预览区的 scrollTop 写入：关闭「同步滚动」时直接忽略 Vditor 的联动赋值，
    // 不再事后回滚，避免预览区闪动或被误判为用户滚动；用户手动滚动与程序跳转不受影响
    bindSyncScroll() {
      const root = document.getElementById('vditor')
      if (!root) return
      const preview = root.querySelector('.vditor-preview')
      if (!preview || preview.dataset.syncScrollBound === '1') return
      preview.dataset.syncScrollBound = '1'
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
      if (!descriptor || !descriptor.get || !descriptor.set) return
      const vm = this
      Object.defineProperty(preview, 'scrollTop', {
        configurable: true,
        enumerable: true,
        get() {
          return descriptor.get.call(this)
        },
        set(value) {
          if (!vm.syncScroll && !this.__allowProgrammaticScroll) return
          descriptor.set.call(this, value)
        }
      })
    },
    // 程序主动设置预览区滚动位置（大纲跳转、切换文档、重新开启同步滚动等）
    setPreviewScrollTop(top, el) {
      const preview = el || document.querySelector('#vditor .vditor-preview')
      if (!preview) return
      preview.__allowProgrammaticScroll = true
      try {
        preview.scrollTop = top
      } finally {
        preview.__allowProgrammaticScroll = false
      }
    },
    // 重新开启同步滚动时，按 Vditor 的映射关系把预览区对齐到当前编辑区位置
    syncPreviewToEditor() {
      const root = document.getElementById('vditor')
      if (!root || !this.vditor || this.vditor.getCurrentMode() !== 'sv') return
      const sv = root.querySelector('.vditor-sv')
      const preview = root.querySelector('.vditor-preview')
      if (!sv || !preview) return
      const textScrollTop = sv.scrollTop
      const textHeight = sv.clientHeight
      const textScrollHeight = sv.scrollHeight - parseFloat(sv.style.paddingBottom || '0')
      if (!textScrollHeight || !textHeight) return
      let top
      if (textScrollTop / textHeight > 0.5) {
        top = ((textScrollTop + textHeight) * preview.scrollHeight) / textScrollHeight - textHeight
      } else {
        top = (textScrollTop * preview.scrollHeight) / textScrollHeight
      }
      this.setPreviewScrollTop(Math.max(top, 0))
    },
    // 显示行号：在源码编辑区左侧插入独立行号栏，按每行实际位置绘制行号
    initLineNumbers() {
      const root = document.getElementById('vditor')
      if (!root) return
      const sv = root.querySelector('.vditor-sv')
      if (!sv || root.querySelector('.vditor-line-numbers')) return
      const gutter = document.createElement('div')
      gutter.className = 'vditor-line-numbers'
      gutter.setAttribute('aria-hidden', 'true')
      gutter.innerHTML = '<div class="vditor-line-numbers__inner"></div>'
      sv.parentNode.insertBefore(gutter, sv)
      sv.addEventListener('scroll', this.onEditorScroll)
      window.addEventListener('resize', this.onLineNumberResize)
      root.addEventListener('click', this.onToolbarModeClick, true)
      if (typeof ResizeObserver !== 'undefined') {
        this.lineNumberObserver = new ResizeObserver(() => this.onLineNumberResize())
        this.lineNumberObserver.observe(sv)
      }
      this.applyLineNumbers()
    },
    onEditorScroll() {
      const root = document.getElementById('vditor')
      if (!root) return
      const sv = root.querySelector('.vditor-sv')
      const inner = root.querySelector('.vditor-line-numbers__inner')
      if (!sv || !inner) return
      inner.style.transform = `translateY(${-sv.scrollTop}px)`
    },
    onLineNumberResize() {
      if (this.lineNumbers) this.scheduleLineNumbers()
    },
    onToolbarModeClick(event) {
      const btn = event.target && event.target.closest && event.target.closest('button[data-mode]')
      if (!btn) return
      setTimeout(() => this.applyLineNumbers(), 60)
    },
    scheduleLineNumbers() {
      if (!this.lineNumbers) return
      if (this.lineNumberRaf) cancelAnimationFrame(this.lineNumberRaf)
      this.lineNumberRaf = requestAnimationFrame(() => {
        this.lineNumberRaf = 0
        this.updateLineNumbers()
      })
    },
    toggleLineNumbers() {
      this.lineNumbers = !this.lineNumbers
      try {
        localStorage.setItem('vditorLineNumbers', this.lineNumbers ? '1' : '0')
      } catch (e) {
        /* 忽略存储失败 */
      }
      this.applyLineNumbers()
    },
    applyLineNumbers() {
      const root = document.getElementById('vditor')
      if (!root) return
      const gutter = root.querySelector('.vditor-line-numbers')
      if (!gutter) return
      const mode = this.vditor ? this.vditor.getCurrentMode() : 'sv'
      const visible = this.lineNumbers && mode === 'sv'
      gutter.style.display = visible ? 'block' : 'none'
      if (visible) {
        this.updateLineNumbers()
        this.onEditorScroll()
      }
    },
    updateLineNumbers() {
      if (!this.lineNumbers) return
      const root = document.getElementById('vditor')
      if (!root || !this.vditor) return
      const sv = root.querySelector('.vditor-sv')
      const inner = root.querySelector('.vditor-line-numbers__inner')
      if (!sv || !inner || this.vditor.getCurrentMode() !== 'sv') return
      const numbers = this.measureLineNumbers(sv)
      inner.innerHTML = numbers
        .map(
          item =>
            `<div class="vditor-line-number" style="top:${item.top}px;height:${
              item.height
            }px;line-height:${item.height}px">${item.index}</div>`
        )
        .join('')
      inner.style.transform = `translateY(${-sv.scrollTop}px)`
    },
    // 复制编辑区到离屏容器，在每行行首插入标记后测量垂直位置，避免改动可编辑 DOM 和光标
    measureLineNumbers(sv) {
      const width = sv.clientWidth
      const holder = document.createElement('div')
      holder.className = 'vditor-line-measure'
      holder.style.cssText = `position:absolute;left:-99999px;top:0;width:${width}px;visibility:hidden;pointer-events:none;`
      const clone = sv.cloneNode(true)
      clone.removeAttribute('id')
      clone.style.cssText = `display:block;width:${width}px;height:auto;max-height:none;overflow:visible;flex:none;`
      holder.appendChild(clone)
      const root = document.getElementById('vditor')
      const measureHost = root || document.body
      measureHost.appendChild(holder)

      const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
      const nodes = []
      let total = 0
      let node
      while ((node = walker.nextNode())) {
        const len = node.nodeValue ? node.nodeValue.length : 0
        if (!len) continue
        nodes.push({ node, start: total, end: total + len })
        total += len
      }
      const starts = [0]
      nodes.forEach(entry => {
        const value = entry.node.nodeValue
        for (let i = 0; i < value.length; i++) {
          if (value.charCodeAt(i) === 10) starts.push(entry.start + i + 1)
        }
      })
      const markers = new Array(starts.length)
      for (let li = starts.length - 1; li >= 0; li--) {
        const offset = starts[li]
        const marker = document.createElement('span')
        marker.style.cssText =
          'display:inline-block;width:0;height:1.5em;overflow:hidden;vertical-align:top;'
        if (offset >= total) {
          clone.appendChild(marker)
        } else {
          let entry = null
          for (let i = 0; i < nodes.length; i++) {
            if (offset >= nodes[i].start && offset < nodes[i].end) {
              entry = nodes[i]
              break
            }
          }
          if (!entry) continue
          const local = offset - entry.start
          const target = entry.node
          let before = null
          if (local <= 0) {
            before = target
          } else if (local >= target.nodeValue.length) {
            before = target.nextSibling
          } else {
            before = target.splitText(local)
          }
          if (before && before.parentNode) {
            before.parentNode.insertBefore(marker, before)
          } else {
            const parent = target.parentNode || clone
            parent.appendChild(marker)
          }
        }
        markers[li] = marker
      }
      const cloneRect = clone.getBoundingClientRect()
      const numbers = []
      for (let i = 0; i < starts.length; i++) {
        const marker = markers[i]
        let top = null
        let height = 22
        if (marker) {
          const rect = marker.getBoundingClientRect()
          if (rect.height > 0) {
            top = rect.top - cloneRect.top
            height = Math.round(rect.height)
          }
        }
        if (top === null) {
          const prev = numbers[numbers.length - 1]
          top = prev ? prev.top + prev.height : 10
          height = prev ? prev.height : 22
        }
        numbers.push({ index: i + 1, top: Math.round(top), height })
      }
      if (holder.parentNode) holder.parentNode.removeChild(holder)
      return numbers
    },
    // 删除线保留 Vditor 原生添加逻辑，仅在已应用删除线时拦截并取消
    bindInlineToggle() {
      const root = document.getElementById('vditor')
      if (!root || root.dataset.inlineToggleBound === '1') return
      root.dataset.inlineToggleBound = '1'
      root.addEventListener(
        'click',
        event => {
          const btn =
            event.target &&
            event.target.closest &&
            event.target.closest('button[data-type="strike"]')
          if (!btn) return
          if (applyInlineFormatToggle(this.vditor, 'strike', root)) {
            event.preventDefault()
            event.stopPropagation()
          }
        },
        true
      )
    },
    // 表情按钮改为分类式「表情与符号」面板，替代 Vditor 自带的单行表情面板
    bindEmojiPanel() {
      const root = document.getElementById('vditor')
      if (!root || root.dataset.emojiPanelBound === '1') return
      root.dataset.emojiPanelBound = '1'
      root.addEventListener(
        'click',
        event => {
          const btn =
            event.target &&
            event.target.closest &&
            event.target.closest('button[data-type="emoji"]')
          if (!btn) return
          event.preventDefault()
          event.stopPropagation()
          btn.setAttribute('data-yuque-tip', '表情与符号')
          applyYuqueAction(this.vditor, 'emojiPanel', btn)
        },
        true
      )
    },
    // 下划线沿用原本的 <u> 标签，再次点击已加下划线的文字时取消格式
    applyUnderline() {
      if (!this.vditor) return
      const root = document.getElementById('vditor')
      if (applyInlineFormatToggle(this.vditor, 'underline', root)) return
      const mode = this.vditor.getCurrentMode()
      const editable = root.querySelector(
        mode === 'sv'
          ? '.vditor-sv'
          : mode === 'ir'
          ? '.vditor-ir > .vditor-reset'
          : '.vditor-wysiwyg > .vditor-reset'
      )
      const browserSel = window.getSelection && window.getSelection()
      const selected =
        (browserSel && browserSel.toString()) ||
        (this.vditor.getSelection && this.vditor.getSelection()) ||
        ''
      restoreCaretRange(editable)
      document.execCommand('insertText', false, `<u>${selected}</u>`)
    },
    // 编辑模式切换快捷键：Ctrl+Alt+7/8/9 与 Ctrl+Shift+M（与使用文档一致）
    bindModeShortcuts() {
      this.lastNonWysiwygMode = 'ir'
      const clickModeButton = mode => {
        const btn = document.querySelector(`#vditor .vditor-toolbar button[data-mode="${mode}"]`)
        if (btn) btn.click()
      }
      document.addEventListener(
        'keydown',
        event => {
          if (!event.ctrlKey || event.metaKey || event.isComposing) return
          const key = (event.key || '').toLowerCase()
          if (!event.altKey && !event.shiftKey && key === 'f') {
            event.preventDefault()
            const btn = document.querySelector(
              '#vditor .vditor-toolbar button[data-type="find-replace"]'
            )
            if (btn) btn.click()
            return
          }
          if (event.altKey && !event.shiftKey && ['7', '8', '9'].includes(key)) {
            event.preventDefault()
            clickModeButton({ 7: 'wysiwyg', 8: 'ir', 9: 'sv' }[key])
            return
          }
          if (event.shiftKey && !event.altKey && key === 'm') {
            event.preventDefault()
            const current = this.vditor.getCurrentMode()
            if (current === 'wysiwyg') {
              clickModeButton(this.lastNonWysiwygMode || 'ir')
            } else {
              this.lastNonWysiwygMode = current
              clickModeButton('wysiwyg')
            }
          }
        },
        true
      )
    },
    // 补齐 Vditor 自带控件的无障碍属性
    fixVditorA11y() {
      const root = document.getElementById('vditor')
      if (!root) return
      const patch = () => {
        const iframe = root.querySelector('iframe')
        if (iframe && !iframe.getAttribute('title')) iframe.setAttribute('title', 'Vditor 辅助框架')
        root.querySelectorAll('input[type="file"]').forEach(input => {
          if (!input.getAttribute('aria-label') && (!input.labels || !input.labels.length)) {
            input.setAttribute('aria-label', '上传图片或文件')
          }
        })
        root.querySelectorAll('.vditor-toolbar [aria-label]').forEach(el => {
          if (!el.hasAttribute('role')) el.setAttribute('role', 'button')
        })
        // 标题按钮的可见文字是「正文」，无障碍名称需包含可见文字
        const headingsBtn = root.querySelector('.vditor-toolbar button[data-type="headings"]')
        if (headingsBtn) headingsBtn.setAttribute('aria-label', '正文样式')
      }
      patch()
      setTimeout(patch, 500)
    },
    // 预览区宽度变化时重绘 ECharts，避免画布停留在旧宽度只占半幅
    bindChartResize() {
      const root = document.getElementById('vditor')
      if (!root || typeof ResizeObserver === 'undefined') return
      const resizeCharts = () => {
        if (!window.echarts || !window.echarts.getInstanceByDom) return
        root.querySelectorAll('[_echarts_instance_]').forEach(el => {
          try {
            const inst = window.echarts.getInstanceByDom(el)
            if (inst) inst.resize()
          } catch (e) {
            /* 忽略已销毁图表实例 */
          }
        })
      }
      // mermaid 图按 viewBox 自然宽度展示，窄屏改为横向滚动，避免甘特图文字挤压重叠
      const fitMermaidCharts = () => {
        root
          .querySelectorAll('.vditor-preview code.language-mermaid[data-processed] > svg[viewBox]')
          .forEach(svg => {
            const vb = (svg.getAttribute('viewBox') || '')
              .trim()
              .split(/\s+/)
              .map(Number)
            if (vb.length !== 4 || !vb[2]) return
            const box = svg.parentElement
            const avail = box.clientWidth - 16
            if (vb[2] > avail) {
              svg.style.minWidth = Math.ceil(vb[2]) + 'px'
              svg.style.height = 'auto'
              box.style.overflowX = 'auto'
            } else {
              svg.style.minWidth = ''
              svg.style.height = ''
              box.style.overflowX = ''
            }
          })
      }
      let lastWidth = 0
      const ro = new ResizeObserver(entries => {
        const width = Math.round(entries[0].contentRect.width)
        if (width === lastWidth) return
        lastWidth = width
        resizeCharts()
        fitMermaidCharts()
      })
      const watch = () => {
        const preview = root.querySelector('.vditor-preview > .vditor-reset')
        if (preview) {
          ro.disconnect()
          lastWidth = Math.round(preview.getBoundingClientRect().width)
          ro.observe(preview)
        }
      }
      watch()
      fitMermaidCharts()
      setTimeout(() => {
        watch()
        fitMermaidCharts()
      }, 500)
      let lineTimer = 0
      const lineNumbers = () => {
        clearTimeout(lineTimer)
        lineTimer = setTimeout(() => {
          applyCodeLineNumbersTo(root)
          applyIrDanyaEnhance(root)
        }, 80)
      }
      lineNumbers()
      new MutationObserver(() => {
        watch()
        resizeCharts()
        fitMermaidCharts()
        lineNumbers()
        applyYuqueToolbarIcons(root)
        bindYuqueExtraMenus(root)
        applyOutlineCollapse(root)
        bindAlertDirectEdit(root, () => this.vditor)
        bindCodeCopy(root)
      }).observe(root, { childList: true, subtree: true })
    },
    // 预览区任务复选框默认带 disabled，解除禁用并将勾选状态同步回 Markdown 源码
    bindPreviewCheckbox() {
      const root = document.getElementById('vditor')
      if (!root) return
      const unlock = () => {
        root.querySelectorAll('.vditor-preview input[type="checkbox"]').forEach(box => {
          box.removeAttribute('disabled')
          if (!box.getAttribute('aria-label')) box.setAttribute('aria-label', '切换任务完成状态')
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
      root.addEventListener('change', event => {
        const box = event.target
        if (!box.matches || !box.matches('.vditor-preview input[type="checkbox"]')) return
        const preview = box.closest('.vditor-preview')
        const boxes = Array.from(preview.querySelectorAll('input[type="checkbox"]'))
        const index = boxes.indexOf(box)
        const md = this.vditor.getValue()
        let count = -1
        const updated = md.replace(
          /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/gm,
          (match, prefix, mark, suffix) => {
            count += 1
            if (count !== index) return match
            return prefix + (box.checked ? 'x' : ' ') + suffix
          }
        )
        if (updated !== md) {
          const sv = root.querySelector('.vditor-sv')
          const svTop = sv ? sv.scrollTop : 0
          const previewTop = preview.scrollTop
          this.vditor.setValue(updated, false)
          const newPreview = root.querySelector('.vditor-preview')
          this.setPreviewScrollTop(previewTop, newPreview)
          if (sv) sv.scrollTop = svTop
        }
      })
    },
    // PicGo 图床设置
    onOpenPicgo() {
      this.picgoDialogVisible = true
    },
    onPicgoSaved(config) {
      this.picgoConfig = config
      this.$message({
        type: 'success',
        message: config.enabled ? '图床上传已启用' : '已保存图床设置（未启用上传）'
      })
      this.syncSettingsIfLoggedIn()
    },
    // AI 写作助手与 DeepL 翻译设置弹窗
    onOpenCfAi() {
      this.cfAiDialogVisible = true
    },
    onCfAiSaved(config) {
      this.cfAiConfig = config
      this.$message({
        type: 'success',
        message: config.enabled ? 'AI 写作助手已启用' : '已保存 AI 设置（未启用）'
      })
      this.syncSettingsIfLoggedIn()
    },
    onOpenDeepl() {
      this.deeplDialogVisible = true
    },
    onDeeplSaved(config) {
      this.deeplConfig = config
      this.$message({
        type: 'success',
        message: config.enabled ? 'DeepL 翻译已启用' : '已保存 DeepL 设置（未启用）'
      })
      this.syncSettingsIfLoggedIn()
    },
    onOpenAccount() {
      this.loginDialogVisible = true
    },
    onAccountSettingsChanged(settings) {
      if (settings && settings.webdav) this.webdavConfig = settings.webdav
      if (settings && settings.picgo) this.picgoConfig = settings.picgo
      if (settings && settings.cfAi) this.cfAiConfig = settings.cfAi
      if (settings && settings.deepl) this.deeplConfig = settings.deepl
      this.accountSession = getAccountSession()
      const drawer = this.$refs.geminiChatDrawer
      if (drawer && drawer.reloadConfig) drawer.reloadConfig()
    },
    onOpenAccountSection(name) {
      if (name === 'webdav') this.onOpenWebDav()
      else if (name === 'picgo') this.onOpenPicgo()
      else if (name === 'cfAi') this.onOpenCfAi()
      else if (name === 'deepl') this.onOpenDeepl()
    },
    onOpenGeminiChat() {
      this.geminiChatVisible = true
    },
    onOpenKnowledge() {
      const doc = this.documents.find(item => item.id === this.activeDocId)
      const content = String((this.vditor && this.vditor.getValue()) || '')
      const heading = content
        .trim()
        .split(/\r?\n/)[0]
        .replace(/^#+\s*/, '')
        .trim()
      this.knowledgeTitle = heading || (doc && doc.title) || ''
      this.knowledgeContent = content
      this.knowledgeVisible = true
    },
    onInsertKnowledgeText(text) {
      const content = String(text || '').trim()
      if (!content) return
      this.appendToDocument(content)
      this.$message({ type: 'success', message: '已插入文档末尾' })
    },
    onOpenGeminiSettings() {
      this.accountFocusSection = 'gemini'
      this.accountDialogVisible = true
    },
    onInsertGeminiText(text) {
      const content = String(text || '').trim()
      if (!content) return
      this.appendToDocument(content)
      this.geminiChatVisible = false
      this.$message({ type: 'success', message: '已插入文档末尾' })
    },
    getEditorSelectedText() {
      const sel = window.getSelection && window.getSelection()
      if (!sel || !sel.toString()) return ''
      const root = document.getElementById('vditor')
      const node = sel.anchorNode
      if (!root || !node || !root.contains(node)) return ''
      return sel.toString()
    },
    // 按模式恢复编辑区光标，再写入内容；mode: replace / after / caret
    replaceEditorSelection(text, mode) {
      const root = document.getElementById('vditor')
      if (!root || !this.vditor) return
      const current = this.vditor.getCurrentMode()
      const editable = root.querySelector(
        current === 'sv'
          ? '.vditor-sv'
          : current === 'ir'
          ? '.vditor-ir > .vditor-reset'
          : '.vditor-wysiwyg > .vditor-reset'
      )
      restoreCaretRange(editable)
      if (mode === 'after') {
        const sel = window.getSelection && window.getSelection()
        if (sel && sel.rangeCount) {
          const range = sel.getRangeAt(0)
          range.collapse(false)
          sel.removeAllRanges()
          sel.addRange(range)
        }
      }
      document.execCommand('insertText', false, text)
    },
    appendToDocument(text) {
      if (!this.vditor) return
      const md = String(this.vditor.getValue() || '')
      const prefix = md && !/\n\s*$/.test(md) ? '\n\n' : ''
      const next = `${md}${prefix}${text}`
      this.vditor.setValue(next, true)
      this.applyStats(next)
      if (typeof this.vditor.renderPreview === 'function') this.vditor.renderPreview()
    },
    buildAiSuggestion(action, selected) {
      const meta = getAiTaskMeta(action)
      const selection = String(selected || this.getEditorSelectedText() || '').trim()
      const fullText = String((this.vditor && this.vditor.getValue()) || '').trim()
      const source = selection || fullText
      if (!source) {
        this.$message({ type: 'warning', message: '请先输入或选中要处理的文字' })
        return null
      }
      const task = meta.task
      let mode = 'replace'
      if (task === 'title') mode = 'prepend-title'
      else if (task === 'fullSummary' || task === 'summarize' || task === 'minutes') mode = 'append'
      else if (task === 'continue' || task === 'autocomplete') mode = 'after'
      else if (!selection) mode = 'append'
      return {
        id: `ai-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        action,
        task,
        label: meta.label,
        providerLabel: meta.providerText || '',
        original: source,
        comment: '',
        suggested: '',
        mode,
        status: 'processing',
        error: '',
        busy: false
      }
    },
    describeAiProvider(result) {
      if (!result) return ''
      const name =
        result.provider === 'gemini'
          ? 'Gemini'
          : result.provider === 'workers-ai'
          ? 'Workers AI'
          : result.provider || 'AI'
      const suffix = name === 'Workers AI' && result.fallback ? '（兜底）' : ''
      return `${name}${suffix}${result.model ? ' · ' + result.model : ''}`
    },
    async requestAiSuggestion(item, comment) {
      item.busy = true
      item.error = ''
      if (comment) item.status = 'processing'
      try {
        const result = await runAiTask(item.action, {
          text: item.original,
          comment: comment || ''
        })
        if (!result || !result.text) throw new Error('AI 未返回内容')
        item.suggested = result.text
        item.comment = comment || ''
        item.providerLabel = this.describeAiProvider(result)
        item.status = 'pending'
        if (result.fallback) {
          this.$message({ type: 'info', message: '主通道暂不可用，已由 Workers AI 自动兜底' })
        }
      } catch (e) {
        item.status = 'pending'
        item.error = 'AI 请求失败：' + ((e && e.message) || '未知错误')
      } finally {
        item.busy = false
      }
    },
    async runCfAiAction(action, selected) {
      if (action === 'image') {
        this.imageGenVisible = true
        return
      }
      if (action === 'voice') {
        this.voiceDialogVisible = true
        return
      }
      if (String(action || '').indexOf('translate:') === 0) {
        await this.runTranslateAction(action.slice(10), selected, 'auto')
        return
      }
      if (!isAiRouterReady()) {
        this.$message({ type: 'warning', message: '请先启用并配置 AI 写作助手' })
        this.cfAiDialogVisible = true
        return
      }
      // 摘要合并为一项：选中则提炼选区，未选中则总结全文（走 Gemini）
      const selection = String(selected || this.getEditorSelectedText() || '').trim()
      const finalAction = action === 'summarize' && !selection ? 'fullSummary' : action
      const item = this.buildAiSuggestion(finalAction, selected)
      if (!item) return
      this.aiSuggestions.unshift(item)
      this.aiSuggestionsVisible = true
      await this.requestAiSuggestion(item)
    },
    async onRegenerateAiSuggestion(payload) {
      if (!isAiRouterReady()) {
        this.$message({ type: 'warning', message: '请先启用并配置 AI 写作助手' })
        this.cfAiDialogVisible = true
        return
      }
      await this.requestAiSuggestion(payload.item, payload.comment)
    },
    applyAiSuggestion(item) {
      if (!this.vditor || item.status !== 'pending' || !item.suggested) return false
      const md = String(this.vditor.getValue() || '')
      let next
      if (item.mode === 'prepend-title') {
        const title = String(item.suggested || '')
          .replace(/^#+\s*/, '')
          .replace(/^[「『"'《]+|[」』"'》]+$/g, '')
          .trim()
        next = /^#\s+.*$/m.test(md)
          ? md.replace(/^#\s+.*$/m, `# ${title}`)
          : `# ${title}${md ? `\n\n${md}` : ''}`
      } else if (item.mode === 'append' || !item.original || !md.includes(item.original)) {
        const prefix = md && !/\n\s*$/.test(md) ? '\n\n' : ''
        next = `${md}${prefix}${item.suggested}`
      } else if (item.mode === 'after') {
        next = md.replace(item.original, `${item.original}\n\n${item.suggested}`)
      } else {
        next = md.replace(item.original, item.suggested)
      }
      this.vditor.setValue(next, true)
      this.applyStats(next)
      if (typeof this.vditor.renderPreview === 'function') this.vditor.renderPreview()
      item.status = 'accepted'
      return true
    },
    onAcceptAiSuggestion(item) {
      if (this.applyAiSuggestion(item)) {
        this.$message({ type: 'success', message: '已接受建议并写入正文' })
      }
    },
    onAcceptAllAiSuggestions() {
      let count = 0
      this.aiSuggestions.forEach(item => {
        if (this.applyAiSuggestion(item)) count += 1
      })
      if (count) this.$message({ type: 'success', message: `已接受 ${count} 条建议并写入正文` })
    },
    onRejectAiSuggestion(item) {
      item.status = 'rejected'
    },
    // 翻译目标归一化：支持 zh / en / ja / ko，兼容 DeepL 的 ZH / EN-US / EN-GB / JA / KO 及默认目标语言
    normalizeTranslateTarget(target) {
      const map = {
        zh: 'zh',
        'zh-cn': 'zh',
        en: 'en',
        'en-us': 'en',
        'en-gb': 'en',
        ja: 'ja',
        ko: 'ko'
      }
      let raw = String(target || '')
        .trim()
        .toLowerCase()
      if (!raw || raw === 'config' || raw === 'auto') {
        raw = String((this.deeplConfig && this.deeplConfig.targetLang) || 'ZH').toLowerCase()
      }
      return map[raw] || ''
    },
    // 翻译统一入口：需登录后使用，默认走 DeepL，不可用时回退 AI 精翻；
    // 有选区译选区并替换，无选区译全文
    async runTranslateAction(target, selected, scope) {
      if (!this.accountSession) {
        this.$message({ type: 'warning', message: '请先登录账号后再使用翻译功能' })
        this.accountDialogVisible = true
        return
      }
      const code = this.normalizeTranslateTarget(target)
      if (!code) {
        this.$message({ type: 'warning', message: '翻译目前支持中文、英文、日文、韩文' })
        return
      }
      const selection = String(selected || this.getEditorSelectedText() || '').trim()
      const fullText = String((this.vditor && this.vditor.getValue()) || '').trim()
      const useAll = scope === 'all' || !selection
      const source = useAll ? fullText : selection
      if (!source) {
        this.$message({ type: 'warning', message: '没有需要翻译的内容' })
        return
      }
      const label = TRANSLATE_LABELS[code] || code
      const deeplReady = isDeeplReady(this.deeplConfig)
      const aiReady = isAiRouterReady()
      if (!deeplReady && !aiReady) {
        this.$message({ type: 'warning', message: '请到「账号与云端设置」启用 DeepL 或 AI 写作助手后重试' })
        this.accountDialogVisible = true
        return
      }
      if (deeplReady) {
        this.aiBusy = true
        try {
          const result = await translateWithDeepl(
            this.deeplConfig,
            source,
            DEEPL_TARGET_CODES[code] || code.toUpperCase()
          )
          if (!result) throw new Error('DeepL 未返回翻译结果')
          if (useAll) {
            this.vditor.setValue(result, true)
            this.applyStats(result)
            if (typeof this.vditor.renderPreview === 'function') this.vditor.renderPreview()
            this.$message({ type: 'success', message: `全文已翻译为${label}（DeepL）` })
          } else {
            this.replaceEditorSelection(result, 'replace')
            this.$message({ type: 'success', message: `选中文字已翻译为${label}（DeepL）` })
          }
          return
        } catch (e) {
          const detail = (e && e.message) || '未知错误'
          if (!aiReady) {
            this.$message({ type: 'error', message: `翻译失败：${detail}` })
            this.accountDialogVisible = true
            return
          }
          const hasKey = !!(this.deeplConfig && String(this.deeplConfig.apiKey || '').trim())
          if (hasKey || detail.indexOf('未配置 DeepL API Key') < 0) {
            this.$message({ type: 'info', message: 'DeepL 暂不可用，已切换 AI 精翻' })
          }
        } finally {
          this.aiBusy = false
        }
      }
      if (!isAiRouterReady()) {
        this.$message({ type: 'warning', message: '请到「账号与云端设置」启用 DeepL 或 AI 写作助手后重试' })
        this.accountDialogVisible = true
        return
      }
      const item = this.buildAiSuggestion(`translate:${code}`, selection)
      if (!item) return
      this.aiSuggestions.unshift(item)
      this.aiSuggestionsVisible = true
      await this.requestAiSuggestion(item)
    },
    // 工具条翻译按钮回调：scope=settings 进设置，其余按统一入口处理
    async runDeeplAction(scope, target, selected) {
      if (!this.accountSession) {
        this.$message({ type: 'warning', message: '请先登录账号后再使用翻译功能' })
        this.accountDialogVisible = true
        return
      }
      if (scope === 'settings' || target === 'settings') {
        this.onOpenDeepl()
        return
      }
      await this.runTranslateAction(target, selected, scope)
    },
    // 按当前编辑模式在光标处插入图片 Markdown；启用 PicGo 时上传远程链接，否则回退 base64 内嵌
    insertImageFile(file, notify) {
      if (!this.vditor || !file) return Promise.resolve()
      const emit = notify || ((type, message) => this.$message({ type, message }))
      const insert = text => {
        const root = document.getElementById('vditor')
        if (!root) return
        const mode = this.vditor.getCurrentMode()
        const editable = root.querySelector(
          mode === 'sv'
            ? '.vditor-sv'
            : mode === 'ir'
            ? '.vditor-ir > .vditor-reset'
            : '.vditor-wysiwyg > .vditor-reset'
        )
        restoreCaretRange(editable)
        document.execCommand('insertText', false, text)
      }
      return insertImageWithPicgo(this.vditor, file, this.picgoConfig, emit, insert)
    },
    // 插入、拖拽、粘贴图片统一入口：启用 PicGo 时上传远程链接，否则回退 base64 内嵌
    async handleImageFiles(files) {
      if (!this.vditor || !files || !files.length) return
      const list = Array.from(files)
      const notify = (type, message) => this.$message({ type, message })
      for (let i = 0; i < list.length; i++) {
        const file = list[i]
        if (!file || !/^image\//.test(file.type || '')) {
          notify('error', '仅支持插入图片文件')
          continue
        }
        try {
          await this.insertImageFile(file, notify)
        } catch (e) {
          notify('error', '插入图片失败：' + ((e && e.message) || '未知错误'))
        }
      }
    },
    // AI 生图结果插入正文：转成 File 后复用图床/内嵌两条通道
    async onInsertGeneratedImage(payload) {
      if (!this.vditor || !payload || !payload.image) return
      const notify = (type, message) => this.$message({ type, message })
      try {
        const res = await fetch(payload.image)
        const blob = await res.blob()
        const file = new File([blob], `ai-image-${Date.now()}.png`, {
          type: blob.type || 'image/png'
        })
        await this.insertImageFile(file, notify)
        this.$message({ type: 'success', message: 'AI 图片已插入正文' })
        this.imageGenVisible = false
      } catch (e) {
        notify('error', '插入 AI 图片失败：' + ((e && e.message) || '未知错误'))
      }
    },
    // 语音转写文本插入文档末尾
    onVoiceInsertText(text) {
      const content = String(text || '').trim()
      if (!content) return
      this.appendToDocument(content)
      this.voiceDialogVisible = false
      this.$message({ type: 'success', message: '语音转写内容已插入文档末尾' })
    },
    // 语音指令：摘要、标题、重构、翻译等交给 AI 路由，结果进入 AI 建议面板待确认
    async onVoiceRunCommand(command) {
      const cmd = command || {}
      const type = cmd.type || 'insert'
      if (type === 'insert') {
        this.onVoiceInsertText(cmd.content || '')
        return
      }
      // 语音翻译统一走翻译入口（DeepL 优先，AI 精翻兜底）
      if (type === 'translate') {
        this.voiceDialogVisible = false
        await this.runTranslateAction(cmd.targetLang || 'zh', this.getEditorSelectedText(), 'auto')
        return
      }
      if (type === 'unsupported') {
        this.$message({ type: 'warning', message: '语音翻译支持中文、英文、日文、韩文' })
        return
      }
      if (!isAiRouterReady()) {
        this.voiceDialogVisible = false
        this.$message({ type: 'warning', message: '请先启用并配置 AI 写作助手' })
        this.cfAiDialogVisible = true
        return
      }
      const actionMap = {
        fullSummary: 'fullSummary',
        summarize: 'summarize',
        title: 'title',
        rewrite: 'rewrite',
        polish: 'polish',
        minutes: 'minutes'
      }
      const action = actionMap[type]
      if (!action) {
        this.onVoiceInsertText(cmd.content || '')
        return
      }
      this.voiceDialogVisible = false
      const selected = this.getEditorSelectedText()
      const item = this.buildAiSuggestion(action, action === 'minutes' ? cmd.content || '' : selected)
      if (!item) return
      this.aiSuggestions.unshift(item)
      this.aiSuggestionsVisible = true
      await this.requestAiSuggestion(item)
    },
    onThemeChange(theme) {
      // 明暗配色已由本地 dark-theme.css 按 html[data-theme] 接管；
      // 这里只替换本地 content-theme 样式表，避免 vditor.setTheme 每次请求 CDN 造成切换卡顿
      const root = document.getElementById('vditor')
      if (!root) return
      const dark = theme === 'dark'
      const href = `${process.env.BASE_URL}vditor-content-theme/${dark ? 'dark' : 'light'}.css`
      const links = root.querySelectorAll('link[rel="stylesheet"]')
      const contentLink = Array.from(links).find(link => /content-theme\/(light|dark)\.css/.test(link.href))
      if (contentLink) {
        if (!contentLink.href.endsWith(href)) contentLink.href = href
      } else {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        root.appendChild(link)
      }
    },
    onImportMarkdown({ name, text }) {
      if (!this.vditor) {
        this.$message({ type: 'warning', message: '编辑器尚未就绪，请稍后重试' })
        return
      }
      this.vditor.setValue(text, true)
      this.applyStats(text)
      if (typeof this.vditor.renderPreview === 'function') this.vditor.renderPreview()
      this.$message({ type: 'success', message: `已导入 ${name}` })
    },
    onImportError(name) {
      this.$message({ type: 'error', message: `读取 ${name} 失败，请检查文件编码` })
    },
    async onExportHtml() {
      try {
        const result = await exportStandaloneHtml()
        this.$message({ type: 'success', message: `已导出 ${result.filename}` })
      } catch (e) {
        this.$message({ type: 'error', message: '导出 HTML 失败：' + (e.message || e) })
      }
    },
    async onExportWord() {
      if (this.wordExporting) return
      this.wordExporting = true
      try {
        const result = await exportWordDocument()
        this.$message({ type: 'success', message: `已导出 ${result.filename}` })
      } catch (e) {
        this.$message({ type: 'error', message: '导出 Word 失败：' + (e.message || e) })
      } finally {
        this.wordExporting = false
      }
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';
.index-page {
  width: 100%;
  height: 100vh;
  padding-top: @header-height;
  background-color: @white;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  .editor-body {
    position: relative;
    display: flex;
    flex: 1;
    width: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .vditor {
    flex: 1;
    min-width: 0;
    min-height: 0;
    width: auto;
    max-width: none;
    height: auto;
    margin: 0;
    border: 0;
    border-radius: 0;
    text-align: left;
  }
  .vditor-reset {
    font-size: 14px;
  }
  .vditor-textarea {
    font-size: 14px;
    height: 100% !important;
  }
  // 编辑区空内容时的背景提示文字，输入后随 :empty 失效自动隐藏
  #vditor .vditor-sv:empty::before,
  #vditor .vditor-ir > .vditor-reset:empty::before,
  #vditor .vditor-wysiwyg > .vditor-reset:empty::before {
    display: block;
    padding-top: calc((100vh - 120px) / 2 - 1.3em);
    text-align: center;
    font-size: 22px;
    line-height: 1.5;
    letter-spacing: 2px;
    color: #c9d0d9;
    pointer-events: none;
  }
}

@media (max-width: 960px) {
  .index-page {
    .vditor {
      padding: 0;
      margin: 0;
    }
  }
}
</style>
