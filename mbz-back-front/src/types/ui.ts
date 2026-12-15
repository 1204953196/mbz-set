import type { Component } from 'vue'

/**
 * 后台侧栏菜单的展示结构（只描述 UI，不涉及接口契约）。
 */
export interface AdminMenuItem {
  /** 路由名，也用作菜单唯一键。 */
  name: string
  /** 菜单文案。 */
  title: string
  /** 菜单图标组件。 */
  icon: Component
  /** 可见所需的权限键；空数组表示登录即可见。 */
  permissions: string[]
}

export interface AdminMenuGroup {
  label: string
  items: AdminMenuItem[]
}
