import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/api/analytics";
import { useAnalyticsStore } from "@/stores/analytics";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import AnalyticsBoardView from "@/views/analytics/AnalyticsBoardView.vue";

vi.mock("@/api/analytics", () => ({
  analyticsApi: { student: vi.fn(), memberId: vi.fn() }
}));
vi.mock("echarts/core", () => ({
  use: vi.fn(),
  init: vi.fn(() => ({
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn()
  }))
}));

const board = {
  profile: {
    studentId: "2130590644638494722",
    courseCount: 1,
    completedVideoCount: 2,
    totalVideoCount: 4,
    overallAccuracy: 0.75,
    subjectiveAvgScore: 0.8,
    lastActiveAt: "2026-12-12T12:00:00+08:00"
  },
  sample: {
    totalAnswers: 4,
    correctAnswers: 3,
    practiceAnswers: 2,
    practiceCorrect: 1,
    practiceAccuracy: 0.5,
    examAnswers: 2,
    examCorrect: 2,
    examAccuracy: 1
  },
  trend: [
    {
      chapterId: "chapter-a",
      chapterTitle: "Go 基础",
      date: "2026-12-11",
      accuracy: 0.5
    },
    {
      chapterId: "chapter-a",
      chapterTitle: "Go 基础",
      date: "2026-12-12",
      accuracy: 0.75
    }
  ],
  weakPoints: [
    {
      chapterId: "chapter-a",
      chapterTitle: "Go 基础",
      accuracy: 0.5,
      reason: "建议复习变量与函数，再完成两道同类练习。",
      answerCount: 2,
      correctCount: 1,
      recentAccuracy: 0.5,
      recentCount: 2,
      topics: ["变量作用域"],
      typeStats: [
        {
          questionType: "multi_choice",
          right: 1,
          total: 2,
          accuracy: 0.5,
          averageScore: 0.5
        }
      ]
    }
  ]
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(analyticsApi.student).mockResolvedValue(board);
  vi.mocked(analyticsApi.memberId).mockResolvedValue("2130590644638494722");
});

describe("学情看板", () => {
  it("store 写入画像、趋势和薄弱点", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useAnalyticsStore(pinia);

    await store.load("2130590644638494722", "course-token");

    expect(analyticsApi.student).toHaveBeenCalledWith("2130590644638494722", "course-token");
    expect(store.profile?.overallAccuracy).toBe(0.75);
    expect(store.trend).toHaveLength(2);
    expect(store.weakPoints[0].chapterTitle).toBe("Go 基础");
    expect(store.error).toBe("");
    expect(store.ready).toBe(true);
  });

  it("使用真实登录身份渲染画像、趋势和薄弱点", async () => {
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    portal.login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(analyticsApi.memberId).toHaveBeenCalledWith("course-token");
    expect(analyticsApi.student).toHaveBeenCalledWith("2130590644638494722", "course-token");
    expect(wrapper.text()).toContain("75.0%");
    expect(wrapper.text()).toContain("0.80");
    expect(wrapper.text()).toContain("Go 基础");
    expect(wrapper.text()).toContain("建议复习变量与函数");
    expect(wrapper.text()).toContain("有效作答");
    expect(wrapper.text()).toContain("自主练习");
    expect(wrapper.text()).toContain("变量作用域");
    expect(wrapper.text()).toContain("多选题");
    expect(wrapper.find(".trend-chart").exists()).toBe(true);
    wrapper.unmount();
  });

  it("演示模式下不会拿本地桩学员去查真实库", async () => {
    // DEV + admin 且门户没有 token 时，练习 store 处于演示模式，studentId 是桩值 9300001。
    // 学情看板不允许拿桩 ID 去查真实库，此时应提示重新登录而不是发请求。
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    const practice = usePracticeStore(pinia);
    portal.login("admin", "");
    expect(practice.demoMode).toBe(true);
    expect(practice.studentId).toBe("9300001");

    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(analyticsApi.memberId).not.toHaveBeenCalled();
    expect(analyticsApi.student).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("未找到当前登录学员");
    wrapper.unmount();
  });

  it("加载失败时显示错误和重试入口", async () => {
    vi.mocked(analyticsApi.student).mockRejectedValueOnce(new Error("学情服务不可用"));
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    portal.login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(wrapper.text()).toContain("学情服务不可用");
    expect(wrapper.text()).toContain("重新加载");
    wrapper.unmount();
  });

  it("不再展示视频完成度卡片", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({
      ...board,
      profile: {
        ...board.profile,
        completedVideoCount: 0,
        totalVideoCount: 0
      },
      sample: {
        totalAnswers: 0,
        correctAnswers: 0,
        practiceAnswers: 0,
        practiceCorrect: 0,
        practiceAccuracy: null,
        examAnswers: 0,
        examCorrect: 0,
        examAccuracy: null
      },
      trend: [],
      weakPoints: []
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    // 上游课程平台只有课件目录、没有观看进度，因此不再展示完成度。
    expect(wrapper.text()).not.toContain("视频完成度");
    expect(wrapper.text()).not.toContain("个视频");
    expect(wrapper.text()).toContain("已购课程");
    wrapper.unmount();
  });
});
