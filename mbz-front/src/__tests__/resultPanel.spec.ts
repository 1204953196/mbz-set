import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ElementPlus from "element-plus";

import ResultPanel from "@/components/ResultPanel.vue";

describe("ResultPanel", () => {
  it("无结果时展示空态", () => {
    const wrapper = mount(ResultPanel, {
      props: { results: [] },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find(".el-empty").exists()).toBe(true);
  });

  it("展示总得分与逐题反馈", () => {
    const wrapper = mount(ResultPanel, {
      props: {
        totalScore: 85.7,
        fullScore: 100,
        correctCount: 6,
        questionCount: 7,
        results: [
          {
            questionId: "q_1",
            isCorrect: true,
            score: 1,
            feedback: "回答正确",
            reference: "A",
            explanation: "A 正确"
          }
        ]
      },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.text()).toContain("85.7");
    expect(wrapper.text()).toContain("回答正确");
  });
});
