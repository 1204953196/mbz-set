/**
 * 码帮主学院（www.mbz-edu.cn）账号接口封装 —— 门户登录专用（组长维护）
 * ------------------------------------------------------------------
 * 门户登录页不再使用前端静态账号，改为调用**码帮主学院线上账号体系**：
 *
 *   POST {base}/educenter/member/login        body { mobile, password }
 *        -> { success, code, message, data: { token } }   code=20000 成功
 *   GET  {base}/educenter/member/getMemberInfo  header token
 *        -> { success, code, message, data: { userInfo } }
 *
 * 与本项目后端（/api/v1）的差异，也是本文件单独建实例的原因：
 * - 响应信封不是 {code,message,data,traceId}，而是 {success,code,message,data}，
 *   成功码是 20000（不是 0），因此**不能**走 src/api/http.ts 的统一解包；
 * - 鉴权凭证是请求头 token（对方前端存在 cookie gj_token），
 *   登录成功后由本项目自己保存（见 utils/portalSession.ts），后续请求带在 header 上；
 * - 对方接口已放开 CORS（Access-Control-Allow-Origin: *），浏览器可直连，
 *   生产部署若改为同域反代，可用 VITE_MBZ_EDU_BASE 覆盖 baseURL。
 *
 * 约束：页面与 store 不得裸调 axios，一律经本文件；本文件不打印任何原始响应体。
 */

import axios from "axios";

import { parseCourseJson } from "@/api/practiceCatalog";

/** 码帮主学院站点根地址（可用 VITE_MBZ_EDU_BASE 覆盖，默认线上 https://www.mbz-edu.cn） */
export const MBZ_EDU_BASE_URL = import.meta.env.VITE_MBZ_EDU_BASE ?? "https://www.mbz-edu.cn";

/** 对方接口成功码（其前端响应拦截器同样按 20000 判定成功） */
export const MBZ_EDU_SUCCESS_CODE = 20000;

/** 对方接口统一信封 */
export interface MbzEduEnvelope<T> {
  success: boolean;
  code: number;
  message: string;
  data: T;
}

/** 登录成功返回体 */
export interface MbzEduLoginData {
  token?: string;
}

/** 会员资料（只取展示需要的字段，其余字段不落本地） */
export interface MbzEduMemberInfo {
  id?: string;
  nickname?: string;
  mobile?: string;
  avatar?: string;
  isVip?: number;
}

export interface MbzEduMemberData {
  userInfo?: MbzEduMemberInfo | null;
}

/** 登录失败：message 是对方返回的可直接展示给用户的中文提示 */
export class MbzEduAuthError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "MbzEduAuthError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readCode(body: Record<string, unknown>): number {
  return typeof body.code === "number" ? body.code : -1;
}

function readMessage(body: Record<string, unknown>, fallback: string): string {
  return typeof body.message === "string" && body.message.length > 0 ? body.message : fallback;
}

/**
 * 从登录响应体里取出 token（纯函数，便于单测）。
 * 非成功码、缺 token 一律抛 MbzEduAuthError，调用方只需展示 message。
 */
export function readLoginToken(body: unknown): string {
  if (!isRecord(body)) {
    throw new MbzEduAuthError(-1, "登录服务返回格式异常，请稍后重试");
  }
  const code = readCode(body);
  if (code !== MBZ_EDU_SUCCESS_CODE) {
    throw new MbzEduAuthError(code, readMessage(body, "登录失败，请稍后重试"));
  }
  const data = isRecord(body.data) ? body.data : null;
  const token = data !== null && typeof data.token === "string" ? data.token : "";
  if (token.length === 0) {
    throw new MbzEduAuthError(code, "登录成功但未返回凭证，请稍后重试");
  }
  return token;
}

/**
 * 会员 ID 统一转字符串：上游的 id 是超出安全整数范围的雪花数字，
 * 精度必须在 JSON 解析阶段就保住（见 parseCourseJson），这里只做字符串化。
 */
function readMemberId(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value.length > 0 ? value : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

/**
 * 从会员资料响应体里取出 userInfo（纯函数）。
 * 未登录、资料为空或结构不符时返回 null，调用方回退到用手机号展示。
 */
export function readMemberInfo(body: unknown): MbzEduMemberInfo | null {
  if (!isRecord(body) || readCode(body) !== MBZ_EDU_SUCCESS_CODE) {
    return null;
  }
  const data = isRecord(body.data) ? body.data : null;
  const userInfo = data !== null && isRecord(data.userInfo) ? data.userInfo : null;
  if (userInfo === null) {
    return null;
  }
  return {
    id: readMemberId(userInfo.id),
    nickname: typeof userInfo.nickname === "string" ? userInfo.nickname : undefined,
    mobile: typeof userInfo.mobile === "string" ? userInfo.mobile : undefined,
    avatar: typeof userInfo.avatar === "string" ? userInfo.avatar : undefined,
    isVip: typeof userInfo.isVip === "number" ? userInfo.isVip : undefined
  };
}

/**
 * 解析会员资料原始响应文本（纯函数）。
 * 用 parseCourseJson 保留超出 JS 安全范围的雪花 ID；解析失败返回 null。
 */
export function readMemberInfoText(raw: string): MbzEduMemberInfo | null {
  try {
    return readMemberInfo(parseCourseJson(raw));
  } catch {
    return null;
  }
}

const client = axios.create({
  baseURL: MBZ_EDU_BASE_URL,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" }
});

/**
 * 手机号 + 密码登录，成功返回 token。
 * 网络异常由 axios 抛出，页面按「登录失败」兜底提示。
 */
export async function loginWithMobile(mobile: string, password: string): Promise<string> {
  const response = await client.post<unknown>("/educenter/member/login", { mobile, password });
  return readLoginToken(response.data);
}

/**
 * 拉取会员资料（尽力而为）：拿不到时返回 null，不阻断登录，
 * 页面用手机号作为账号名展示。
 *
 * 响应按文本读取再走 parseCourseJson：axios 默认 JSON.parse 会把
 * userInfo.id 这类雪花数字转成不精确的 number，导致学员 ID 写进会话后
 * 与真实学号不一致（答疑/学情按 studentId 归属数据）。
 */
export async function fetchMemberInfo(token: string): Promise<MbzEduMemberInfo | null> {
  try {
    const response = await client.get<unknown>("/educenter/member/getMemberInfo", {
      headers: { token },
      responseType: "text"
    });
    const data = response.data;
    return typeof data === "string" ? readMemberInfoText(data) : readMemberInfo(data);
  } catch {
    console.warn("[mbz-edu] 获取会员资料失败，账号名回退为手机号");
    return null;
  }
}

/* ====================================================================
 * 课程接口（登录后「所有课程 / 我的课程」）
 * --------------------------------------------------------------------
 * 端点来自码帮主学院线上前端（其打包产物里的同一组路径）：
 *
 *   POST {base}/eduservice/coursefront/getFrontCourseList/{page}/{size}/undefined
 *        body {}  -> { success, code, message, data: { current, size, total, pages, items } }
 *        第三段是对方前端的筛选占位，固定传字符串 "undefined" 表示不过滤
 *        （传其它值如 "null" 或某个 subjectId 会返回空列表）。
 *   POST {base}/eduservice/coursefront/getUsersCourseList/{page}/{size}
 *        header token -> 同上分页结构；无 token / 过期返回 code=20081
 *
 * 对方站点已放开 CORS（Access-Control-Allow-Origin: *，允许 content-type / token 头），
 * 浏览器可直连，无需经本项目后端代理。
 *
 * 约束：
 * - 课程 id 是雪花 ID 字符串（形如 1947866074820304898），**全程按 string 处理**，不做数值运算；
 * - duration 是浮点秒，**不取整**，分钟由 duration / 60 换算；
 * - description 是对方富文本 HTML，页面**只按纯文本展示**（stripHtmlToText），不注入 DOM；
 * - 解析一律走纯函数（readCoursePage / readCourseItem），便于单测。
 * ==================================================================== */

/** 对方接口「登录凭证过期」错误码 */
export const MBZ_EDU_TOKEN_EXPIRED_CODE = 20081;

/** 「所有课程」不限筛选时第三段路径的固定取值 */
export const FRONT_COURSE_ALL_SCOPE = "undefined";

/** 课程列表默认分页大小（与对方站点一致） */
export const COURSE_PAGE_SIZE = 12;

/** 课程条目：只保留展示需要的字段，原始响应体不落本地 */
export interface MbzEduCourseItem {
  /** 课程 ID，外部透传字符串（D-14，禁止当 number 用） */
  id: string;
  title: string;
  /** 封面图地址（对方 OSS 绝对地址） */
  cover: string;
  /** 售价，单位元；0 表示免费 */
  price: number;
  /** 课时数 */
  lessonNum: number;
  /** 总时长，浮点秒（D-15，不取整） */
  duration: number;
  buyCount: number;
  viewCount: number;
  /** 课程简介原始 HTML（展示前必须转纯文本） */
  description: string;
  teacherId: string;
  subjectId: string;
  subjectParentId: string;
  gmtCreate: string;
}

/** 课程分页结果 */
export interface MbzEduCoursePage {
  current: number;
  size: number;
  total: number;
  pages: number;
  items: MbzEduCourseItem[];
}

/** 课程接口异常：message 是对方返回的可直接展示给用户的中文提示 */
export class MbzEduApiError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "MbzEduApiError";
    this.code = code;
  }
}

/** 登录凭证是否已过期（页面据此提示重新登录） */
export function isTokenExpired(error: unknown): boolean {
  return error instanceof MbzEduApiError && error.code === MBZ_EDU_TOKEN_EXPIRED_CODE;
}

function readNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** 外部 ID 一律以字符串形态保留，避免被当成 number 丢精度 */
function readExternalId(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return "";
}

/**
 * 归一化单门课程（纯函数）。
 * 缺 id 或缺标题的条目视为脏数据，返回 null 由调用方丢弃。
 */
export function readCourseItem(raw: unknown): MbzEduCourseItem | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = readExternalId(raw.id);
  const title = readString(raw.title);
  if (id.length === 0 || title.length === 0) {
    return null;
  }
  return {
    id,
    title,
    cover: readString(raw.cover),
    price: readNumber(raw.price),
    lessonNum: readNumber(raw.lessonNum),
    duration: readNumber(raw.duration),
    buyCount: readNumber(raw.buyCount),
    viewCount: readNumber(raw.viewCount),
    description: readString(raw.description),
    teacherId: readExternalId(raw.teacherId),
    subjectId: readExternalId(raw.subjectId),
    subjectParentId: readExternalId(raw.subjectParentId),
    gmtCreate: readString(raw.gmtCreate)
  };
}

/**
 * 解析课程分页响应（纯函数）。
 * 非成功码一律抛 MbzEduApiError，调用方直接展示 message；
 * 列表字段兼容 items / records / list 三种命名（我的课程接口未经真机验证）。
 */
export function readCoursePage(body: unknown): MbzEduCoursePage {
  if (!isRecord(body)) {
    throw new MbzEduApiError(-1, "课程服务返回格式异常，请稍后重试");
  }
  const code = readCode(body);
  if (code !== MBZ_EDU_SUCCESS_CODE) {
    throw new MbzEduApiError(code, readMessage(body, "课程加载失败，请稍后重试"));
  }
  const data = isRecord(body.data) ? body.data : null;
  if (data === null) {
    throw new MbzEduApiError(code, "课程服务返回格式异常，请稍后重试");
  }
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.records)
      ? data.records
      : Array.isArray(data.list)
        ? data.list
        : [];
  const items = rawItems
    .map((raw) => readCourseItem(raw))
    .filter((item): item is MbzEduCourseItem => item !== null);
  return {
    current: readNumber(data.current, 1),
    size: readNumber(data.size, items.length),
    total: readNumber(data.total, items.length),
    pages: readNumber(data.pages, 1),
    items
  };
}

/**
 * 富文本 HTML → 纯文本（纯函数）。
 * 先整块丢弃 script / style，再去标签、解常见实体、折叠空白；
 * 页面只用它渲染文本节点，**不把对方 HTML 注入 DOM**。
 */
export function stripHtmlToText(html: string): string {
  if (typeof html !== "string" || html.length === 0) {
    return "";
  }
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|td)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** 浮点秒 → 分钟（D-15：换算，不对秒数取整） */
export function toDurationMinutes(durationSeconds: number): number {
  return Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds / 60 : 0;
}

/* ====================================================================
 * 课程封面本地化（替换失效的 OSS 链接）
 * --------------------------------------------------------------------
 * 课程接口返回的 cover 是阿里云 OSS 绝对地址，带 Referer 防盗链：浏览器从本站
 * 直连返回 403，封面加载失败（工作台推荐 / 所有课程 / 我的课程三处共用 CourseCard）。
 * 这里按课程标题主题映射到已本地化的百度图片（public/images/covers/，见 IMAGE_SOURCES.md），
 * 使封面稳定显示且视觉风格统一；未命中任何主题时返回空串，由卡片回退到原 cover。
 * 纯函数，便于单测；课程标题按关键词匹配，覆盖平台上全部课程。
 * ==================================================================== */

/** JavaSE 六个部分 → 三张轮换封面（避免同页连续课程重复） */
const JAVA_SE_PART_COVERS: Readonly<Record<string, string>> = {
  第一部分: "/images/covers/javase-1.jpg",
  第二部分: "/images/covers/javase-2.jpg",
  第三部分: "/images/covers/javase-3.jpg",
  第四部分: "/images/covers/javase-1.jpg",
  第五部分: "/images/covers/javase-2.jpg",
  第六部分: "/images/covers/javase-3.jpg"
};

/** 课程主题关键词 → 本地封面；顺序：先具体后通用 */
const COURSE_COVER_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/Transformer/i, "/images/covers/transformer.jpg"],
  [/算力|架构设计/, "/images/covers/llm-arch.jpg"],
  [/知识图谱/, "/images/covers/knowledge-graph.jpg"],
  [/微调/, "/images/covers/llm-finetune.jpg"],
  [/工程化|算法引擎/, "/images/covers/llm-engineering.jpg"],
  [/LangChain|Agent/i, "/images/covers/langchain.jpg"],
  [/SpringBoot/i, "/images/covers/springboot.jpg"],
  [/SpringSecurity/i, "/images/covers/springsecurity.jpg"],
  [/微服务|分布式|SpringCloud/i, "/images/covers/microservices.jpg"],
  [/Spring|SSM|SpringMVC/i, "/images/covers/spring.jpg"],
  [/Git/i, "/images/covers/git.jpg"],
  [/Elasticsearch/i, "/images/covers/elasticsearch.jpg"],
  [/Linux/i, "/images/covers/linux.jpg"],
  [/MySQL/i, "/images/covers/mysql.jpg"],
  [/Redis/i, "/images/covers/redis.jpg"],
  [/JDBC/i, "/images/covers/jdbc.jpg"],
  [/Vue/i, "/images/covers/vue.jpg"],
  [/RabbitMQ/i, "/images/covers/rabbitmq.jpg"],
  [/Docker/i, "/images/covers/docker.jpg"],
  [/作业/, "/images/covers/homework.jpg"],
  [/HTML|CSS/i, "/images/covers/htmlcss.jpg"],
  [/JSP|Servlet/i, "/images/covers/jspservlet.jpg"],
  [/JavaScript/i, "/images/covers/javascript.jpg"]
];

/**
 * 按课程标题解析本地封面路径（纯函数）。
 * 命中主题返回 /images/covers/ 下的本地地址；未命中返回空串。
 */
export function resolveLocalCourseCover(title: string): string {
  if (typeof title !== "string" || title.length === 0) {
    return "";
  }
  if (/JavaSE/i.test(title)) {
    for (const part of Object.keys(JAVA_SE_PART_COVERS)) {
      if (title.includes(part)) {
        return JAVA_SE_PART_COVERS[part];
      }
    }
    return JAVA_SE_PART_COVERS["第一部分"];
  }
  for (const [pattern, cover] of COURSE_COVER_RULES) {
    if (pattern.test(title)) {
      return cover;
    }
  }
  return "";
}

/** 分页入参守卫：页码从 1 起，页大小上限 100（与项目分页口径一致） */
function normalizePaging(page: number, size: number): { page: number; size: number } {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safeSize = Number.isFinite(size) && size >= 1 ? Math.min(Math.floor(size), 100) : COURSE_PAGE_SIZE;
  return { page: safePage, size: safeSize };
}

/** 所有课程（公开列表，无需登录凭证） */
export async function fetchFrontCourseList(page = 1, size = COURSE_PAGE_SIZE): Promise<MbzEduCoursePage> {
  const paging = normalizePaging(page, size);
  const response = await client.post<unknown>(
    "/eduservice/coursefront/getFrontCourseList/" +
      paging.page +
      "/" +
      paging.size +
      "/" +
      FRONT_COURSE_ALL_SCOPE,
    {}
  );
  return readCoursePage(response.data);
}

/** 我的课程（需登录凭证；凭证缺失或过期抛 code=20081） */
export async function fetchMyCourseList(
  page: number,
  size: number,
  token: string
): Promise<MbzEduCoursePage> {
  if (typeof token !== "string" || token.length === 0) {
    throw new MbzEduApiError(MBZ_EDU_TOKEN_EXPIRED_CODE, "登录凭证已过期，请重新登录");
  }
  const paging = normalizePaging(page, size);
  const response = await client.post<unknown>(
    "/eduservice/coursefront/getUsersCourseList/" + paging.page + "/" + paging.size,
    {},
    { headers: { token } }
  );
  return readCoursePage(response.data);
}
