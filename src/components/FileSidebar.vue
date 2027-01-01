<!-- @format -->

<template>
  <aside class="file-sidebar" :class="{ 'is-collapsed': collapsed }" aria-label="文档与大纲">
    <template v-if="!collapsed">
      <div class="sidebar-head">
        <div class="sidebar-tabs" role="tablist" aria-label="侧栏切换">
          <button
            type="button"
            role="tab"
            class="sidebar-tab"
            :class="{ 'is-active': tab === 'files' }"
            :aria-selected="tab === 'files'"
            @click="switchTab('files')"
          >
            文件
          </button>
          <button
            type="button"
            role="tab"
            class="sidebar-tab"
            :class="{ 'is-active': tab === 'outline' }"
            :aria-selected="tab === 'outline'"
            @click="switchTab('outline')"
          >
            大纲
          </button>
        </div>
        <button
          type="button"
          class="sidebar-collapse"
          title="收起侧栏"
          aria-label="收起侧栏"
          @click="toggleCollapse"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m14 6-6 6 6 6" />
          </svg>
        </button>
      </div>

      <div v-if="tab === 'files'" class="sidebar-panel" role="tabpanel" aria-label="文件列表">
        <div class="files-head">
          <span class="files-count">{{ documents.length }} 个文档</span>
          <button type="button" class="files-new" title="新建文档" @click="$emit('create')">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>新建</span>
          </button>
        </div>
        <ul class="files-list">
          <li
            v-for="doc in documents"
            :key="doc.id"
            class="file-item"
            :class="{
              'is-active': doc.id === activeId,
              'is-confirming': confirmDeleteId === doc.id
            }"
          >
            <template v-if="editingId === doc.id">
              <input
                ref="renameInput"
                v-model="draftTitle"
                class="file-rename"
                maxlength="60"
                aria-label="文档标题"
                @keydown.enter.prevent="commitRename(doc)"
                @keydown.esc.prevent="cancelRename"
                @blur="commitRename(doc)"
              />
            </template>
            <template v-else-if="confirmDeleteId === doc.id">
              <span class="file-confirm">删除「{{ doc.title }}」？</span>
              <span class="file-confirm-actions">
                <button type="button" class="file-text-btn is-danger" @click="confirmDelete(doc)">
                  删除
                </button>
                <button type="button" class="file-text-btn" @click="confirmDeleteId = ''">
                  取消
                </button>
              </span>
            </template>
            <template v-else>
              <button
                type="button"
                class="file-main"
                :title="doc.title"
                @click="$emit('select', doc.id)"
                @dblclick="startRename(doc)"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3h8l4 4v14H6z" />
                  <path d="M14 3v4h4" />
                </svg>
                <span class="file-title">{{ doc.title }}</span>
              </button>
              <span class="file-actions">
                <button
                  type="button"
                  class="file-icon-btn"
                  title="重命名"
                  aria-label="重命名"
                  @click.stop="startRename(doc)"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m4 20 4-.8L19 8.2 15.8 5 4.8 16 4 20Z" />
                    <path d="m14 7 3 3" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="file-icon-btn"
                  title="删除"
                  aria-label="删除"
                  @click.stop="askDelete(doc)"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                  </svg>
                </button>
              </span>
            </template>
          </li>
        </ul>
        <div class="files-cloud">
          <div class="files-cloud-head">
            <span class="files-cloud-title">
              云端文档
              <em v-if="cloudDocuments.length">{{ cloudDocuments.length }}</em>
            </span>
            <button
              type="button"
              class="files-cloud-refresh"
              :disabled="cloudLoading || !cloudConfigured"
              :title="cloudConfigured ? '重新读取云端文件夹' : '请先在顶部云朵按钮配置 WebDAV'"
              @click="$emit('refresh-cloud')"
            >
              {{ cloudLoading ? '读取中…' : '刷新' }}
            </button>
          </div>
          <p v-if="cloudError" class="files-cloud-note is-error">{{ cloudError }}</p>
          <p v-else-if="!cloudConfigured" class="files-cloud-note">
            配置 WebDAV 后可在这里查看云盘文件夹内的文档
          </p>
          <p v-else-if="cloudLoading && !cloudDocuments.length" class="files-cloud-note">
            正在读取云端文件夹…
          </p>
          <p v-else-if="!cloudDocuments.length" class="files-cloud-note">
            云端文件夹暂无 Markdown 文档
          </p>
          <ul v-else class="files-cloud-list">
            <li
              v-for="doc in cloudDocuments"
              :key="doc.filePath"
              class="file-item file-item--cloud"
              :class="{ 'is-active': doc.title === activeCloudTitle }"
              :title="doc.filePath"
            >
              <button type="button" class="file-main" @click="$emit('open-cloud', doc)">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M7 18a4 4 0 0 1-.6-7.96 5.5 5.5 0 0 1 10.7-1.54A3.75 3.75 0 0 1 17 18H7Z"
                  />
                </svg>
                <span class="file-title">{{ doc.title }}</span>
              </button>
            </li>
          </ul>
        </div>
        <p class="files-tip">
          双击文档名可重命名。文档保存在当前浏览器，可在顶部云朵按钮配置 WebDAV 同步到云端。
        </p>
      </div>

      <div v-else class="sidebar-panel" role="tabpanel" aria-label="大纲">
        <ul v-if="headings.length" class="outline-list">
          <li v-for="item in headings" :key="item.index">
            <button
              type="button"
              class="outline-item"
              :class="{ 'is-active': activeHeading === item.index }"
              :style="{ paddingLeft: 10 + (item.level - 1) * 14 + 'px' }"
              :title="item.text"
              @click="selectHeading(item.index)"
            >
              {{ item.text }}
            </button>
          </li>
        </ul>
        <p v-else class="outline-empty">暂无大纲，输入 # 标题后会自动生成</p>
      </div>
    </template>

    <template v-else>
      <div class="sidebar-rail">
        <button
          type="button"
          class="rail-btn"
          title="展开侧栏"
          aria-label="展开侧栏"
          @click="toggleCollapse"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m10 6 6 6-6 6" />
          </svg>
        </button>
        <button
          type="button"
          class="rail-btn"
          :class="{ 'is-active': tab === 'files' }"
          title="文件"
          aria-label="文件"
          @click="expandTo('files')"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 3h8l4 4v14H6z" />
            <path d="M14 3v4h4" />
          </svg>
        </button>
        <button
          type="button"
          class="rail-btn"
          :class="{ 'is-active': tab === 'outline' }"
          title="大纲"
          aria-label="大纲"
          @click="expandTo('outline')"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M9 6h12M9 12h12M9 18h12" />
            <circle cx="4" cy="6" r="1" />
            <circle cx="4" cy="12" r="1" />
            <circle cx="4" cy="18" r="1" />
          </svg>
        </button>
      </div>
    </template>
  </aside>
</template>

<script>
const COLLAPSED_KEY = 'vditorSidebarCollapsed'
const TAB_KEY = 'vditorSidebarTab'

export default {
  name: 'FileSidebar',

  props: {
    documents: {
      type: Array,
      default: () => []
    },
    activeId: {
      type: String,
      default: ''
    },
    headings: {
      type: Array,
      default: () => []
    },
    activeHeading: {
      type: Number,
      default: -1
    },
    tab: {
      type: String,
      default: 'files'
    },
    renameTarget: {
      type: Object,
      default: null
    },
    cloudDocuments: {
      type: Array,
      default: () => []
    },
    cloudLoading: {
      type: Boolean,
      default: false
    },
    cloudError: {
      type: String,
      default: ''
    },
    cloudConfigured: {
      type: Boolean,
      default: false
    },
    activeCloudTitle: {
      type: String,
      default: ''
    }
  },

  data() {
    let collapsed = window.innerWidth <= 768
    try {
      const saved = localStorage.getItem(COLLAPSED_KEY)
      if (saved !== null) collapsed = saved === '1'
    } catch (e) {
      /* 隐私模式下使用默认值 */
    }
    return {
      collapsed,
      editingId: '',
      draftTitle: '',
      confirmDeleteId: ''
    }
  },

  watch: {
    tab(value) {
      try {
        localStorage.setItem(TAB_KEY, value)
      } catch (e) {
        /* 忽略存储失败 */
      }
    },
    renameTarget(target) {
      if (target && target.id) this.startRenameById(target.id)
    }
  },

  methods: {
    switchTab(value) {
      if (this.tab !== value) this.$emit('update:tab', value)
    },
    toggleCollapse() {
      this.collapsed = !this.collapsed
      try {
        localStorage.setItem(COLLAPSED_KEY, this.collapsed ? '1' : '0')
      } catch (e) {
        /* 忽略存储失败 */
      }
    },
    expandTo(value) {
      this.collapsed = false
      try {
        localStorage.setItem(COLLAPSED_KEY, '0')
      } catch (e) {
        /* 忽略存储失败 */
      }
      this.switchTab(value)
    },
    startRename(doc) {
      this.confirmDeleteId = ''
      this.editingId = doc.id
      this.draftTitle = doc.title
      this.$nextTick(() => {
        const ref = this.$refs.renameInput
        const input = Array.isArray(ref) ? ref[0] : ref
        if (input) {
          input.focus()
          input.select()
        }
      })
    },
    startRenameById(id) {
      const doc = this.documents.find(item => item.id === id)
      if (doc) this.startRename(doc)
    },
    commitRename(doc) {
      if (this.editingId !== doc.id) return
      this.editingId = ''
      const title = String(this.draftTitle || '').trim()
      if (!title || title === doc.title) return
      this.$emit('rename', { id: doc.id, title })
    },
    cancelRename() {
      this.editingId = ''
    },
    askDelete(doc) {
      this.editingId = ''
      this.confirmDeleteId = doc.id
    },
    confirmDelete(doc) {
      this.confirmDeleteId = ''
      this.$emit('delete', doc.id)
    },
    selectHeading(index) {
      this.$emit('select-heading', index)
    }
  }
}
</script>

<style lang="less">
.file-sidebar {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 240px;
  height: 100%;
  border-right: 1px solid #e3e6ea;
  background: #fafbfc;
  color: #2c3545;
  text-align: left;
  user-select: none;
  transition: width 0.18s ease;

  &.is-collapsed {
    width: 36px;
  }

  .sidebar-head {
    display: flex;
    align-items: center;
    flex: none;
    height: 40px;
    padding: 0 6px 0 4px;
    border-bottom: 1px solid #e3e6ea;
  }

  .sidebar-tabs {
    display: flex;
    align-items: stretch;
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
  }

  .sidebar-tab {
    position: relative;
    padding: 0 12px;
    border: 0;
    background: transparent;
    font-family: 'Times New Roman', 'Noto Serif SC', serif;
    font-size: 15px;
    color: #5c6678;
    cursor: pointer;
    transition: color 0.15s ease;

    &:hover {
      color: #2468d6;
    }

    &.is-active {
      color: #1f2937;
      font-weight: 600;
    }

    &.is-active::after {
      content: '';
      position: absolute;
      right: 12px;
      bottom: 0;
      left: 12px;
      height: 2px;
      border-radius: 2px;
      background: #2468d6;
    }
  }

  .sidebar-collapse {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    align-self: center;
    width: 26px;
    height: 26px;
    margin-left: auto;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #5c6678;
    cursor: pointer;

    svg {
      width: 14px;
      height: 14px;
    }

    &:hover {
      background: #eef1f5;
      color: #2468d6;
    }
  }

  .sidebar-panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
  }

  .files-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
    padding: 10px 10px 6px 12px;
  }

  .files-count {
    font-size: 12px;
    color: #5c6678;
  }

  .files-new {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    height: 26px;
    padding: 0 8px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #2468d6;
    font-size: 12px;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease;

    svg {
      width: 12px;
      height: 12px;
    }

    &:hover {
      border-color: #2468d6;
      background: #f0f6ff;
    }
  }

  .files-list {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 2px 6px 8px;
    overflow-y: auto;
    list-style: none;
  }

  .file-item {
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 34px;
    padding: 0 4px 0 2px;
    border-radius: 5px;
    color: #3b4658;
    font-size: 13px;
    cursor: pointer;
    transition: background-color 0.12s ease;

    &:hover {
      background: #eef1f5;

      .file-actions {
        opacity: 1;
      }
    }

    &.is-active {
      background: #e7f0ff;
      color: #1d4ed8;

      .file-main svg {
        color: #2468d6;
      }

      .file-title {
        font-weight: 600;
      }
    }

    &.is-confirming {
      background: #fff7ed;
    }
  }

  .file-main {
    display: flex;
    align-items: center;
    flex: 1;
    gap: 7px;
    min-width: 0;
    height: 34px;
    padding: 0 4px 0 6px;
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;

    svg {
      flex: none;
      width: 14px;
      height: 14px;
      color: #5c6678;
    }
  }

  .file-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .file-actions {
    display: inline-flex;
    flex: none;
    gap: 1px;
    opacity: 0;
    transition: opacity 0.12s ease;
  }

  .file-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #5c6678;
    cursor: pointer;

    svg {
      width: 13px;
      height: 13px;
    }

    &:hover {
      background: #dfe5ee;
      color: #2468d6;
    }
  }

  .file-rename {
    flex: 1;
    min-width: 0;
    height: 28px;
    padding: 0 6px;
    border: 1px solid #2468d6;
    border-radius: 4px;
    background: #ffffff;
    color: #1f2937;
    font-size: 13px;
    outline: none;
  }

  .file-confirm {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 12px;
    color: #b45309;
  }

  .file-confirm-actions {
    display: inline-flex;
    flex: none;
    gap: 2px;
  }

  .file-text-btn {
    height: 24px;
    padding: 0 6px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #2468d6;
    font-size: 12px;
    cursor: pointer;

    &:hover {
      background: #dfe5ee;
    }

    &.is-danger {
      color: #dc2626;
    }
  }

  .files-tip {
    flex: none;
    margin: 0;
    padding: 8px 12px 10px;
    border-top: 1px solid #e9ecf0;
    font-size: 11px;
    line-height: 1.6;
    color: #98a2b3;
  }

  .files-cloud {
    display: flex;
    flex: none;
    flex-direction: column;
    max-height: 42%;
    min-height: 0;
    border-top: 1px solid #e9ecf0;
  }

  .files-cloud-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
    padding: 8px 10px 4px 12px;
  }

  .files-cloud-title {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 600;
    color: #4b5563;

    em {
      padding: 0 5px;
      border-radius: 8px;
      background: #e7f0ff;
      color: #1d4ed8;
      font-size: 11px;
      font-style: normal;
      font-weight: 500;
    }
  }

  .files-cloud-refresh {
    height: 22px;
    padding: 0 8px;
    border: 1px solid #d7dbe0;
    border-radius: 4px;
    background: #ffffff;
    color: #2468d6;
    font-size: 11px;
    cursor: pointer;

    &:hover:not(:disabled) {
      border-color: #2468d6;
      background: #f0f6ff;
    }

    &:disabled {
      color: #a3adbd;
      cursor: not-allowed;
    }
  }

  .files-cloud-note {
    margin: 0;
    padding: 4px 12px 10px;
    font-size: 11px;
    line-height: 1.6;
    color: #98a2b3;

    &.is-error {
      color: #dc2626;
    }
  }

  .files-cloud-list {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0 6px 6px;
    overflow-y: auto;
    list-style: none;
  }

  .file-item--cloud .file-main svg {
    color: #2468d6;
  }

  .outline-list {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 8px 6px;
    overflow-y: auto;
    list-style: none;
  }

  .outline-item {
    display: block;
    width: 100%;
    padding: 5px 10px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #4b5563;
    font-family: 'Times New Roman', 'Noto Serif SC', serif;
    font-size: 13px;
    line-height: 1.5;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;

    &:hover {
      background: #eef1f5;
      color: #2468d6;
    }

    &.is-active {
      background: #e7f0ff;
      color: #1d4ed8;
    }
  }

  .outline-empty {
    margin: 0;
    padding: 24px 16px;
    font-size: 12px;
    line-height: 1.7;
    color: #98a2b3;
    text-align: center;
  }

  .sidebar-rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 0;
  }

  .rail-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: #5c6678;
    cursor: pointer;

    svg {
      width: 15px;
      height: 15px;
    }

    &:hover {
      background: #eef1f5;
      color: #2468d6;
    }

    &.is-active {
      background: #e7f0ff;
      color: #2468d6;
    }
  }
}

@media (max-width: 768px) {
  .file-sidebar:not(.is-collapsed) {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 30;
    box-shadow: 4px 0 18px rgba(15, 23, 42, 0.14);
  }
}
</style>
