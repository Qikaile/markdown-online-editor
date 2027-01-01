/** @format */

import Frame from '@pages/partials/Frame'
import NotFound from '@pages/partials/NotFound'
// 首页是首屏必需页面，直接同步引入，避免额外的路由分块请求与样式延迟
import Main from '@pages/Main'

export default [
  {
    path: '/',
    meta: {
      title: window.$appTitle
    },
    component: Main
  },
  {
    path: '/about-Nibora',
    meta: {
      title: `关于 | ${window.$appTitle}`
    },
    component: Frame,
    children: [
      {
        path: '',
        meta: {
          title: `关于 | ${window.$appTitle}`
        },
        component: resolve => require(['@pages/About'], resolve)
      }
    ]
  },
  {
    path: '/index',
    redirect: '/'
  },
  {
    path: '*',
    meta: {
      title: 'Page Not Found'
    },
    component: NotFound
  }
]
