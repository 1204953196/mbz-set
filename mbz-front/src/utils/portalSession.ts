/**
 * 门户登录态持久化（组长维护）
 * ------------------------------------------------------------------
 * 背景：门户首页未登录只展示首屏；应用内四页（对话 / 练习 / 考试 / 学情）
 * 挂了登录守卫，必须在刷新页面后仍能识别登录态，否则已登录用户会被反复弹回登录页。
 *
 * 口径：
 * - 登录凭证来自码帮主学院线上账号体系（见 api/mbzEdu.ts）：
 *   账号名（昵称或手机号）与 token 分开存，**绝不存密码**；
 * - 用 sessionStorage：关闭标签页即失效，不做长期记忆；
 * - 访问 sessionStorage 失败时（如浏览器隐私模式）静默降级为未登录，不影响页面渲染。
 */

/** sessionStorage 键名：账号名 */
const SESSION_ACCOUNT_KEY = "mbz.portal.account";

/** sessionStorage 键名：登录 token */
const SESSION_TOKEN_KEY = "mbz.portal.token";

/** sessionStorage 键名：当前登录学员 ID（业务接口的 studentId） */
const SESSION_STUDENT_ID_KEY = "mbz.portal.studentId";

function readItem(key: string): string {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    return window.sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeItem(key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // 写入失败不阻断登录流程，仅表现为刷新后需要重新登录
  }
}

function removeItem(key: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // 同上，忽略清理失败
  }
}

/** 读取登录账号名；未登录或读取失败返回空串 */
export function readSessionAccount(): string {
  return readItem(SESSION_ACCOUNT_KEY);
}

/** 写入登录账号名 */
export function writeSessionAccount(account: string): void {
  writeItem(SESSION_ACCOUNT_KEY, account);
}

/** 读取登录 token；未登录或读取失败返回空串 */
export function readSessionToken(): string {
  return readItem(SESSION_TOKEN_KEY);
}

/** 写入登录 token */
export function writeSessionToken(token: string): void {
  writeItem(SESSION_TOKEN_KEY, token);
}

/** 读取当前登录学员 ID；未登录或读取失败返回空串 */
export function readSessionStudentId(): string {
  return readItem(SESSION_STUDENT_ID_KEY);
}

/** 写入当前登录学员 ID（字符串，保留雪花 ID 精度） */
export function writeSessionStudentId(studentId: string): void {
  if (studentId.length === 0) {
    removeItem(SESSION_STUDENT_ID_KEY);
    return;
  }
  writeItem(SESSION_STUDENT_ID_KEY, studentId);
}

/** 清除登录态（账号名 + token + 学员 ID） */
export function clearSessionAccount(): void {
  removeItem(SESSION_ACCOUNT_KEY);
  removeItem(SESSION_TOKEN_KEY);
  removeItem(SESSION_STUDENT_ID_KEY);
}

/**
 * 账号名兜底：昵称为空串 / 空白 / 缺失时回退到手机号。
 *
 * 背景：登录页原本写的是 `profile?.nickname ?? account`，
 * 而 `??` 只在 null / undefined 时兜底，**空串不会兜底**——
 * 码帮主学院对未设置昵称的账号会返回 nickname: ""，
 * 于是账号名被写成空串，isSessionAuthenticated() 判为未登录，
 * 表现就是「提示登录成功，随即又被守卫弹回登录页」。
 *
 * 纯函数，便于单测。
 */
export function resolveAccountName(nickname: string | null | undefined, fallback: string): string {
  const trimmed = typeof nickname === "string" ? nickname.trim() : "";
  if (trimmed.length > 0) {
    return trimmed;
  }
  return typeof fallback === "string" ? fallback.trim() : "";
}

/**
 * 是否已登录（登录态判定唯一入口，路由守卫与 portal store 共用）。
 *
 * 判定依据是**凭证**：token 或账号名任一存在即视为已登录，
 * 避免账号名缺失（如昵称为空）时把已登录用户弹回登录页。
 */
export function isSessionAuthenticated(): boolean {
  return readSessionAccount().length > 0 || readSessionToken().length > 0;
}
