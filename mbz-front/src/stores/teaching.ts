/**
 * teaching 域 store（owner：组员3）。
 *
 * 职责：
 * - ask：调用 POST /teaching/ask 完成一轮答疑；
 * - loadConversations / loadMessages：读取历史会话（只读接口），供页面展示与续聊。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import {
  listTeachingConversations,
  listTeachingMessages,
  sendTeachingAsk,
  type TeachingConversationSummary,
  type TeachingHistoryMessage
} from "@/api/teaching";
import { useSessionStore } from "@/stores/useSession";
import type { SourceRef, TeachingAskResponse } from "@/types";

export const useTeachingStore = defineStore("teaching", () => {
  const loading = ref<boolean>(false);
  const error = ref<string>("");
  const sources = ref<SourceRef[]>([]);
  const answered = ref<boolean>(true);

  /** 历史会话列表（最近有消息的排前面） */
  const conversations = ref<TeachingConversationSummary[]>([]);
  const conversationsLoading = ref<boolean>(false);
  const conversationsError = ref<string>("");

  function reset(): void {
    loading.value = false;
    error.value = "";
    sources.value = [];
    answered.value = true;
  }

  /**
   * 接入 POST /api/v1/teaching/ask：
   * - conversationId 用当前会话（前端生成，conv_ 前缀，多轮共用）；
   * - studentId 取当前登录学生；两者均来自跨域会话 store。
   */
  async function ask(message: string): Promise<TeachingAskResponse | null> {
    const session = useSessionStore();
    loading.value = true;
    error.value = "";
    try {
      const response = await sendTeachingAsk({
        conversationId: session.conversationId,
        studentId: session.studentId,
        message
      });
      sources.value = response.sources ?? [];
      answered.value = response.answered;
      return response;
    } catch (err) {
      // 错误提示已由 http 拦截器统一弹出，这里只记录状态便于页面三态
      error.value = err instanceof Error ? err.message : "请求失败";
      return null;
    } finally {
      loading.value = false;
    }
  }

  /** 拉取历史会话列表；失败时置空并记录错误，由页面展示重试入口 */
  async function loadConversations(studentId: string): Promise<void> {
    conversationsLoading.value = true;
    conversationsError.value = "";
    try {
      const page = await listTeachingConversations({ studentId, page: 1, pageSize: 50 });
      conversations.value = page.items;
    } catch (err) {
      conversationsError.value = err instanceof Error ? err.message : "历史会话加载失败";
      conversations.value = [];
    } finally {
      conversationsLoading.value = false;
    }
  }

  /** 拉取某次会话的消息；失败返回 null（错误由调用方决定是否提示） */
  async function loadMessages(
    conversationId: string,
    studentId: string
  ): Promise<TeachingHistoryMessage[] | null> {
    try {
      const page = await listTeachingMessages(conversationId, {
        studentId,
        page: 1,
        pageSize: 100
      });
      return page.items;
    } catch (err) {
      conversationsError.value = err instanceof Error ? err.message : "历史消息加载失败";
      return null;
    }
  }

  return {
    loading,
    error,
    sources,
    answered,
    conversations,
    conversationsLoading,
    conversationsError,
    ask,
    loadConversations,
    loadMessages,
    reset
  };
});

export default useTeachingStore;
