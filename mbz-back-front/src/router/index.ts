import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AdminLayout from '@/views/AdminLayout.vue'
import AdminLoginView from '@/views/AdminLoginView.vue'
import { hasAdminToken } from '@/utils/adminToken'

/**
 * 路由表：登录页是未登录时的首页，登录成功后进入管理界面 `/admin`。
 *
 * 两个资料库页面共用同一个组件，靠 props 区分 kbType；
 * 用 history 模式（干净 URL），生产环境需网关把所有路径回退到 index.html。
 */
const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/admin' },
  {
    path: '/admin/login',
    name: 'admin-login',
    component: AdminLoginView,
    meta: { title: '管理登录' },
  },
  {
    path: '/admin',
    name: 'admin',
    component: AdminLayout,
    redirect: '/admin/kb/sales',
    meta: { requiresAdmin: true, title: '管理后台' },
    children: [
      {
        path: 'kb/sales',
        name: 'admin-kb-sales',
        component: () => import('@/views/kb/KbManageView.vue'),
        props: { kbType: 'sales' },
        meta: { title: '营销助手资料库' },
      },
      {
        path: 'kb/teaching',
        name: 'admin-kb-teaching',
        component: () => import('@/views/kb/KbManageView.vue'),
        props: { kbType: 'teaching' },
        meta: { title: '智能助教资料库' },
      },
      {
        path: 'conversations',
        name: 'admin-conversations',
        component: () => import('@/views/conversations/ConversationManageView.vue'),
        meta: { title: '会话管理' },
      },
      {
        path: 'users',
        name: 'admin-users',
        component: () => import('@/views/users/UserManageView.vue'),
        meta: { title: '账号管理' },
      },
      {
        path: 'leads',
        name: 'admin-leads',
        component: () => import('@/views/leads/LeadManageView.vue'),
        meta: { title: '预约列表' },
      },
    ],
  },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

// 前端只做「有没有登录令牌」的门槛，真正的数据权限由后端接口兜底。
router.beforeEach((to) => {
  if (to.meta.requiresAdmin && !hasAdminToken()) {
    return { name: 'admin-login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'admin-login' && hasAdminToken()) {
    return { name: 'admin' }
  }
  return true
})

// 切换页面时同步浏览器标题，比在每个组件里手写更集中。
router.afterEach((to) => {
  const title = (to.meta.title as string | undefined) ?? '管理后台'
  document.title = `码帮智 · ${title}`
})
