/**
 * 后台默认管理员账号（本地开发用）。
 *
 * 与后端 scripts/seed_admin.py 的 DEFAULT_ADMIN_USERNAME / DEFAULT_ADMIN_PASSWORD 一致：
 * 没设 ADMIN_PASSWORD 环境变量时，种子脚本就用这组默认账号，登录页也按它提示。
 * 生产部署请改用 ADMIN_PASSWORD 环境变量，不要沿用默认口令。
 */
export const DEFAULT_ADMIN_USERNAME = 'admin'
export const DEFAULT_ADMIN_PASSWORD = '123123'
