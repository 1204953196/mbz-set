import type { AnswerValue, Question } from "@/types";

const prefix = "mbz.practice.draft.";
const lifetime = 12 * 60 * 60 * 1000;

export function draftKey(student: string, mode: string, paper: string): string {
  return prefix + JSON.stringify([student, mode, paper]);
}

export function clearDrafts(key?: string): void {
  try {
    if (key) sessionStorage.removeItem(key);
    else for (const name of Object.keys(sessionStorage)) {
      if (name.startsWith(prefix)) sessionStorage.removeItem(name);
    }
  } catch { /* 存储不可用时仍允许退出或交卷。 */ }
}

export function saveDraft(key: string, answers: Record<string, AnswerValue>): boolean {
  try {
    sessionStorage.setItem(key, JSON.stringify({ expires: Date.now() + lifetime, answers }));
    return true;
  } catch {
    clearDrafts(key);
    return false;
  }
}

function valid(q: Question, value: unknown): value is AnswerValue {
  if (q.questionType === "multi_choice") {
    return Array.isArray(value) && new Set(value).size === value.length &&
      value.every(i => Number.isInteger(i) && i >= 0 && i < (q.options?.length ?? 0));
  }
  if (q.questionType === "code_fill") {
    return Array.isArray(value) && value.length === q.blanks?.length && value.every(v => typeof v === "string");
  }
  return typeof value === "string";
}

/** 仅恢复当前服务端题卷中仍存在且类型一致的作答。 */
export function loadDraft(key: string, questions: Question[]): Record<string, AnswerValue> {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (Number.isFinite(data?.expires) && data.expires > Date.now()) {
      const restored: Record<string, AnswerValue> = {};
      for (const q of questions) {
        const value = data.answers?.[q.questionId];
        if (valid(q, value)) restored[q.questionId] = value;
      }
      return restored;
    }
  } catch { /* 损坏或过期的草稿不影响正常打开试卷。 */ }
  clearDrafts(key);
  return {};
}
