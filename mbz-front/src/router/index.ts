import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";

import DefaultLayout from "@/layouts/DefaultLayout.vue";
import PortalLayout from "@/layouts/PortalLayout.vue";
import { isSessionAuthenticated } from "@/utils/portalSession";

// 公开的选课与咨询在门户内完成，登录后从课程或记录直接进入相应学习任务。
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
    path: "/home",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "workspace-home",
        component: () => import("@/views/workspace/WorkspaceHomeView.vue"),
        meta: { title: "学习首页", requiresAuth: true }
      }
    ]
  },
  {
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
    path: "/chat",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "chat",
        component: () => import("@/views/chat/ChatPage.vue"),
        meta: { title: "AI 答疑" }
      }
    ]
  },
  {
    path: "/practice",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "practice",
        component: () => import("@/views/practice/PracticeView.vue"),
        meta: { title: "自主练习", requiresAuth: true }
      }
    ]
  },
  {
    path: "/exam",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "exam",
        component: () => import("@/views/practice/ExamView.vue"),
        meta: { title: "章节考试", requiresAuth: true }
      }
    ]
  },
  {
    path: "/analytics",
    component: DefaultLayout,
    children: [
      {
        path: "",
        name: "analytics",
        component: () => import("@/views/analytics/AnalyticsBoardView.vue"),
        meta: { title: "学情报告", requiresAuth: true }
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
    const anchor = to.hash === "#teachers" ? "#faq" : to.hash;
    if (["#courses", "#capabilities", "#faq"].includes(anchor)) {
      const section = document.querySelector(anchor);
      const top = section ? parseFloat(getComputedStyle(section).scrollMarginTop) || 0 : 0;
      return {
        el: anchor,
        top,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
      };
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
