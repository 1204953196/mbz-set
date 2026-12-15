import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDrafts, draftKey, loadDraft, saveDraft } from "@/views/practice/answerDraft";
import type { Question } from "@/types";

const key = draftKey("student", "practice", "paper");
const base = { stem: "题目", explanation: "", referenceAnswer: {} };
const questions: Question[] = [
  { ...base, questionId: "essay", questionType: "short_answer" },
  { ...base, questionId: "code", questionType: "code_fill", blanks: [""] },
  { ...base, questionId: "choice", questionType: "multi_choice", options: [{ label: "A", text: "甲" }] }
];

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("作答草稿边界", () => {
  it("按学生、模式、卷号隔离，过滤未知题号和错误类型", () => {
    expect(saveDraft(key, { essay: "文字", code: ["答案"], choice: [2], unknown: "旧题" })).toBe(true);
    expect(loadDraft(key, questions)).toEqual({ essay: "文字", code: ["答案"] });
    for (const other of [draftKey("other", "practice", "paper"), draftKey("student", "chapter_exam", "paper"),
      draftKey("student", "practice", "other")]) expect(loadDraft(other, questions)).toEqual({});
    sessionStorage.setItem("mbz.practice.job.1", "job");
    clearDrafts();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem("mbz.practice.job.1")).toBe("job");
  });

  it("不加载损坏或过期的草稿", () => {
    vi.useFakeTimers();
    sessionStorage.setItem(key, "{");
    expect(loadDraft(key, questions)).toEqual({});
    saveDraft(key, { essay: "文字" });
    vi.setSystemTime(Date.now() + 12 * 3600000);
    expect(loadDraft(key, questions)).toEqual({});
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("浏览器存储满时不阻断交卷", () => {
    vi.spyOn(Object.getPrototypeOf(sessionStorage), "setItem").mockImplementation(() => { throw new Error("storage full"); });
    expect(saveDraft(key, { essay: "文字" })).toBe(false);
  });
});
