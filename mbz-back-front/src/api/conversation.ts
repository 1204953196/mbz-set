import { http } from '@/api/http'
import type {
  AssistantType,
  Conversation,
  ConversationCreatePayload,
  ConversationMessage,
  ConversationMessageCreatePayload,
  ConversationQuery,
  PageResult,
} from '@/types/admin'

/**
 * 后台会话管理接口封装（营销 + 助教，D-17 分表）。
 *
 * 路径相对 axios baseURL（/api/v1），页面里不出现 URL 字符串常量；
 * 统一响应 {code,message,data,traceId} 已由 http 拦截器解包，这里直接拿 data。
 * assistantType 决定读写 sales_messages 还是 teaching_messages，必传。
 */
const CONVERSATION_BASE = '/admin/conversations'

/** 会话列表（服务端分页 + 筛选）。 */
export function fetchConversations(query: ConversationQuery): Promise<PageResult<Conversation>> {
  return http.get<PageResult<Conversation>>(CONVERSATION_BASE, {
    params: {
      assistantType: query.assistantType,
      userId: query.userId || undefined,
      startTime: query.startTime || undefined,
      endTime: query.endTime || undefined,
      keyword: query.keyword || undefined,
      page: query.page,
      pageSize: query.pageSize,
    },
  })
}

/** 会话详情消息（按时间正序分页）。 */
export function fetchConversationMessages(
  assistantType: AssistantType,
  conversationId: string,
  page = 1,
  pageSize = 50,
): Promise<PageResult<ConversationMessage>> {
  return http.get<PageResult<ConversationMessage>>(
    `${CONVERSATION_BASE}/${encodeURIComponent(conversationId)}/messages`,
    { params: { assistantType, page, pageSize } },
  )
}

/** 新增会话（conversationId 缺省由后端生成）。 */
export function createConversation(payload: ConversationCreatePayload): Promise<ConversationMessage> {
  return http.post<ConversationMessage>(CONVERSATION_BASE, payload)
}

/** 向已有会话追加消息。 */
export function appendConversationMessage(
  assistantType: AssistantType,
  conversationId: string,
  payload: ConversationMessageCreatePayload,
): Promise<ConversationMessage> {
  return http.post<ConversationMessage>(
    `${CONVERSATION_BASE}/${encodeURIComponent(conversationId)}/messages`,
    payload,
    { params: { assistantType } },
  )
}

/** 删除单条消息。 */
export function deleteConversationMessage(
  assistantType: AssistantType,
  messageId: string,
): Promise<null> {
  return http.delete<null>(
    `${CONVERSATION_BASE}/messages/${encodeURIComponent(messageId)}`,
    { params: { assistantType } },
  )
}

/** 删除整个会话。 */
export function deleteConversation(
  assistantType: AssistantType,
  conversationId: string,
): Promise<{ deleted: number }> {
  return http.delete<{ deleted: number }>(
    `${CONVERSATION_BASE}/${encodeURIComponent(conversationId)}`,
    { params: { assistantType } },
  )
}
