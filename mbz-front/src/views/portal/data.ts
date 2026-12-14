/**
 * 门户官网静态展示数据（组长维护）
 * ------------------------------------------------------------------
 * 页面结构口径（2026-12-11 改版）：门户官网是**对外获客层**，
 * 只放品牌主张、平台能力、师资，以及访客客服入口。
 *
 * 首页「热门课程」的数据不在此文件维护：它与「所有课程」页共用
 * api/mbzEdu.ts -> fetchFrontCourseList（只取第一页前 5 门），
 * 由 CourseCard 统一渲染，保证两处课程内容与展示一致。
 *
 * 原先挂在首页的「我的课程学习进度」「资料库」两块已移除：
 * - 学习进度与学情看板（/analytics）、练习历史（/practice）重合；
 * - 资料库与练习视频、考试内容来源重合。
 * 它们的归属是登录后的功能页，不是官网首页。
 */

import type { PortalBannerSlide, PortalCapabilityCard, PortalTeacherCard } from "@/types";

export const portalBanners: PortalBannerSlide[] = [
  {
    bannerId: "banner_001",
    title: "码帮智 · 教育智能体平台",
    subtitle: "营销咨询、答疑助教、自主练习与学情看板，打通学习闭环",
    ctaLabel: "立即咨询",
    ctaTarget: "/",
    ctaAction: "consult",
    theme: "dark",
    image: "/images/mbz/hero-1.jpg"
  },
  {
    bannerId: "banner_002",
    title: "AI 帮你批改，判分不再靠猜",
    subtitle: "客观题确定性判分，主观题大模型批改，单题异常不影响整体成绩",
    ctaLabel: "了解平台能力",
    ctaTarget: "/#capabilities",
    theme: "light",
    image: "/images/mbz/hero-2.jpg"
  },
  {
    bannerId: "banner_003",
    title: "学情可视化，薄弱点一目了然",
    subtitle: "掌握度趋势与薄弱点归因，学习路径由数据决定",
    ctaLabel: "进入工作台",
    ctaTarget: "/home",
    theme: "accent",
    image: "/images/mbz/course-llm-engine.jpg"
  }
];

export const portalCapabilities: PortalCapabilityCard[] = [
  {
    capabilityId: "cap_sales",
    title: "智能营销客服",
    summary: "售前咨询全流程：分类引导、课程推荐、报名咨询、线索留资",
    points: ["多轮课程分类引导", "课程推荐与报名咨询", "电话微信意向留资"],
    action: "consult",
    theme: "light"
  },
  {
    capabilityId: "cap_teaching",
    title: "智能答疑助教",
    summary: "基于课件检索作答，回答可溯源到原始课件位置",
    points: ["课件切块与向量检索", "回答附章节路径", "低置信度兜底不编造"],
    route: "/chat?tab=teaching",
    theme: "accent"
  },
  {
    capabilityId: "cap_practice",
    title: "自主练习",
    summary: "按已学视频即时出题，客观题确定性判分，结果可回顾",
    points: ["时长 45 至 120 分钟校验", "四类题型自动判分", "练习历史逐题回顾"],
    route: "/practice",
    theme: "dark"
  },
  {
    capabilityId: "cap_analytics",
    title: "学情分析",
    summary: "只读统计：学习画像、掌握度趋势、薄弱点归因",
    points: ["画像五项指标", "章节日期趋势折线", "薄弱点前三与建议"],
    route: "/analytics",
    theme: "light"
  }
];

export const portalTeachers: PortalTeacherCard[] = [
  {
    teacherId: "teacher_001",
    name: "凤雏老师",
    title: "大模型应用方向讲师",
    studentCount: 1280,
    courseCount: 6,
    initials: "凤",
    image: "/images/mbz/teacher-fengchu.jpg"
  },
  {
    teacherId: "teacher_002",
    name: "娜娜老师",
    title: "前端工程化讲师",
    studentCount: 960,
    courseCount: 4,
    initials: "娜",
    image: "/images/mbz/teacher-nana.jpg"
  },
  {
    teacherId: "teacher_003",
    name: "王老师",
    title: "数据库讲师",
    studentCount: 720,
    courseCount: 3,
    initials: "王",
    image: "/images/mbz/teacher-wang.jpg"
  },
  {
    teacherId: "teacher_004",
    name: "Bruce 老师",
    title: "算法与工程化讲师",
    studentCount: 1500,
    courseCount: 5,
    initials: "B",
    image: "/images/mbz/teacher-bruce.jpg"
  }
];
