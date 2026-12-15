import type { GradeResult, Question, ReferenceAnswer } from "@/types";

/** ResultPanel 展示可读参考答案。保留判分器的原字段和计分结果。 */
export function readableGrade(grade: GradeResult, question?: Question): GradeResult {
  if (!question) return grade;
  let answer: ReferenceAnswer = question.referenceAnswer ?? {};
  if (!answer.indexes && !answer.values && !answer.points && grade.reference) {
    try { answer = JSON.parse(grade.reference) ?? {}; } catch { /* 旧记录可能是纯文本。 */ }
  }
  const options = (answer.indexes ?? []).map(index => question.options?.[index]).filter(option => !!option);
  const reference = options.length
    ? options.map(option => option.label + ". " + option.text).join("\n")
    : answer.values?.length
      ? answer.values.map((value, i) => "第 " + (i + 1) + " 空：" + value).join("\n")
      : answer.points?.map(point => point.trim()).filter(Boolean).join("\n") || grade.reference;
  return { ...grade, reference, explanation: grade.explanation || question.explanation };
}

/** 允许边界浮点误差，页面文案的格式化结果不参与判断。 */
export function durationAllowed(seconds: number): boolean {
  return seconds >= 45 * 60 - 1e-7 && seconds <= 120 * 60 + 1e-7;
}

/** 题面保留空位结构，移除答案和解析后交给公共渲染组件。 */
export function publicQuestion(question: Question): Question {
  const blanks = question.questionType === "code_fill"
    ? Array.from(question.code?.matchAll(/___\(\d+\)___/g) ?? []).map(() => "")
    : undefined;
  return { ...question, blanks, referenceAnswer: {}, explanation: "" };
}

/** 仅带入学员看到的题面，保留选项顺序、场景和代码缩进。 */
export function tutorQuestion(question: Question): string {
  return [
    "请帮我梳理这道题的解题思路和容易出错的地方。",
    question.scenario,
    question.stem,
    question.code,
    ...(question.options ?? []).map(option => option.label + ". " + option.text)
  ].filter(Boolean).join("\n");
}
