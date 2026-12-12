import { http } from '@/api/http'
import { clearAdminToken, setAdminPermissions, setAdminSession } from '@/utils/adminToken'
import type { AdminLoginRequest, AdminLoginResponse, AdminProfile } from '@/types/admin'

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
