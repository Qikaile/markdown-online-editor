/** @format */

import Vue from 'vue'
import Button from 'element-ui/lib/button'
import Dropdown from 'element-ui/lib/dropdown'
import DropdownMenu from 'element-ui/lib/dropdown-menu'
import DropdownItem from 'element-ui/lib/dropdown-item'
import Loading from 'element-ui/lib/loading'
import Message from 'element-ui/lib/message'
import MessageBox from 'element-ui/lib/message-box'

/* ------------------------Vue Global Config------------------------------ */
Vue.config.productionTip = false

/* ------------------------- Global Variable ------------------------------- */
import { appTitle } from './config/constant'
window.$appTitle = appTitle

/* ------------------------Vue Global Variable------------------------------ */
import { $utils, $document, $lodash } from '@helper'
Vue.prototype.$_ = $lodash
Vue.prototype.$utils = $utils
Vue.prototype.$document = $document
Vue.prototype.$message = options => Message(options)

/* ------------------------Vue Global Components------------------------------ */
// 按需引入用到的 Element UI 组件，避免整包打入；MessageBox 提供 $confirm / $alert / $prompt
Vue.use(Button)
Vue.use(Dropdown)
Vue.use(DropdownMenu)
Vue.use(DropdownItem)
Vue.use(Loading)
// lib 单文件不含 install，这里按 Element UI 全量安装时的写法挂载 MessageBox 相关方法
Vue.prototype.$msgbox = MessageBox
Vue.prototype.$alert = MessageBox.alert
Vue.prototype.$confirm = MessageBox.confirm
Vue.prototype.$prompt = MessageBox.prompt

import VueMeta from 'vue-meta'
Vue.use(VueMeta)

import Icon from '@components/Icon'
Vue.component('icon', Icon)
