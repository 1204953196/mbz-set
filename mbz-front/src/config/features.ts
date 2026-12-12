/**
 * 需求功能清单（组长维护，页面结构单一数据源）
 * ------------------------------------------------------------------
 * 用途：登录后工作台首页（/home）按此清单渲染功能目录，
 * 每个功能都带 FR 编号、说明与页面入口 —— 展示范围内**不重不漏、可点直达**。
 *
 * 覆盖范围 = 工作台当前展示范围：
 *   FR-008~FR-009 答疑助教（组员3）/ FR-010~FR-021 自主练习（组员1）
 *   FR-022~FR-024 学情分析（组员4）/ FR-036~FR-040 章节考试（组员1）
 *   FR-001~FR-006 营销客服不在登录后工作台保留（左侧导航与对话页都没有营销入口，
 *   访客咨询走门户官网右下角浮窗）；
 *   FR-007 编号空缺、FR-025~FR-035 本期不做 —— 均不出现在本清单里（未定义即不实现）。
 *
 * 边界：本清单只写「功能叫什么、在哪一页」，不写功能细节实现；
 * 详情一律由对应 owner 的页面承载，首页不重复渲染功能内容。
 */

import type { FeatureDomain } from "@/types";

export const featureDomains: FeatureDomain[] = [
  {
    key: "teaching",
    title: "答疑助教",
    summary: "基于课件 RAG 的知识点讲解，回答可溯源到原始课件位置",
    to: "/chat?tab=teaching",
    owner: "组员3",
    items: [
      { fr: "FR-008", title: "课件答疑与溯源", desc: "检索课件片段作答并给出章节路径与原文出处", to: "/chat?tab=teaching" },
      { fr: "FR-009", title: "会话记录管理", desc: "每轮两条记录，助手消息携带溯源来源列表", to: "/chat?tab=teaching" }
    ]
  },
  {
    key: "practice",
    title: "自主练习",
    summary: "按已学视频即时出题，自动判分，结果可回顾",
    to: "/practice",
    owner: "组员1",
    items: [
      { fr: "FR-010", title: "课程与视频展示", desc: "拉取已购课程与已学完视频，时长为浮点秒", to: "/practice" },
      { fr: "FR-011", title: "练习时长校验", desc: "前端校验累计时长 45 至 120 分钟并实时提示差额", to: "/practice" },
      { fr: "FR-012", title: "视频内容直读出题", desc: "直读课件内容清洗后作上下文，缺失即提示补录", to: "/practice" },
      { fr: "FR-013", title: "四类题型", desc: "多选、论述、代码填空、场景四类固定题型", to: "/practice" },
      { fr: "FR-014", title: "题量映射", desc: "按内容长度分档确定多选与论述题量", to: "/practice" },
      { fr: "FR-015", title: "题型分配", desc: "场景题固定 1 题，代码题仅在代码块足够时出现", to: "/practice" },
      { fr: "FR-016", title: "多视频内容合并", desc: "合并后按总长度计算题量", to: "/practice" },
      { fr: "FR-017", title: "每次重新出题", desc: "不复用历史题，无题库无换批", to: "/practice" },
      { fr: "FR-018", title: "练习归属", desc: "一次练习共用一个 practiceId，题目挂该练习", to: "/practice" },
      { fr: "FR-019", title: "自动判分与批改", desc: "客观题确定性判分，主观题大模型批改", to: "/practice" },
      { fr: "FR-020", title: "结果展示", desc: "百分制总分与逐题得分反馈", to: "/practice" },
      { fr: "FR-021", title: "练习历史回顾", desc: "历史列表倒序仅已提交，可逐题回顾", to: "/practice" }
    ]
  },
  {
    key: "exam",
    title: "章节考试",
    summary: "按章节固定题量出卷，判分口径与练习一致，另立考试记录",
    to: "/exam",
    owner: "组员1",
    items: [
      { fr: "FR-036", title: "课程选择与摘要聚合", desc: "按章节聚合视频标题与摘要，空摘要过滤", to: "/exam" },
      { fr: "FR-037", title: "章节考试出题", desc: "固定 20 多选 5 论述 1 代码 1 场景，无代码块则 26 题", to: "/exam" },
      { fr: "FR-038", title: "考试判分与回顾", desc: "复用练习判分与结果展示，按考试类型落表", to: "/exam" },
      { fr: "FR-039", title: "考试记录", desc: "独立考试记录列表，展示课程标题与成绩", to: "/exam" },
      { fr: "FR-040", title: "每日出题限额", desc: "练习每日 2 次、考试每日 1 次，按中国时区自然日", to: "/exam" }
    ]
  },
  {
    key: "analytics",
    title: "学情分析",
    summary: "只读统计：学习画像、掌握度趋势、薄弱点归因",
    to: "/analytics",
    owner: "组员4",
    items: [
      { fr: "FR-022", title: "学习画像", desc: "已购课程数、视频完成度、正确率、主观题均分、最近活跃", to: "/analytics" },
      { fr: "FR-023", title: "掌握度趋势", desc: "按章节与日期聚合正确率，供折线图展示", to: "/analytics" },
      { fr: "FR-024", title: "薄弱点归因", desc: "正确率低于 60% 的章节取前三并给出改进建议", to: "/analytics" }
    ]
  }
];

/** 本期交付范围内的全部 FR 编号（去重后升序），用于自检清单完整性 */
export const coveredFeatureRefs: string[] = Array.from(
  new Set(featureDomains.flatMap((domain) => domain.items.map((item) => item.fr)))
).sort();
