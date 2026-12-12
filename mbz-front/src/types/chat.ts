/**
 * 对话消息类型（公共组件 ChatWindow 的 props 契约基础）。
 * 营销（组员2）与答疑（组员3）共用同一消息流形状，来源折叠统一用 SourceRef。
 */

import type { ConversationRole } from "./enums";
import type { SourceRef } from "./teaching";

export interface ChatMessage {
  /** 消息唯一标识（前端自增即可，不落库） */
  id: string;
  role: ConversationRole;
  content: string;
  /** 溯源片段，营销域通常为空，答疑域填充 */
  sources?: SourceRef[];
  createdAt?: string;
}
