/** @format */

import Vue from 'vue'
import './global.js'
import App from './App.vue'
import './assets/styles/ui-polish.css'
import router from './router'
import './registerServiceWorker'
import { applyTheme, getTheme } from '@helper/theme'

// 尽早写入主题，避免首屏闪烁
applyTheme(getTheme())

new Vue({
  router,
  render: h => h(App)
}).$mount('#app')
