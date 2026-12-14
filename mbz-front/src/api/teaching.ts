/**
 * teaching 域接口封装（owner：组员3）。
 *
 * 对应后端契约（api/contracts/teaching.py，组长已冻结）：
 *   POST /api/v1/teaching/ask
 * 请求：{ conversationId, studentId, message }
 * 响应 data：{ answer, sources: SourceRef[], answered }
 *
 * 历史会话（只读，供前端展示并可续聊）：
 *   GET /api/v1/teaching/conversations?studentId=&page=&pageSize=
 *   GET /api/v1/teaching/conversations/{conversationId}/messages?studentId=&page=&pageSize=
 *
 * 口径：
 * - 请求一律走 src/api/http.ts 的统一实例（禁止裸 axios）；
 * - baseURL 已是 /api/v1，这里只写相对路径 /teaching/...；
 * - 错误提示由 http 拦截器统一弹出，本文件不重复处理。
 */

import { get, post } from "@/api/http";
import type {
  ConversationRole,
  SourceRef,
  TeachingAskRequest,
  TeachingAskResponse
} from "@/types";

/** 答疑接口路径（相对 baseURL /api/v1） */
export const TEACHING_ASK_PATH = "/teaching/ask";

/** 历史会话接口路径（相对 baseURL /api/v1） */
export const TEACHING_CONVERSATIONS_PATH = "/teaching/conversations";

/**
 * 历史会话摘要。
 * 后端契约未冻结到 src/types（该目录归组长维护），因此在 api 层本地定义。
 */
export interface TeachingConversationSummary {
  conversationId: string;
  studentId: string | null;
  /** 该会话的消息条数（一问一答算 2 条） */
  messageCount: number;
  /** 首条用户提问，用作历史列表标题 */
  firstQuestion: string | null;
  startedAt: string | null;
  lastMessageAt: string | null;
}

export interface TeachingConversationPage {
  items: TeachingConversationSummary[];
  total: number;
  page: number;
  pageSize: number;
}

/** 历史会话中的一条消息（sources 为助手消息的溯源，用户消息为 null） */
export interface TeachingHistoryMessage {
  messageId: string;
  conversationId: string;
  role: ConversationRole;
  message: string;
  sources: SourceRef[] | null;
  createdAt: string | null;
}

export interface TeachingMessagePage {
  items: TeachingHistoryMessage[];
  total: number;
  page: number;
  pageSize: number;
}

/** 发送一轮课件答疑，返回 answer / sources / answered */
export function sendTeachingAsk(
  payload: TeachingAskRequest
): Promise<TeachingAskResponse> {
  return post<TeachingAskResponse>(TEACHING_ASK_PATH, payload);
}

/** 拉取当前学生的历史会话列表（最近有消息的排前面） */
export function listTeachingConversations(params: {
  studentId: string;
  page?: number;
  pageSize?: number;
}): Promise<TeachingConversationPage> {
  return get<TeachingConversationPage>(TEACHING_CONVERSATIONS_PATH, { ...params });
}

/** 拉取某次历史会话的完整消息（按时间正序） */
export function listTeachingMessages(
  conversationId: string,
  params: { studentId: string; page?: number; pageSize?: number }
): Promise<TeachingMessagePage> {
  return get<TeachingMessagePage>(
    `${TEACHING_CONVERSATIONS_PATH}/${conversationId}/messages`,
    { ...params }
  );
}
