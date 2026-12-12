/**
 * teaching 域接口封装（owner：组员3）。
 *
 * 对应后端契约（api/contracts/teaching.py，组长已冻结）：
 *   POST /api/v1/teaching/ask
 * 请求：{ conversationId, studentId, message }
 * 响应 data：{ answer, sources: SourceRef[], answered }
 *
 * 口径：
 * - 请求一律走 src/api/http.ts 的统一实例（禁止裸 axios）；
 * - baseURL 已是 /api/v1，这里只写相对路径 /teaching/ask；
 * - 错误提示由 http 拦截器统一弹出，本文件不重复处理。
 */

import { post } from "@/api/http";
import type { TeachingAskRequest, TeachingAskResponse } from "@/types";

/** 答疑接口路径（相对 baseURL /api/v1） */
export const TEACHING_ASK_PATH = "/teaching/ask";

/** 发送一轮课件答疑，返回 answer / sources / answered */
export function sendTeachingAsk(
  payload: TeachingAskRequest
): Promise<TeachingAskResponse> {
  return post<TeachingAskResponse>(TEACHING_ASK_PATH, payload);
}
