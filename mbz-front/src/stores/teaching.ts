/**
 * teaching 域 store **骨架**（组长按任务卡 §3 建骨架，实现由组员3 补全）。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import { sendTeachingAsk } from "@/api/teaching";
import { useSessionStore } from "@/stores/useSession";
import type { SourceRef, TeachingAskResponse } from "@/types";

export const useTeachingStore = defineStore("teaching", () => {
  const loading = ref<boolean>(false);
  const error = ref<string>("");
  const sources = ref<SourceRef[]>([]);
  const answered = ref<boolean>(true);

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

  return { loading, error, sources, answered, ask, reset };
});

export default useTeachingStore;
