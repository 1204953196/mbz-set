import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ElementPlus from "element-plus";

import QuestionRenderer from "@/components/QuestionRenderer.vue";
import { QUESTION_TYPE_BRANCH } from "@/types";
import type { Question } from "@/types";

const baseQuestion: Question = {
  questionId: "q_1",
  questionType: "multi_choice",
  stem: "下面哪个是正确的？",
  options: [
    { label: "A", text: "选项一" },
    { label: "B", text: "选项二" }
  ],
  referenceAnswer: { indexes: [0] },
  explanation: "因为 A 正确"
};

describe("QuestionRenderer", () => {
  it("题型映射表覆盖四种题型（02 文档 §8）", () => {
    expect(QUESTION_TYPE_BRANCH.multi_choice).toBe("indefinite");
    expect(QUESTION_TYPE_BRANCH.short_answer).toBe("essay");
    expect(QUESTION_TYPE_BRANCH.code_fill).toBe("code");
    expect(QUESTION_TYPE_BRANCH.scenario).toBe("scenario");
  });

  it("渲染题干与选项", () => {
    const wrapper = mount(QuestionRenderer, {
      props: { question: baseQuestion },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.text()).toContain("下面哪个是正确的？");
    expect(wrapper.text()).toContain("选项一");
  });

  it("代码填空题渲染代码块", () => {
    const wrapper = mount(QuestionRenderer, {
      props: {
        question: {
          ...baseQuestion,
          questionType: "code_fill",
          code: "x = ___(1)___",
          blanks: ["len(arr)"]
        }
      },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find("pre").text()).toContain("x =");
  });

  it("主观题渲染输入框", () => {
    const wrapper = mount(QuestionRenderer, {
      props: { question: { ...baseQuestion, questionType: "short_answer" } },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find("textarea").exists()).toBe(true);
  });
});
