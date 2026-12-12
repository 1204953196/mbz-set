/**
 * practice 域 store **骨架**（组长按任务卡 §3 建骨架，实现由组员1 补全）。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import type { AnswerValue, GradeResult, Question } from "@/types";

export const usePracticeStore = defineStore("practice", () => {
  const loading = ref<boolean>(false);
  const error = ref<string>("");
  const practiceId = ref<string>("");
  const questions = ref<Question[]>([]);
  const answers = ref<Record<string, AnswerValue>>({});
  const results = ref<GradeResult[]>([]);
  const totalScore = ref<number | null>(null);

  function reset(): void {
    loading.value = false;
    error.value = "";
    practiceId.value = "";
    questions.value = [];
    answers.value = {};
    results.value = [];
    totalScore.value = null;
  }

  // TODO(组员1)：接入 practice 域 6 个接口
  async function start(_videoIds: string[]): Promise<void> {
    return undefined;
  }

  async function submit(): Promise<void> {
    return undefined;
  }

  return { loading, error, practiceId, questions, answers, results, totalScore, start, submit, reset };
});

export default usePracticeStore;
