/**
 * analytics 域 store **骨架**（组长按任务卡 §3 建骨架，实现由组员4 补全）。
 * 只读用例：画像 / 趋势 / 薄弱点。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import type { MasteryTrendPoint, StudentProfile, WeakPoint } from "@/types";

export const useAnalyticsStore = defineStore("analytics", () => {
  const loading = ref<boolean>(false);
  const error = ref<string>("");
  const profile = ref<StudentProfile | null>(null);
  const trend = ref<MasteryTrendPoint[]>([]);
  const weakPoints = ref<WeakPoint[]>([]);

  function reset(): void {
    loading.value = false;
    error.value = "";
    profile.value = null;
    trend.value = [];
    weakPoints.value = [];
  }

  // TODO(组员4)：接入 GET /api/v1/analytics/student/{studentId}
  async function load(_studentId: string): Promise<void> {
    return undefined;
  }

  return { loading, error, profile, trend, weakPoints, load, reset };
});

export default useAnalyticsStore;
