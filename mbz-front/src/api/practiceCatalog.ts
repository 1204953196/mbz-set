import { ApiError, ErrorCode } from "@/api/http";
import { MBZ_EDU_TOKEN_EXPIRED_CODE } from "@/api/mbzEdu";
import { parseCourseJson } from "@/utils/courseJson";
export { parseCourseJson } from "@/utils/courseJson";

/** 课程平台和练习后端使用不同的响应包裹，课程平台请求通过同源代理。 */
const base = "/practice-upstream";

export interface PurchasedCourse { id: string; title: string }
export interface CourseMaterial {
  videoId: string;
  chapterId: string;
  title: string;
  courseDocument: string;
  summary: string;
  sortOrder: number;
}

function id(value: unknown): string {
  if (typeof value === "string" && value.length) return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  throw new Error("课程平台返回了无效的标识");
}
function text(value: unknown): string { return typeof value === "string" ? value : ""; }
type Row = Record<string, unknown>;
interface Page { items?: Row[]; records?: Row[]; list?: Row[]; hasNext?: boolean; pages?: number }

async function upstream<T>(path: string, token: string, method = "GET", withBody = false): Promise<T> {
  if (!token.trim()) throw new ApiError(ErrorCode.UNAUTHORIZED, "请先登录课程平台", "");
  let response: Response;
  try {
    response = await fetch(base + path, {
      method, headers: { token, ...(withBody ? { "Content-Type": "application/json" } : {}) },
      body: withBody ? "{}" : undefined, redirect: "error", signal: AbortSignal.timeout(12_000)
    });
  } catch {
    throw new Error("暂时无法连接课程平台，请检查网络后重试");
  }
  if (response.status === 401 || response.status === 403) {
    throw new ApiError(ErrorCode.UNAUTHORIZED, "登录会话已失效", "");
  }
  if (!response.ok) throw new Error(`课程平台请求失败（HTTP ${response.status}），请稍后重试`);
  let payload: { code?: number; data?: T };
  try {
    payload = parseCourseJson(await response.text()) as typeof payload;
  } catch {
    throw new Error("课程平台返回格式异常，请稍后重试");
  }
  if (payload?.code === ErrorCode.UNAUTHORIZED || payload?.code === MBZ_EDU_TOKEN_EXPIRED_CODE) {
    throw new ApiError(ErrorCode.UNAUTHORIZED, "登录会话已失效", "");
  }
  if (payload?.code !== 20000 || !payload.data) {
    throw new Error("课程平台查询失败，请稍后重试");
  }
  return payload.data;
}

async function pages(path: (page: number) => string, token: string, withBody = false): Promise<Row[]> {
  const items: Row[] = [];
  for (let page = 1; page <= 100; page++) {
    const data = await upstream<Page | Row[]>(path(page), token, "POST", withBody);
    const rows = Array.isArray(data) ? data : data.items ?? data.records ?? data.list;
    if (!Array.isArray(rows)) throw new Error("课程平台分页格式异常");
    const more = !Array.isArray(data) && (data.hasNext ?? page < (data.pages ?? 1));
    if (more && rows.length === 0) throw new Error("课程平台返回空的中间页");
    items.push(...rows);
    if (!more) return items;
  }
  throw new Error("课程平台分页超出预期");
}

export const practiceCatalog = {
  async session(token: string): Promise<string> {
    const data = await upstream<{ userInfo: Row | null }>("/educenter/member/getMemberInfo", token);
    if (data.userInfo === null) throw new ApiError(ErrorCode.UNAUTHORIZED, "登录会话已失效", "");
    return id(data.userInfo?.id);
  },
  async courses(token: string): Promise<PurchasedCourse[]> {
    const rows = await pages(page => "/eduservice/coursefront/getUsersCourseList/" + page + "/8", token, true);
    return rows.map(row => {
      const nested = row.course ?? row.courseInfo ?? row.courseVo ?? row.courseModel;
      const course = nested && typeof nested === "object" ? nested as Row : row;
      const courseId = id(row.courseId ?? course.id ?? row.id);
      return { id: courseId, title: text(course.title ?? row.courseTitle) || courseId };
    });
  },
  async materials(courseId: string, token: string): Promise<CourseMaterial[]> {
    const rows = await pages(page =>
      "/eduvod/video/getFrontVideoList/" + encodeURIComponent(courseId) + "/" + page + "/15", token);
    return rows.map(row => ({
      videoId: id(row.id), chapterId: id(row.chapterId), title: text(row.title),
      courseDocument: text(row.courseDocument), summary: text(row.summary),
      sortOrder: Number(row.sort ?? 0),
    })).sort((a, b) => a.sortOrder - b.sortOrder || (a.videoId < b.videoId ? -1 : Number(a.videoId !== b.videoId)));
  }
};
