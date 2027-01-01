/**
 * 构建后处理：给入口脚本补 defer，使 HTML 解析不被脚本执行打断。
 * 兼容 html-minifier 压缩后的无引号属性写法。
 */
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'dist', 'index.html')
if (!fs.existsSync(file)) {
  console.error('[postbuild] 未找到构建产物：' + file)
  process.exit(1)
}

const html = fs.readFileSync(file, 'utf8')
const updated = html.replace(
  /<script\s+src=(?:"(\/js\/[^"]+\.js)"|(\/js\/[^ >]+\.js))><\/script>/g,
  (_, quoted, bare) => `<script src="${quoted || bare}" defer></script>`
)

if (updated !== html) {
  fs.writeFileSync(file, updated, 'utf8')
  console.log('[postbuild] 入口脚本已改为 defer')
} else {
  console.log('[postbuild] 无需调整入口脚本')
}
