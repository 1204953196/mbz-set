import { http } from '@/api/http'
import { clearAdminToken, setAdminPermissions, setAdminSession } from '@/utils/adminToken'
import type {
  AdminLoginRequest,
  AdminLoginResponse,
  AdminProfile,
  AdminUser,
  AdminUserCreatePayload,
  AdminUserQuery,
  AdminUserUpdatePayload,
  PageResult,
} from '@/types/admin'

/**
 * 管理端鉴权接口。
 *
 * 令牌与权限清单都由后端签发，前端只负责存进会话；
 * 真正的权限判断始终在后端（403），前端过滤只是为了不给出无效入口。
 */

/** 登录：后端校验账号密码并签发令牌。 */
export async function loginAdmin(payload: AdminLoginRequest): Promise<AdminLoginResponse> {
  const result = await http.post<AdminLoginResponse>('/admin/auth/login', {
    username: payload.username.trim(),
    password: payload.password,
  })
  setAdminSession(result.token, result.profile.username, result.profile.permissions)
  return result
}

/** 退出：先请后端撤销令牌；后端不可用时也要能清掉本地会话。 */
export async function logoutAdmin(): Promise<void> {
  try {
    await http.post<null>('/admin/auth/logout')
  } catch {
    // 忽略失败：退出是本地动作，不能因为后端不可用而把用户卡在后台里。
  }
  clearAdminToken()
}

/** 当前登录身份与生效权限。 */
export async function fetchAdminProfile(): Promise<AdminProfile> {
  const profile = await http.get<AdminProfile>('/admin/auth/me')
  setAdminPermissions(profile.permissions)
  return profile
}

/** 管理端账号接口（权限键 users，真正的拦截在后端）。 */

/** 账号分页：keyword 匹配登录名 / 展示名。 */
export async function listAdminUsers(query: AdminUserQuery): Promise<PageResult<AdminUser>> {
  return http.get<PageResult<AdminUser>>('/admin/users', { params: query })
}

/** 新建账号：口令只在创建时提交。 */
export async function createAdminUser(payload: AdminUserCreatePayload): Promise<AdminUser> {
  return http.post<AdminUser>('/admin/users', payload)
}

/** 修改账号：展示名 / 权限 / 启停 / 重置口令。 */
export async function updateAdminUser(
  adminId: string,
  payload: AdminUserUpdatePayload,
): Promise<AdminUser> {
  return http.patch<AdminUser>(`/admin/users/${encodeURIComponent(adminId)}`, payload)
}

/** 删除账号；内置 admin 与当前登录账号由后端拒绝。 */
export async function deleteAdminUser(adminId: string): Promise<null> {
  return http.delete<null>(`/admin/users/${encodeURIComponent(adminId)}`)
}
