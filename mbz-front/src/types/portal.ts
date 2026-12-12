/**
 * 门户官网展示模型（组长维护）
 * ------------------------------------------------------------------
 * 用于门户官网首页 / 的**静态骨架数据**，只描述展示结构，不参与后端契约。
 *
 * 边界（页面结构规范）：门户官网是「对外获客层」，
 * 只放品牌、课程、师资、能力介绍与访客客服入口；
 * 学习进度、练习、考试、学情等**登录后的功能内容不进这里**，
 * 一律收敛到登录后工作台 /home 与应用壳左侧导航。
 *
 * - 外部 ID（courseId / teacherId）一律 string（D-14，避免 JS 精度丢失）；
 * - 视觉基准 https://www.apple.com.cn/ ，theme 只保留中性色系
 *   （light / dark / accent / silver / sand / graphite）；
 * - 真实接入接口后，字段以 02 文档冻结契约为准，本文件按需收敛。
 */

/** 轮播 Banner 帧 */
export interface PortalBannerSlide {
  bannerId: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  /** 点击 CTA 触发的动作：锚点或客服入口 */
  ctaTarget: string;
  /** 点击 CTA 原地打开门户咨询助手（不跳转页面）；缺省按 ctaTarget 跳转 */
  ctaAction?: "consult";
  /** 主题底色关键字：light 浅底 / dark 深底 / accent 强调蓝底 */
  theme: "light" | "dark" | "accent";
  /** 背景配图（public/images 下的绝对路径）；缺省时回退到纯色底 */
  image?: string;
}

/** 课程卡片 */
export interface PortalCourseCard {
  courseId: string;
  title: string;
  summary: string;
  teacher: string;
  /** 售价（骨架数据，单位：元） */
  price: number;
  lessonCount: number;
  tags: string[];
  /** 封面主题底色关键字（中性色系） */
  theme: "silver" | "graphite" | "accent" | "sand";
  /** 封面配图（public/images 下的绝对路径）；缺省时回退到渐变底 */
  image?: string;
}

/** 名师卡片 */
export interface PortalTeacherCard {
  teacherId: string;
  name: string;
  title: string;
  studentCount: number;
  courseCount: number;
  /** 头像占位文字（取姓名末两字）；有 image 时不展示 */
  initials: string;
  /** 头像配图（public/images 下的绝对路径）；缺省时回退到 initials 文字头像 */
  image?: string;
}

/** 平台能力介绍卡（门户官网的能力概览区） */
export interface PortalCapabilityCard {
  capabilityId: string;
  title: string;
  summary: string;
  /** 能力要点，用于官网静态介绍 */
  points: string[];
  /** 对应功能域页面入口（登录后使用）；action 为 consult 时不跳转，不需要给 */
  route?: string;
  /** 点击行动点原地打开门户咨询助手（不跳转页面）；缺省按 route 跳转 */
  action?: "consult";
  /** 主题底色关键字 */
  theme: "light" | "dark" | "accent";
}
