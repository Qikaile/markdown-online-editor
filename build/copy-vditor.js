/**
 * 构建前把 Vditor 发行资源复制到 public/vendor/vditor，
 * 让编辑器运行时从本站加载 lute、图标、公式字体及按需图表库，
 * 避免第三方 CDN 5 分钟缓存导致的重复下载与渲染阻塞。
 * 目标目录由 .gitignore 忽略，不进入 Git 仓库。
 */
const fs = require('fs')
const path = require('path')

const src = path.join(__dirname, '..', 'node_modules', 'vditor', 'dist')
// Vditor 内部按 `${cdn}/dist/js/...` 拼接资源，因此保留 dist 这一层目录
const dest = path.join(__dirname, '..', 'public', 'vendor', 'vditor', 'dist')

if (!fs.existsSync(src)) {
  console.error('[copy-vditor] 未找到 Vditor 发行目录：' + src)
  process.exit(1)
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name)
    const destPath = path.join(to, entry.name)
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath)
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

copyDir(src, dest)
console.log('[copy-vditor] 已同步 Vditor 静态资源到 public/vendor/vditor')
