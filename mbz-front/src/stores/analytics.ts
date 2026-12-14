/** 学情分析 store：维护画像、趋势、薄弱点和页面三态。 */

import { defineStore } from "pinia";
import { computed, ref } from "vue";

import { analyticsApi } from "@/api/analytics";
import type {
  AnalyticsSample,
  MasteryTrendPoint,
  StudentProfile,
  WeakPoint
} from "@/types";

const emptySample = (): AnalyticsSample => ({
  totalAnswers: 0,
  correctAnswers: 0,
  practiceAnswers: 0,
  practiceCorrect: 0,
  practiceAccuracy: null,
  examAnswers: 0,
  examCorrect: 0,
  examAccuracy: null
});

export const useAnalyticsStore = defineStore("analytics", () => {
  const loading = ref<boolean>(false);
  const loaded = ref<boolean>(false);
  const error = ref<string>("");
  const profile = ref<StudentProfile | null>(null);
  const sample = ref<AnalyticsSample>(emptySample());
  const trend = ref<MasteryTrendPoint[]>([]);
  const weakPoints = ref<WeakPoint[]>([]);
  let revision = 0;

  /** 是否已经完成过一次请求，用于区分“尚未加载”和“加载后无数据”。 */
  const ready = computed<boolean>(() => loaded.value && !loading.value);
  const empty = computed<boolean>(
    () =>
      ready.value
      && profile.value === null
      && trend.value.length === 0
      && weakPoints.value.length === 0
  );

  function reset(): void {
    revision++;
    loading.value = false;
    loaded.value = false;
    error.value = "";
    profile.value = null;
    sample.value = emptySample();
    trend.value = [];
    weakPoints.value = [];
  }

  /**
   * 加载一个学生的完整看板。
   *
   * revision 用于丢弃过期响应：快速切换学生或重复点击刷新时，较早返回的
   * 请求不能覆盖较新的结果。
   *
   * `courseToken` 是课程平台会话，透传给后端读取真实已购课程与课件。
   */
  async function load(studentId: string, courseToken = ""): Promise<void> {
    const current = ++revision;
    loading.value = true;
    error.value = "";
    try {
      const data = await analyticsApi.student(studentId, courseToken);
      if (current !== revision) return;
      profile.value = data.profile;
      sample.value = data.sample ?? emptySample();
      trend.value = data.trend;
      weakPoints.value = data.weakPoints;
    } catch (reason) {
      if (current !== revision) return;
      profile.value = null;
      sample.value = emptySample();
      trend.value = [];
      weakPoints.value = [];
      error.value = reason instanceof Error ? reason.message : "学情数据加载失败";
    } finally {
      if (current === revision) {
        loading.value = false;
        loaded.value = true;
      }
    }
  }

  return {
    loading,
    loaded,
    ready,
    empty,
    error,
    profile,
    sample,
    trend,
    weakPoints,
    load,
    reset
  };
});

export default useAnalyticsStore;
