/**
 * 管理端功能权限目录，与后端返回的权限键保持一致。
 *
 * 管理后台只有一种角色「管理人员」，所有账号按功能权限判断；
 * 前端只用它渲染勾选项与做菜单可见性提示，真正的权限判断始终在后端。
 * 即使有人篡改浏览器里的权限列表，接口仍会返回 403。
 *
 * 旧医疗业务（知识图谱 / 文献 / 配置 / 审计 / 用户）的权限项已随页面一并移除。
 *
 * 这里只列**已交付模块**的权限项；02 文档 §7 的 adminPermission 完整全集见
 * src/types/admin.ts 的 AdminPermission（账号开通按全集授权）。
 */
export interface PermissionOption {
  key: string
  label: string
  description: string
}

export const PERMISSION_CATALOG: PermissionOption[] = [
  {
    key: 'kb.sales',
    label: '营销助手资料库',
    description: '维护营销助手资料库：上传资料、查看切片、审核发布。',
  },
  {
    key: 'kb.teaching',
    label: '智能助教资料库',
    description: '维护智能助教资料库：上传资料、绑定课程章节、审核发布。',
  },
  {
    key: 'kb.review',
    label: '资料审核',
    description: '提交审核、通过或驳回资料，驳回需填写审核意见。',
  },
  {
    key: 'kb.chunks',
    label: '切片管理',
    description: '浏览资料切片正文、标题路径与页码。',
  },
  {
    key: 'kb.settings',
    label: '检索配置',
    description: '读写检索阈值与返回条数（topK），保存后即时生效。',
  },
  {
    key: 'kb.overview',
    label: '库概览',
    description: '查看资料数、切片数、生效版本、模型与阈值等库级统计。',
  },
  {
    key: 'users',
    label: '账号管理',
    description: '创建、编辑、启停与删除后台账号，配置功能权限。',
  },
  {
    key: 'sales.leads',
    label: '预约记录查看',
    description: '只读查看门户咨询提交的预约列表（手机号与微信号已脱敏）。',
  },
]

export const PERMISSION_LABELS: Record<string, string> = Object.fromEntries(
  PERMISSION_CATALOG.map((item) => [item.key, item.label]),
)

export interface AdminLike {
  permissions: string[]
}

/** 权限判断只看后端返回的生效权限；角色不参与。 */
export function can(profile: AdminLike | null, permission: string): boolean {
  return !!profile && profile.permissions.includes(permission)
}

/**
 * 菜单可见性。
 *
 * 后端没给权限清单（空数组）时不做前端过滤、全部显示 —— 否则页面会没有入口；
 * 这只是体验，真正的拦截仍然在后端（403）。
 */
export function canAccess(required: string[], granted: string[]): boolean {
  if (!required.length) return true
  if (!granted.length) return true
  return required.some((key) => granted.includes(key))
}
