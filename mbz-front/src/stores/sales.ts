/**
 * sales 域 store **骨架**（组长按任务卡 §3 建骨架，实现由组员2 补全）。
 * 字段与 02 文档 §6.4 的 sales/chat 契约一致。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import type { SalesChatResponse, SalesCourse } from "@/types";

export const useSalesStore = defineStore("sales", () => {
  const loading = ref<boolean>(false);
  const error = ref<string>("");
  const courses = ref<SalesCourse[]>([]);
  const lastReply = ref<string>("");

  function reset(): void {
    loading.value = false;
    error.value = "";
    courses.value = [];
    lastReply.value = "";
  }

  // TODO(组员2)：接入 POST /api/v1/sales/chat，落营销消息到 sales_messages
  async function send(_message: string): Promise<SalesChatResponse | null> {
    return null;
  }

  return { loading, error, courses, lastReply, send, reset };
});

export default useSalesStore;
