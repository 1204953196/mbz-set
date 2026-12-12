/**
 * 管理端会话：登录后把令牌、账号名与生效权限存在 sessionStorage。
 *
 * 令牌只用于「本次标签页是否已登录」的门槛与请求头，真正的校验由后端接口负责。
 * 权限清单用于菜单可见性；为空表示不做前端过滤（真正的拦截在后端）。
 */
const TOKEN_KEY = 'mbz.admin.token'
const USERNAME_KEY = 'mbz.admin.username'
const PERMISSIONS_KEY = 'mbz.admin.permissions'

export function getAdminToken(): string {
  return sessionStorage.getItem(TOKEN_KEY) || ''
}

export function getAdminUsername(): string {
  return sessionStorage.getItem(USERNAME_KEY) || ''
}

/** 后端返回的生效权限键；读不出来时按「不过滤」处理。 */
export function getAdminPermissions(): string[] {
  const raw = sessionStorage.getItem(PERMISSIONS_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

export function setAdminSession(token: string, username: string, permissions: string[] = []): void {
  sessionStorage.setItem(TOKEN_KEY, token.trim())
  sessionStorage.setItem(USERNAME_KEY, username)
  setAdminPermissions(permissions)
}

export function setAdminPermissions(permissions: string[]): void {
  sessionStorage.setItem(PERMISSIONS_KEY, JSON.stringify(permissions))
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(USERNAME_KEY)
  sessionStorage.removeItem(PERMISSIONS_KEY)
}

export function hasAdminToken(): boolean {
  return getAdminToken().length > 0
}
