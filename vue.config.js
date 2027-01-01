/** @format */

const path = require('path')
const SizePlugin = require('size-plugin')
const PrerenderSPAPlugin = new require('prerender-spa-plugin')

const isProductionEnvFlag = process.env.NODE_ENV === 'production'
// 云端构建容器不提供 Chromium，默认跳过 Puppeteer 预渲染；
// 本地需要生成预渲染 HTML 时设置 ENABLE_PRERENDER=1。
const shouldPrerender = isProductionEnvFlag && process.env.ENABLE_PRERENDER === '1'

function resolveRealPath(dir) {
  return path.join(__dirname, dir)
}

// 预渲染快照会保留运行时注入的脚本与样式（webpack 异步分块、Vditor 按需脚本等），
// 这些标签写进静态 HTML 后会变成同步阻塞资源并重复下载，这里在生成后统一清理，
// 让浏览器回到按需加载的原始行为。
function cleanPrerenderedHtml(html) {
  return html
    .replace(/<script[^>]*\scharset="utf-8"[^>]*><\/script>/g, '')
    // 仅移除 Vditor 运行时注入的外链脚本（保留模板中无 src 的 echarts 占位脚本）
    .replace(/<script[^>]*\ssrc="[^"]*"[^>]*\sid="vditor[^"]*"[^>]*><\/script>/g, '')
    .replace(/<script[^>]*\sid="vditor[^"]*"[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, '')
    .replace(/<link[^>]*\sid="vditor[^"]*"[^>]*>/g, '')
    // gtag.js 运行时自行注入的 GA4 脚本，避免快照中提前写死导致重复加载
    .replace(
      /<script[^>]*src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-[^"]*"[^>]*><\/script>/g,
      ''
    )
    // 预渲染期间按需加载器注入的 CDN 脚本（如 echarts），交给运行时重新按需加载
    .replace(/<script[^>]*src="https:\/\/cdn\.jsdmirror\.com\/[^"]*"[^>]*><\/script>/g, '')
    .replace(/<link[^>]*rel="stylesheet"[^>]*href="\/css\/chunk-[^"]*"[^>]*>/g, '')
    .replace(/<link[^>]*href="\/css\/chunk-[^"]*"[^>]*rel="stylesheet"[^>]*>/g, '')
    // 入口脚本改为 defer：先解析 HTML，再执行脚本接管交互（兼容压缩后的无引号属性）
    .replace(
      /<script src=(?:"(\/js\/[^"]+\.js)"|(\/js\/[^ >]+\.js))><\/script>/g,
      (_, quoted, bare) => `<script src="${quoted || bare}" defer></script>`
    )
}

// https://github.com/vuejs/vue-docs-zh-cn/blob/master/vue-cli/config.md
module.exports = {
  // Project deployment base
  // By default we assume your app will be deployed at the root of a domain,
  // e.g. https://www.my-app.com/
  // If your app is deployed at a sub-path, you will need to specify that
  // sub-path here. For example, if your app is deployed at
  // https://www.foobar.com/my-app/
  // then change this to '/my-app/'
  publicPath: '/',

  // where to output built files
  outputDir: 'dist',

  // whether to use eslint-loader for lint on save.
  // valid values: true | false | 'error'
  // when set to 'error', lint errors will cause compilation to fail.
  lintOnSave: true,

  // https://cli.vuejs.org/config/#runtimecompiler
  runtimeCompiler: false,

  // babel-loader skips `node_modules` deps by default.
  // explicitly transpile a dependency with this option.
  transpileDependencies: [
    /* string or regex */
  ],

  // 生产构建默认输出 source map：Lighthouse 的「缺少源映射」提示会消失，线上排查问题时也可还原原始代码。
  // 源映射只在打开开发者工具时才会被下载，不影响普通访问的传输体积；不需要时可用 SOURCEMAP=false 关闭。
  productionSourceMap: process.env.SOURCEMAP !== 'false',

  // tweak internal webpack configuration.
  // see https://github.com/vuejs/vue-cli/blob/dev/docs/webpack.md
  chainWebpack: config => {
    config.resolve.alias
      .set('vue$', 'vue/dist/vue.esm.js')
      .set('@helper', resolveRealPath('src/helper'))
      .set('@config', resolveRealPath('src/config'))
      .set('@pages', resolveRealPath('src/pages'))
      .set('@assets', resolveRealPath('src/assets'))
      .set('@router', resolveRealPath('src/router'))
      .set('@mixins', resolveRealPath('src/mixins'))
      .set('@components', resolveRealPath('src/components'))
      .set('@vendor', resolveRealPath('vendor'))

    // vendor 目录存放已降级的第三方浏览器构建，跳过 babel 与 eslint 处理，避免旧版 Babel 解析新语法
    config.module.rule('js').exclude.add(resolveRealPath('vendor'))
    config.module.rule('eslint').exclude.add(resolveRealPath('vendor'))

    // 关闭 async 分块预取：html-to-docx、html2pdf 等大块只在导出时才会用到，
    // 首屏 prefetch 会额外占用数 MB 带宽，交给 webpack 在真正 import() 时按需加载
    config.plugins.delete('prefetch')

    // 直接以字符串形式引入 README.md 等 Markdown 文件
    config.module
      .rule('md-string')
      .test(/\.md$/)
      .use('md-string-loader')
      .loader(resolveRealPath('build/md-string-loader.js'))

    // remove the old loader & add new one
    config.module.rules.delete('svg')
    config.module
      .rule('svg')
      .test(/\.svg$/)
      .use('svg-sprite-loader')
      .loader('svg-sprite-loader')
      .options({
        name: '[name]-[hash:7]',
        prefixize: true
      })

    const splitOptions = config.optimization.get('splitChunks')
    config.optimization.splitChunks(
      Object.assign({}, splitOptions, {
        // （缺省值5）按需加载时的最大并行请求数
        maxAsyncRequests: 16,
        // （默认值3）入口点上的最大并行请求数
        maxInitialRequests: 16,
        // （默认值：1）分割前共享模块的最小块数
        minChunks: 1,
        // （默认值：30000）块的最小大小
        minSize: 30000,
        // webpack 将使用块的起源和名称来生成名称: `vendors~main.js`,如项目与"~"冲突，则可通过此值修改，Eg: '-'
        automaticNameDelimiter: '~',
        // cacheGroups is an object where keys are the cache group names.
        name: true,
        cacheGroups: {
          default: false,
          common: {
            name: `chunk-common`,
            minChunks: 2,
            priority: -20,
            chunks: 'initial',
            reuseExistingChunk: true
          },
          element: {
            name: 'element',
            test: /[\\/]node_modules[\\/]element-ui[\\/]/,
            chunks: 'initial',
            // 默认组的优先级为负数，以允许任何自定义缓存组具有更高的优先级（默认值为0）
            priority: -30
          }
        }
      })
    )

    // https://github.com/webpack-contrib/webpack-bundle-analyzer
    if (process.env.npm_config_report) {
      config
        .plugin('webpack-bundle-analyzer')
        .use(require('webpack-bundle-analyzer').BundleAnalyzerPlugin)
    }
  },

  configureWebpack: {
    plugins: [
      shouldPrerender
        ? new PrerenderSPAPlugin({
            // Required - The path to the webpack-outputted app to prerender.
            staticDir: path.join(__dirname, 'dist'),
            // Required - Routes to render.
            routes: [
              '/',
              '/about-Nibora',
              '/export/pdf',
              '/export/png',
              '/export/jpeg',
              '/export/ppt'
            ],
            render: new PrerenderSPAPlugin.PuppeteerRenderer({
              renderAfterTime: 3000
            }),
            postProcess: context => {
              context.html = cleanPrerenderedHtml(context.html)
              return context
            },
            minify: {
              collapseWhitespace: true,
              keepClosingSlash: true,
              sortAttributes: true
            }
          })
        : () => {},
      isProductionEnvFlag ? new SizePlugin() : () => {}
    ]
  },

  // use thread-loader for babel & TS in production build
  // enabled by default if the machine has more than 1 cores
  parallel: require('os').cpus().length > 1,

  // options for the PWA plugin.
  // see => https://github.com/vuejs/vue-cli/tree/dev/packages/%40vue/cli-plugin-pwa
  // https://developers.google.com/web/tools/workbox/modules/workbox-webpack-plugin
  pwa: {
    name: 'Nibora 云笺',
    themeColor: '#F8F8F8',
    msTileColor: '#000000',
    appleMobileWebAppStatusBarStyle: 'black',
    iconPaths: {
      favicon32: 'img/icons/favicon-32x32.png',
      favicon16: 'img/icons/favicon-16x16.png',
      appleTouchIcon: 'img/icons/apple-touch-icon.png',
      maskIcon: 'img/icons/safari-pinned-tab.svg',
      msTileImage: 'img/icons/mstile-150x150.png'
    },
    // configure the workbox plugin (GenerateSW or InjectManifest)
    workboxPluginMode: 'InjectManifest',
    workboxOptions: {
      // swSrc is required in InjectManifest mode.
      swSrc: 'public/service-worker.js',
      // 只注入本地 precache-manifest，不加载 Google CDN 的 workbox-sw.js
      importWorkboxFrom: 'disabled'
    }
  },

  // configure webpack-dev-server behavior
  devServer: {
    open: process.platform === 'darwin',
    host: '0.0.0.0',
    port: 8081,
    https: false,
    hotOnly: false,
    // WebDAV 同源代理：浏览器把请求发到 /webdav-proxy，开发服务器转发到设置里的 WebDAV 服务，
    // 避免坚果云等服务未开放跨域（CORS）导致无法自动保存。
    before(app) {
      app.get('/webdav-proxy/health', (req, res) => {
        res.json({ ok: true, service: 'webdav-proxy' })
      })
      // 坚果云的 /dav 是 WebDAV 前缀，对应「我的坚果云」根目录；
      // 拦截在 /dav 根下直接 MKCOL 的请求（例如旧版本前端误建的 /dav/markdown-online-editor），
      // 只允许在「我的坚果云」内部创建文件夹
      app.use('/webdav-proxy', (req, res, next) => {
        const target = String(req.headers['x-webdav-target'] || '').trim()
        const rest = (req.url || '').replace(/^\/+/, '')
        if (req.method === 'MKCOL' && target === 'https://dav.jianguoyun.com') {
          let decoded = rest
          try {
            decoded = decodeURIComponent(rest)
          } catch (e) {
            /* 解码失败时按原文判断 */
          }
          if (!/^dav\/我的坚果云(\/|$)/.test(decoded)) {
            res.status(405).json({
              error: '坚果云只允许在「我的坚果云」目录内创建文件夹，请检查远程文件夹配置'
            })
            return
          }
        }
        next()
      })
    },
    proxy: {
      '/webdav-proxy': {
        target: 'https://dav.jianguoyun.com',
        changeOrigin: true,
        secure: false,
        router: req => {
          const target = String(req.headers['x-webdav-target'] || '').trim()
          if (/^https?:\/\/[^/]+$/i.test(target)) return target
          return 'https://dav.jianguoyun.com'
        },
        pathRewrite: { '^/webdav-proxy': '' },
        onProxyReq: proxyReq => {
          proxyReq.removeHeader('origin')
        },
        // 移除 WWW-Authenticate，避免认证失败时浏览器弹出原生 Basic Auth 登录框
        onProxyRes: proxyRes => {
          delete proxyRes.headers['www-authenticate']
        }
      }
    }
  },

  // options for 3rd party plugins
  pluginOptions: {}
}
