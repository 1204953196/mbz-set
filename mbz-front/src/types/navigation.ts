/**
 * 导航与功能清单类型（组长维护）
 * ------------------------------------------------------------------
 * 页面结构约定的类型出口，对应「登录后各功能页面的布局与导航方式」：
 * - AppNavItem / AppNavGroup：登录后应用壳左侧导航的菜单结构；
 * - PublicNavItem：门户官网顶栏的公开导航；
 * - FeatureDomain / FeatureItem：需求功能清单（FR 编号 → 功能 → 页面入口），
 *   登录后工作台首页按此渲染，保证「需求里列出的功能全部可见、可跳转」。
 *
 * 字段只描述展示结构，不参与后端契约（后端字段以 02 文档为准）。
 */

export interface AppNavItem {
  key: string
  label: string
  /** 站内路径（含 query，例如 /chat?tab=teaching） */
  to: string
  /** 路由路径，用于激活态判定 */
  path: string
  /** query 参数（对话页按标签区分入口） */
  tab?: string
  /** Element Plus 图标组件名 */
  icon: string
  /** 是否仅登录后可见 */
  requiresAuth: boolean
  /** 一句话说明，导航与工作台共用 */
  desc: string
}

export interface AppNavGroup {
  key: string
  label: string
  items: AppNavItem[]
}

export interface PublicNavItem {
  key: string
  label: string
  /** 站内路径或页内锚点（#courses） */
  to: string
  desc: string
}

export interface FeatureItem {
  /** 需求编号，如 FR-010 */
  fr: string
  title: string
  desc: string
  /** 该功能所在页面入口 */
  to: string
}

export interface FeatureDomain {
  key: string
  title: string
  summary: string
  /** 领域主页入口 */
  to: string
  owner: string
  items: FeatureItem[]
}
