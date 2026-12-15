import type { RouteLocationRaw } from "vue-router";
import { defineStore } from "pinia";
import { ref, watch } from "vue";
import {
  listTeachingConversations, listTeachingMessages, sendTeachingAsk,
  type TeachingConversationSummary, type TeachingHistoryMessage
} from "@/api/teaching";
import { useSessionStore } from "./useSession";
import { usePortalStore } from "./portal";
import { newConversationId, newMessageId } from "@/components/portal/salesConsult";
import type { ChatMessage } from "@/types";

function toChatMessage(record: TeachingHistoryMessage): ChatMessage {
  return {
    id: record.messageId,
    role: record.role,
    content: record.message,
    sources: record.sources ?? undefined,
    createdAt: record.createdAt ?? undefined
  };
}

/** 当前对话留在内存中，按需读取已登录学员的历史会话。 */
export const useTeachingStore = defineStore("teaching", () => {
  const portal = usePortalStore();
  const session = useSessionStore();
  const loading = ref(false);
  const error = ref("");
  const messages = ref<ChatMessage[]>([]);
  const draft = ref("");
  const source = ref<{ label: string; to: RouteLocationRaw }>();
  const conversations = ref<TeachingConversationSummary[]>([]);
  const conversationsLoading = ref(false);
  const hasMoreConversations = ref(false);
  const conversationsError = ref("");
  const restoring = ref(false);
  let conversationPage = 0;
  let historyVersion = 0;
  let failed = "";
  let revision = 0;

  // 来源和草稿只留在当前标签页的内存中，题面、代码和用户输入均不拼接进地址。
  function prepare(question: string, label: string, to: RouteLocationRaw) {
    cancelHistory();
    draft.value = question;
    source.value = { label, to };
  }

  // 收起历史抽屉或离开页面时，迟到的消息不能再覆盖当前对话。
  function cancelHistory() {
    historyVersion++;
    conversationsLoading.value = restoring.value = false;
    conversationsError.value = "";
  }

  function reset() {
    revision++;
    cancelHistory();
    conversationPage = 0;
    hasMoreConversations.value = false;
    conversations.value = [];
    session.setConversationId("");
    loading.value = false;
    error.value = failed = draft.value = "";
    messages.value = [];
    source.value = undefined;
  }
  watch([() => portal.account, () => portal.token], reset, { flush: "sync" });

  async function ask(message: string, retry = false) {
    const content = message.trim();
    if (loading.value || restoring.value || !content) return;
    const current = ++revision;
    if (!retry) {
      messages.value.push({ id: newMessageId(), content, role: "user" });
      draft.value = "";
    }
    loading.value = true;
    failed = error.value = "";
    try {
      const studentId = await session.ensureStudent();
      if (current !== revision) return;
      if (!session.conversationId) session.setConversationId(newConversationId());
      const reply = await sendTeachingAsk({ studentId, conversationId: session.conversationId, message: content });
      if (current !== revision || studentId !== session.studentId) return;
      messages.value.push({
        id: newMessageId(), role: "assistant",
        content: reply.answer?.trim() || "没有收到回答，试试补充课程名称和具体问题。",
        sources: reply.sources ?? []
      });
    } catch {
      if (current !== revision) return;
      failed = content;
      error.value = session.studentId ? "暂时无法获取回答" : "无法确认学员身份，请重试或重新登录";
    } finally {
      if (current === revision) loading.value = false;
    }
  }

  function retry() { return ask(failed, true); }

  async function loadConversations(more = false) {
    if (restoring.value || conversationsLoading.value || (more && !hasMoreConversations.value)) return;
    if (!more) {
      conversationPage = 0;
      conversations.value = [];
      hasMoreConversations.value = false;
    }
    const current = ++historyVersion;
    conversationsLoading.value = true;
    conversationsError.value = "";
    try {
      const studentId = await session.ensureStudent();
      if (current !== historyVersion) return;
      const result = await listTeachingConversations({ studentId, page: conversationPage + 1, pageSize: 50 });
      if (current !== historyVersion || studentId !== session.studentId) return;
      // 续聊可能改变后端排序，跨页出现重复会话时按编号去重。
      const knownIds = new Set(conversations.value.map(item => item.conversationId));
      for (const item of result.items) {
        if (knownIds.has(item.conversationId) || (item.studentId && item.studentId !== studentId)) continue;
        knownIds.add(item.conversationId);
        conversations.value.push(item);
      }
      conversationPage = result.page;
      hasMoreConversations.value = !!result.items.length && result.page * result.pageSize < result.total;
    } catch {
      if (current !== historyVersion) return;
      conversationsError.value = more ? "暂时无法加载更早的记录" : "暂时无法加载历史记录";
    } finally {
      if (current === historyVersion) conversationsLoading.value = false;
    }
  }

  /** 全部消息读完再切换会话，失败时保留当前对话与草稿。 */
  async function loadMessages(conversationId: string): Promise<boolean> {
    if (!conversationId || restoring.value || loading.value || conversationsLoading.value) return false;
    if (session.conversationId === conversationId) return true;
    const current = ++historyVersion;
    restoring.value = true;
    conversationsError.value = "";
    try {
      const studentId = await session.ensureStudent();
      const items: TeachingHistoryMessage[] = [];
      for (let page = 1; current === historyVersion; page++) {
        const data = await listTeachingMessages(conversationId, { studentId, page, pageSize: 100 });
        if (current !== historyVersion || studentId !== session.studentId) return false;
        if (!data.items.length || data.items.some(item => item.conversationId !== conversationId)) {
          conversationsError.value = "这段对话暂时无法查看，请刷新记录";
          return false;
        }
        items.push(...data.items);
        if (items.length >= data.total) break;
      }
      if (current !== historyVersion) return false;
      revision++;
      session.setConversationId(conversationId);
      messages.value = items.map(toChatMessage);
      failed = error.value = draft.value = "";
      source.value = undefined;
      return true;
    } catch {
      if (current === historyVersion) conversationsError.value = "暂时无法加载这段对话";
      return false;
    } finally {
      if (current === historyVersion) restoring.value = false;
    }
  }

  return {
    messages, loading, error, draft, source, prepare, ask, retry, reset,
    conversations, conversationsLoading, conversationsError, hasMoreConversations, restoring,
    loadConversations, loadMessages, cancelHistory
  };
});
export default useTeachingStore;
