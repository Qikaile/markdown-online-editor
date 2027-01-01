<!-- @format -->

<template>
  <div class="export-page">
    <div class="button-group">
      <el-button round @click="onBackToMainPage">返回主页</el-button>
      <el-button round :loading="printing" @click="onPrintBtnClick" type="primary">
        生成导出
      </el-button>
      <el-button round :loading="exporting" @click="onImageExportClick">
        图片版 PDF
      </el-button>
    </div>
    <div v-if="tip" class="export-tip">{{ tip }}</div>
    <PreviewVditor :pdata="pdata" />
  </div>
</template>

<script>
import PreviewVditor from '@components/PreviewVditor'
import { getActiveDocumentContent } from '@helper/documents'
import { exportPdfViaPrint, exportPdfFile } from '@helper/exportHtml'

export default {
  name: 'export-pdf',

  data() {
    return {
      isLoading: true,
      exporting: false,
      printing: false,
      tip: '',
      pdata: getActiveDocumentContent()
    }
  },

  created() {},

  components: {
    PreviewVditor
  },

  mounted() {},

  methods: {
    /* ---------------------Callback Event--------------------- */
    onBackToMainPage() {
      this.$router.push('/')
    },
    /* 文字版 PDF：调起浏览器打印，在打印对话框选择「另存为 PDF」，文字可选中可编辑 */
    async onPrintBtnClick() {
      if (this.printing) return
      this.printing = true
      this.tip = ''
      try {
        const result = await exportPdfViaPrint()
        this.tip =
          '排版完成（共 ' +
          result.pageCount +
          ' 页）。请在打印对话框的「目标打印机」中选择「另存为 PDF」，文件名以文档标题命名。'
        this.$message({ type: 'success', message: '已调起打印，选择「另存为 PDF」即可保存文字版 PDF' })
      } catch (e) {
        this.$message({ type: 'error', message: '导出 PDF 失败：' + (e.message || e) })
      } finally {
        this.printing = false
      }
    },
    /* 图片版 PDF：直接下载文件，整页为高清位图，兼容特殊排版但文字不可选中 */
    async onImageExportClick() {
      if (this.exporting) return
      this.exporting = true
      this.tip = ''
      try {
        const result = await exportPdfFile()
        this.$message({ type: 'success', message: `已导出 ${result.filename}` })
      } catch (e) {
        this.$message({ type: 'error', message: '导出 PDF 失败：' + (e.message || e) })
      } finally {
        this.exporting = false
      }
    }
  }
}
</script>

<style lang="less">
.export-tip {
  max-width: 720px;
  margin: 0 auto;
  padding: 8px 16px;
  border-radius: 6px;
  background: #eef7f0;
  border: 1px solid rgba(46, 139, 116, 0.35);
  color: #24705e;
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}
</style>
