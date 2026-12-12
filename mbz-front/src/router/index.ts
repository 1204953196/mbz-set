import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";

import DefaultLayout from "@/layouts/DefaultLayout.vue";
import PortalLayout from "@/layouts/PortalLayout.vue";
import { isSessionAuthenticated } from "@/utils/portalSession";

/**
 * 路由表（组长维护骨架）。
 *
 * 页面结构口径（2026-12-11 改版）：
 * ------------------------------------------------------------------
 * 两套壳，两类页面，职责不重叠：
 *
 * 1) 门户官网壳（PortalLayout，公开）
 *    - "/"        门户官网首页：品牌 / 能力 / 课程 / 师资 + 访客客服入口
 *    - "/login"   登录页
 *    门户官网**不承载任何学习类功能内容**（学习进度、练习、考试、学情一律不进首页）。
 *
 * 2) 应用壳（DefaultLayout，登录后的功能工作区）
 *    - "/home"        登录后工作台（功能中枢）：本期需求全部功能的目录与入口
 *    - "/chat"        对话页：只承载答疑助教（?tab=teaching，需登录）；
 *                     营销客服不在登录后工作台保留，访客咨询走门户官网浮窗
 *    - "/practice"    自主练习（组员1）
 *    - "/exam"        章节考试（组员1）
 *    - "/analytics"   学情看板（组员4）
 *
 * 横向跳转通道：**只有应用壳左侧导航**（config/navigation.ts 一处配置）。
 * 首页与功能页之间通过 /home 收敛，不互相复制内容。
 *
 * 各领域 owner 交付自己的页面后，只需把对应 component 换成自己的 view，
 * 路径与页面入口保持不变，避免动布局与导航。
 */
const routes: RouteRecordRaw[] = [
  {
    // 门户官网壳：对外获客层
    path: "/",
    component: PortalLayout,
    children: [
      {
        path: "",
        name: "portal-home",
        component: () => import("@/views/portal/PortalHomeView.vue"),
        meta: { title: "首页", shell: "portal" }
      },
      {
        path: "login",
        name: "portal-login",
        component: () => import("@/views/portal/PortalLoginView.vue"),
        meta: { title: "登录", shell: "portal" }
      }
    ]
  },
  {
    // 应用壳：登录后工作台（功能中枢）
    path: "/home",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "workspace-home",
        component: () => import("@/views/workspace/WorkspaceHomeView.vue"),
        meta: { title: "工作台", requiresAuth: true }
      }
    ]
  },
  {
    // 应用壳：所有课程（组长）
    path: "/courses",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "all-courses",
        component: () => import("@/views/courses/AllCoursesView.vue"),
        meta: { title: "所有课程", requiresAuth: true }
      }
    ]
  },
  {
    // 应用壳：我的课程（组长）
    path: "/my-courses",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "my-courses",
        component: () => import("@/views/courses/MyCoursesView.vue"),
        meta: { title: "我的课程", requiresAuth: true }
      }
    ]
  },
  {
    // 应用壳：对话页（营销 / 答疑双标签）
    path: "/chat",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "chat",
        component: () => import("@/views/chat/ChatPage.vue"),
        meta: { title: "对话页" }
      }
    ]
  },
  {
    // 应用壳：自主练习（组员1）
    path: "/practice",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "practice",
        component: () => import("@/views/placeholder/PracticePlaceholder.vue"),
        meta: { title: "自主练习", requiresAuth: true }
      }
    ]
  },
  {
    // 应用壳：章节考试（组员1）
    path: "/exam",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "exam",
        component: () => import("@/views/placeholder/ExamPlaceholder.vue"),
        meta: { title: "章节考试", requiresAuth: true }
      }
    ]
  },
  {
    // 应用壳：学情看板（组员4）
    path: "/analytics",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "analytics",
        component: () => import("@/views/placeholder/AnalyticsPlaceholder.vue"),
        meta: { title: "学情看板", requiresAuth: true }
      }
    ]
  },
  {
    // 旧门户路径兼容：/portal -> /，/portal/login -> /login
    path: "/portal/login",
    redirect: "/login"
  },
  {
    path: "/portal",
    redirect: "/"
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/"
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to) {
    // 页内锚点（如 /#courses）平滑滚动到对应模块
    if (to.hash) {
      return { el: to.hash, behavior: "smooth" };
    }
    return { top: 0 };
  }
});

/**
 * 登录守卫（组长维护的骨架口径）
 * ------------------------------------------------------------------
 * - 门户官网 "/" 与登录页 "/login" 对所有人可见；
 * - 登录后工作台 "/home"、练习 "/practice"、考试 "/exam"、看板 "/analytics" 必须登录；
 *   未登录访问直接跳登录页，并用 query.redirect 记住原目标，登录后回跳；
 * - 对话页 "/chat" 只承载答疑助教，答疑标签（?tab=teaching）需要登录；
 *   其它标签（含旧地址 ?tab=sales）由页面落到答疑助教，未登录显示「去登录」；
 * - 已登录再访问 /login 时直接回工作台，避免重复登录。
 *
 * 登录态判定统一走 utils/portalSession.ts（sessionStorage），
 * 与 portal store 的写入保持一致，刷新页面后守卫依然生效。
 */
router.beforeEach((to) => {
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth === true);
  if (requiresAuth && !isSessionAuthenticated()) {
    return { path: "/login", query: { redirect: to.fullPath } };
  }
  // 对话页按标签鉴权：答疑助教仅登录可用
  if (to.path === "/chat" && to.query.tab === "teaching" && !isSessionAuthenticated()) {
    return { path: "/login", query: { redirect: to.fullPath } };
  }
  if (to.path === "/login" && isSessionAuthenticated()) {
    return { path: "/home" };
  }
  return true;
});

router.afterEach((to) => {
  const title = (to.meta.title as string | undefined) ?? "";
  document.title = title ? title + " · 码帮智" : "码帮智 · 教育智能体平台";
});

export default router;
