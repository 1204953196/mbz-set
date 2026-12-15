/**
 * 统一 axios 实例（01 文档 §3.2 / 任务卡 §3，组长维护）。
 *
 * 铁律：
 * - baseURL 固定 /api/v1（可用 VITE_API_BASE 覆盖）
 * - 统一解包 {code, message, data, traceId}，成功时只把 data 交给调用方
 * - code !== 0 时统一弹错（页面不重复弹）
 * - 请求头注入 X-Trace-Id，便于与后端链路对齐
 * - 页面与 store 一律用本实例，**禁止裸 axios**
 */

import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { ElMessage } from "element-plus";

import type { ApiResponse } from "@/types";

export const API_BASE_URL = import.meta.env.VITE_API_BASE ?? "/api/v1";

/** 后端错误码（01 文档 §5.3，13 个）。 */
export const ErrorCode = {
  SUCCESS: 0,
  BAD_REQUEST: 40000,
  UNAUTHORIZED: 40100,
  FORBIDDEN: 40300,
  NOT_FOUND: 40400,
  CONFLICT: 40900,
  BUSINESS_RULE_VIOLATION: 42200,
  DAILY_QUOTA_EXCEEDED: 42201,
  CONTENT_MISSING: 42202,
  INTERNAL_ERROR: 50000,
  LLM_UNAVAILABLE: 50001,
  LLM_INVALID_OUTPUT: 50002,
  GRADING_DEGRADED: 50003
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

/** 业务异常：携带后端错误码与 traceId，供页面按需细分处理。 */
type SilentRequestConfig = AxiosRequestConfig & { silent?: boolean };

export class ApiError extends Error {
  readonly code: number;
  readonly traceId: string;
  readonly data: unknown;

  constructor(code: number, message: string, traceId: string, data: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.traceId = traceId;
    this.data = data;
  }
}

function newTraceId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 外部 ID 精度守卫（AGENTS.md §4 / 02 文档 §2 D-14）。
 *
 * 外部透传 ID（courseId / chapterId / videoId / studentId 等）一律是字符串：
 * 上游雪花 ID 形如 2038618714734256130，超出 Number.MAX_SAFE_INTEGER，
 * 一旦被当成 number 就会静默丢精度，表现为“查不到这条数据”。
 * 这里在请求发出前直接拦住 number 形态的 ID。
 */
const EXTERNAL_ID_KEY = /Id$/;

export function assertStringIds(payload: unknown, path = "payload"): void {
  if (Array.isArray(payload)) {
    payload.forEach((item, index) => assertStringIds(item, path + "[" + index + "]"));
    return;
  }
  if (payload === null || typeof payload !== "object") {
    return;
  }
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    const current = path + "." + key;
    if (EXTERNAL_ID_KEY.test(key) && typeof value === "number") {
      throw new TypeError("外部 ID 必须是字符串，否则会丢精度：" + current);
    }
    assertStringIds(value, current);
  }
}

export const http: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60_000,
  headers: { "Content-Type": "application/json" }
});

http.interceptors.request.use((config) => {
  config.headers.set("X-Trace-Id", newTraceId());
  return config;
});

http.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResponse<unknown> | undefined;
    const silent = (response.config as SilentRequestConfig).silent === true;
    if (!body || typeof body.code !== "number") {
      if (!silent) ElMessage.error("服务返回格式异常，请稍后重试");
      throw new ApiError(ErrorCode.INTERNAL_ERROR, "服务返回格式异常", "");
    }
    if (body.code === ErrorCode.SUCCESS) {
      return response;
    }
    // 业务错误：message 已是可直接展示给用户的中文提示（01 文档 §5.1）
    if (!silent) ElMessage.error(body.message || "请求失败，请稍后重试");
    throw new ApiError(body.code, body.message, body.traceId, body.data);
  },
  (error) => {
    if (error instanceof ApiError) {
      return Promise.reject(error);
    }
    const status = error?.response?.status as number | undefined;
    if ((error?.config as SilentRequestConfig | undefined)?.silent !== true) {
      if (status === 429) {
        ElMessage.error("今日出题次数已达上限，请明天再来");
      } else if (status === 503) {
        ElMessage.error("大模型服务暂时不可用，请稍后重试");
      } else if (status !== undefined) {
        ElMessage.error("服务异常，请稍后重试");
      } else {
        ElMessage.error("网络连接失败，请检查后端服务是否已启动");
      }
    }
    return Promise.reject(error);
  }
);

/**
 * 统一请求入口：成功返回 data（无数据为 null），失败抛 ApiError。
 * 页面据此判断 loading / empty / error 三态。
 */
export async function request<T>(config: SilentRequestConfig): Promise<T> {
  assertStringIds(config.params, "params");
  assertStringIds(config.data, "data");
  // 这些页面自行展示重试入口。旧对话请求失败时也不会在新对话里弹窗。
  config.silent ??= ["/practice/", "/sales/chat", "/teaching/"].some(path => config.url?.startsWith(path));
  const response = await http.request<ApiResponse<T>>(config);
  return (response.data?.data ?? null) as T;
}

export const get = <T>(url: string, params?: Record<string, unknown>): Promise<T> =>
  request<T>({ method: "GET", url, params });

export const post = <T>(url: string, data?: unknown): Promise<T> =>
  request<T>({ method: "POST", url, data });

export default http;
