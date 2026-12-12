/**
 * 门户营销助手的对话请求（组长维护，临时落位）
 * ------------------------------------------------------------------
 * 门户官网右下角的咨询窗口需要直接调用 POST /api/v1/sales/chat，
 * 而该接口的正式封装 src/api/sales.ts 属组员2 的目录（AGENTS.md §1.2），
 * 组长不越目录创建，因此先在这里落一份门户自用的最小封装：
 *
 * - 请求一律走 src/api/http.ts 的统一实例（不裸 axios、不在组件里拼 URL）；
 * - 组员2 交付 src/api/sales.ts 后，本文件整体删除，
 *   ServiceWidget 改为从 "@/api/sales" 引入同名的 sendSalesMessage。
 */

import { post } from "@/api/http";
import type { SalesChatRequest, SalesChatResponse } from "@/types";

/** 售前咨询接口路径（相对 baseURL /api/v1） */
export const SALES_CHAT_PATH = "/sales/chat";

/** 生成 length 位十六进制随机串（ID 形状与 02 文档一致：{前缀}_{12 位 hex}） */
function randomHex(length: number): string {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, length);
}

/** 会话 ID：同一次咨询内多轮共用，换新对话时重新生成 */
export function newConversationId(): string {
  return `conv_${randomHex(12)}`;
}

/** 消息 ID：前端自增标识，不落库 */
export function newMessageId(): string {
  return `msg_${randomHex(12)}`;
}

/** 发送一轮售前咨询，返回后端 reply（错误由 http 拦截器统一提示） */
export function sendSalesMessage(payload: SalesChatRequest): Promise<SalesChatResponse> {
  return post<SalesChatResponse>(SALES_CHAT_PATH, payload);
}
