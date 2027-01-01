<!-- @format -->

<template>
  <div v-if="visible" class="webdav-mask" @click.self="close">
    <div class="webdav-dialog" role="dialog" aria-modal="true" aria-label="图床上传设置">
      <div class="webdav-header">
        <h3 class="webdav-title">图床上传设置</h3>
        <button type="button" class="webdav-close" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="webdav-body">
        <label class="webdav-switch">
          <input v-model="form.enabled" type="checkbox" />
          <span>启用图床上传（插入、拖拽、粘贴图片时自动上传）</span>
        </label>
        <div class="webdav-field">
          <label class="webdav-label" for="picgo-field-1">上传接口（可选，留空继承云端 Worker 地址 + /upload）</label>
          <input
            id="picgo-field-1"
            v-model.trim="form.url"
            type="text"
            placeholder="留空默认使用「账号与云端设置」里的云端 Worker 地址 + /upload"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="picgo-field-2">GitHub Token（可选，留空使用 Worker 环境变量）</label>
          <input
            id="picgo-field-2"
            v-model.trim="form.githubToken"
            type="password"
            placeholder="ghp_... 需仓库 Contents 读写权限"
            spellcheck="false"
            autocomplete="new-password"
          />
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="picgo-field-3">图床仓库（可选，留空使用 Worker 环境变量）</label>
          <input
            id="picgo-field-3"
            v-model.trim="form.githubRepo"
            type="text"
            placeholder="用户名/仓库名"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="webdav-row">
          <div class="webdav-field">
            <label class="webdav-label" for="picgo-field-4">图片目录（留空为根目录）</label>
            <input
              id="picgo-field-4"
              v-model.trim="form.githubPath"
              type="text"
              placeholder="images/"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <div class="webdav-field">
            <label class="webdav-label" for="picgo-field-5">分支</label>
            <input
              id="picgo-field-5"
              v-model.trim="form.githubBranch"
              type="text"
              placeholder="main"
              spellcheck="false"
              autocomplete="off"
            />
          </div>
        </div>
        <div class="webdav-field">
          <label class="webdav-label" for="picgo-field-6">图片访问前缀（可选）</label>
          <input
            id="picgo-field-6"
            v-model.trim="form.publicBaseUrl"
            type="text"
            placeholder="https://raw.githubusercontent.com/用户名/仓库/main/images/"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <label class="webdav-switch webdav-switch--proxy">
          <input v-model="form.tinypngEnabled" type="checkbox" />
          <span>上传前用 TinyPNG 自动压缩</span>
        </label>
        <div v-if="form.tinypngEnabled" class="webdav-field">
          <label class="webdav-label" for="picgo-field-7">TinyPNG API Key</label>
          <input
            id="picgo-field-7"
            v-model.trim="form.tinypngApiKey"
            type="password"
            placeholder="到 tinypng.com/developers 免费申请"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <p class="webdav-hint">
          使用 PicGo JSON 协议上传：POST 包含 base64 图片的 list 数组，自动识别 success 与 result
          字段、常见的 url 与 data.url 字段，也会接受纯文本图片地址。无需安装本地 PicGo
          客户端，项目自带 cloudflare-worker/picgo-upload.js，部署到 Cloudflare Workers 后把 /upload
          地址填到上方即可；任何支持该协议且允许跨域的云端接口也都可用。该 Worker 同时提供 /tinypng
          压缩代理，因为 TinyPNG 官方接口不允许浏览器直接跨域，勾选压缩后会自动通过同一 Worker
          转发。GitHub Token、图床仓库与图片访问前缀可在此直接填写，留空则使用 Worker 环境变量
          GITHUB_TOKEN / GITHUB_REPO / PUBLIC_BASE_URL；图片目录默认
          `images/`，留空则存到仓库根目录，分支默认 `main`。填写 Token 与公开仓库后，上传会直接返回
          GitHub raw 图片地址，无需在 Worker 后台配置
          Secrets；若手动填写了图片访问前缀，请让前缀中的目录与图片目录一致。未启用或上传失败时，图片会以
          base64 形式直接内嵌到文档中，配置保存在当前浏览器本地，登录后随账号加密同步到 Cloudflare
          KV。
        </p>
        <p v-if="message" class="webdav-message" :class="`is-${messageType}`">{{ message }}</p>
      </div>
      <div class="webdav-footer">
        <button type="button" class="webdav-btn" :disabled="testing" @click="onTest">
          {{ testing ? '测试中…' : '测试连接' }}
        </button>
        <button type="button" class="webdav-btn webdav-btn--primary" @click="onSave">
          保存设置
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import {
  TEST_IMAGE_DATA_URL,
  compressWithTinypng,
  dataUrlToFile,
  getPicgoConfig,
  picgoFieldHint,
  savePicgoConfig,
  uploadImageToPicgo
} from '@helper/picgo'
import { validateWorkerUrlField } from '@helper/workerUrl'

export default {
  name: 'PicgoDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      form: getPicgoConfig(),
      testing: false,
      message: '',
      messageType: 'success'
    }
  },

  watch: {
    visible(value) {
      if (value) {
        this.form = getPicgoConfig()
        this.message = ''
        this.messageType = 'success'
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
      if (event.key === 'Escape') this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
    validate() {
      const workerError = validateWorkerUrlField(this.form.url)
      if (workerError) return workerError
      if (this.form.tinypngEnabled && !String(this.form.tinypngApiKey || '').trim()) {
        return '启用 TinyPNG 压缩时请填写 API Key'
      }
      const hint = picgoFieldHint(this.form)
      if (hint) return hint
      return ''
    },
    async onTest() {
      const error = this.validate()
      if (error) {
        this.message = error
        this.messageType = 'error'
        return
      }
      this.testing = true
      this.message = ''
      try {
        let file = dataUrlToFile(TEST_IMAGE_DATA_URL, 'picgo-test.png')
        let note = ''
        if (this.form.tinypngEnabled) {
          const compressed = await compressWithTinypng(this.form, file)
          note = `，TinyPNG ${file.size}B → ${compressed.size}B`
          file = compressed
        }
        const url = await uploadImageToPicgo(Object.assign({}, this.form, { enabled: true }), file)
        this.message = `连接成功${note}，返回地址：${url}`
        this.messageType = 'success'
      } catch (e) {
        this.message = '测试失败：' + ((e && e.message) || '未知错误')
        this.messageType = 'error'
      } finally {
        this.testing = false
      }
    },
    onSave() {
      const error = this.validate()
      if (error) {
        this.message = error
        this.messageType = 'error'
        return
      }
      const config = savePicgoConfig(this.form)
      this.$emit('saved', config)
      this.close()
    }
  }
}
</script>

<style lang="less">
@import './../assets/styles/style.less';
</style>
