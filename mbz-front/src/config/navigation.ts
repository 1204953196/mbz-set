/**
 * 导航配置（组长维护，页面结构单一数据源）
 * ------------------------------------------------------------------
 * 两套壳的导航都从这里出，新增功能页只改本文件一处：
 * - publicNavItems：门户官网顶栏（/ 与 /login 共用门户壳）
 * - appNavGroups：登录后应用壳左侧导航（工作台 + 四个功能页）
 *
 * 层级约定：
 * - 门户官网 = 品牌与获客，只承载公开内容；访客咨询走首页咨询按钮与右下角浮窗，
 *   顶栏不再挂「在线咨询」；
 * - 应用壳 = 登录后的功能工作区，左侧导航是功能页之间的唯一横向跳转通道；
 * - 对话页只承载答疑助教（?tab=teaching），仅登录后可用；
 *   营销客服不在登录后工作台保留，访客咨询走门户官网右下角浮窗。
 */

import type { AppNavGroup, AppNavItem, PublicNavItem } from "@/types";

export const publicNavItems: PublicNavItem[] = [
  { key: "home", label: "首页", to: "/", desc: "平台介绍与课程展示" },
  { key: "capabilities", label: "平台能力", to: "/#capabilities", desc: "四大智能体能力概览" },
  { key: "courses", label: "热门课程", to: "/#courses", desc: "在售课程与师资" }
];

export const appNavGroups: AppNavGroup[] = [
  {
    key: "workspace",
    label: "工作区",
    items: [
      {
        key: "home",
        label: "工作台",
        to: "/home",
        path: "/home",
        icon: "HomeFilled",
        requiresAuth: true,
        desc: "需求功能全景与快捷入口"
      }
    ]
  },
  {
    key: "courses",
    label: "课程",
    items: [
      {
        key: "all-courses",
        label: "所有课程",
        to: "/courses",
        path: "/courses",
        icon: "Collection",
        requiresAuth: true,
        desc: "平台在售课程"
      },
      {
        key: "my-courses",
        label: "我的课程",
        to: "/my-courses",
        path: "/my-courses",
        icon: "Notebook",
        requiresAuth: true,
        desc: "已购课程"
      }
    ]
  },
  {
    key: "chat",
    label: "智能对话",
    items: [
      {
        key: "teaching",
        label: "答疑助教",
        to: "/chat?tab=teaching",
        path: "/chat",
        tab: "teaching",
        icon: "Reading",
        requiresAuth: true,
        desc: "课件答疑并溯源到出处"
      }
    ]
  },
  {
    key: "practice",
    label: "练习与考试",
    items: [
      {
        key: "practice",
        label: "自主练习",
        to: "/practice",
        path: "/practice",
        icon: "EditPen",
        requiresAuth: true,
        desc: "选课选视频、出题答题与判分"
      },
      {
        key: "exam",
        label: "章节考试",
        to: "/exam",
        path: "/exam",
        icon: "Tickets",
        requiresAuth: true,
        desc: "固定题量出卷与考试记录"
      }
    ]
  },
  {
    key: "analytics",
    label: "学情",
    items: [
      {
        key: "analytics",
        label: "学情看板",
        to: "/analytics",
        path: "/analytics",
        icon: "TrendCharts",
        requiresAuth: true,
        desc: "画像、掌握度趋势与薄弱点"
      }
    ]
  }
];

/** 扁平化后的应用导航项（便于查找与激活态判定） */
export const appNavItems: AppNavItem[] = appNavGroups.flatMap((group) => group.items);
