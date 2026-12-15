import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { init } from "echarts/core";
import { analyticsFixtureBoard } from "@/api/analyticsFixture";

import { analyticsApi } from "@/api/analytics";
import { useAnalyticsStore } from "@/stores/analytics";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import AnalyticsBoardView from "@/views/analytics/AnalyticsBoardView.vue";

// 记录每次 setOption 的配置，用来断言单日快照与多日折线两种图型。
const { chartOptions } = vi.hoisted(() => ({
  chartOptions: [] as Array<{
    xAxis: { type: string; data?: string[] };
    yAxis: { type: string; data?: string[] };
    series: Array<{ type: string }>;
    legend?: { type: string };
    dataZoom?: Array<{ type: string; endValue?: number }>;
  }>
}));

vi.mock("@/api/analytics", () => ({
  analyticsApi: { student: vi.fn(), memberId: vi.fn() }
}));
vi.mock("echarts/core", () => ({
  use: vi.fn(),
  init: vi.fn(() => ({
    setOption: vi.fn((option: unknown) => {
      chartOptions.push(option as (typeof chartOptions)[number]);
    }),
    resize: vi.fn(),
    dispose: vi.fn()
  }))
}));

/** 趋势点工厂：默认都落在同一门「Go 实战」，减少每条数据的重复字段。 */
function point(
  chapterId: string,
  chapterTitle: string,
  date: string,
  accuracy: number,
  courseId = "course-go",
  courseTitle = "Go 实战"
) {
  return { chapterId, chapterTitle, date, accuracy, courseId, courseTitle };
}

/** 薄弱点工厂：字段齐全，测试只关心归因文案与模块归属。 */
function weakPoint(
  chapterId: string,
  chapterTitle: string,
  reason: string,
  courseId = "course-go",
  courseTitle = "Go 实战"
) {
  return {
    chapterId,
    chapterTitle,
    accuracy: 0.5,
    reason,
    courseId,
    courseTitle,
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
  };
}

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
    point("chapter-a", "Go 基础", "2026-12-11", 0.5),
    point("chapter-a", "Go 基础", "2026-12-12", 0.75)
  ],
  weakPoints: [weakPoint("chapter-a", "Go 基础", "建议复习变量与函数，再完成两道同类练习。")]
};

beforeEach(() => {
  vi.clearAllMocks();
  chartOptions.length = 0;
  vi.mocked(analyticsApi.student).mockResolvedValue(board);
  vi.mocked(analyticsApi.memberId).mockResolvedValue("2130590644638494722");
});

describe("学情看板", () => {
  it("交卷后重进报告，首个请求完成前不展示上次作答的旧统计", async () => {
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "active");
    await useAnalyticsStore(pinia).load(board.profile.studentId, "active");
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({
      ...board, profile: { ...board.profile, overallAccuracy: 0.625 }
    });
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    expect(wrapper.find(".analytics-skeleton").exists()).toBe(true);
    expect(wrapper.text()).not.toContain("75.0%");
    await flushPromises();
    expect(wrapper.text()).toContain("62.5%");
    wrapper.unmount();
  });

  it("会话失效时提供重新登录入口并保留报告回跳地址", async () => {
    vi.mocked(analyticsApi.student).mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } });
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    portal.login("学员", "expired");
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ["/analytics", "/login"].map(path => ({ path, component: { template: "<div />" } }))
    });
    await router.push("/analytics");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus, router] } });
    await flushPromises();
    expect(wrapper.get(".analytics-alert button").text()).toBe("重新登录");
    await wrapper.get(".analytics-alert button").trigger("click");
    await flushPromises();
    expect(portal.isLoggedIn).toBe(false);
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/analytics");
    wrapper.unmount();
  });

  it("刷新失败后回到空状态，再成功刷新时重新挂载图表", async () => {
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "active");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(init).toHaveBeenCalledTimes(1);
    vi.mocked(analyticsApi.student).mockRejectedValueOnce(new Error("暂时无法读取学情"));
    await wrapper.get(".analytics-head button").trigger("click");
    await flushPromises();
    expect(wrapper.find(".trend-chart").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("75.0%");
    await wrapper.get(".analytics-alert button").trigger("click");
    await flushPromises();
    expect(wrapper.find(".trend-chart").exists()).toBe(true);
    expect(init).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("同页切换账号重新读取身份，不显示旧图表或归属异常的报告", async () => {
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    portal.login("学员一", "first");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    vi.mocked(analyticsApi.memberId).mockResolvedValueOnce("another-id");
    portal.login("学员二", "second");
    await flushPromises();
    expect(analyticsApi.student).toHaveBeenLastCalledWith("another-id", "second");
    expect(wrapper.find(".analytics-alert").exists()).toBe(true);
    expect(wrapper.text()).not.toContain("75.0%");
    expect(wrapper.find(".trend-chart").exists()).toBe(false);
    wrapper.unmount();
  });

  it("有作答但无法关联章节时不推断已掌握所有章节", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({ ...board, trend: [], weakPoints: [] });
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "active");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(wrapper.get(".weak-panel").text()).toContain("关联章节");
    expect(wrapper.text()).not.toContain("暂未发现正确率低于");
    wrapper.unmount();
  });

  it("旧接口未提供课程归属时完整展示趋势和薄弱点，不误报已购课程覆盖率", async () => {
    const oldPoint = { chapterId: "legacy", chapterTitle: "原有章节", date: "2026-12-11", accuracy: 0.5 };
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({
      ...board,
      profile: { ...board.profile, courseCount: 3 },
      trend: [oldPoint],
      weakPoints: [{ ...board.weakPoints[0], ...oldPoint, courseId: undefined, courseTitle: undefined }]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "token");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(wrapper.find(".module-tab").exists()).toBe(false);
    expect(wrapper.find(".module-hint").exists()).toBe(false);
    expect(wrapper.get(".weak-item h3").text()).toBe("原有章节");
    expect(chartOptions.at(-1)?.series).toHaveLength(1);
    wrapper.unmount();
  });

  it("切换课程同步更新薄弱点，清除其他课程的聚焦，允许查看未归属记录", async () => {
    const response = analyticsFixtureBoard(board.profile.studentId);
    response.trend.push(point("old", "历史章节", "2026-12-01", 0.5, "", ""));
    response.weakPoints.push(weakPoint("old", "历史章节", "历史建议", "", ""));
    vi.mocked(analyticsApi.student).mockResolvedValueOnce(response);
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "token");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    const tabs = wrapper.findAll(".module-tab");
    expect(tabs).toHaveLength(4);
    expect(tabs[0].attributes("aria-pressed")).toBe("true");
    expect(wrapper.findAll(".weak-item")).toHaveLength(3);
    await wrapper.get(".trend-legend-item").trigger("click");
    expect(wrapper.find(".focus-bar").exists()).toBe(true);
    await tabs[1].trigger("click");
    expect(wrapper.find(".focus-bar").exists()).toBe(false);
    expect(wrapper.get(".weak-panel").text()).toContain("机器学习基础");
    expect(wrapper.get(".weak-panel").text()).not.toContain("Transformer 实战");
    await tabs[3].trigger("click");
    expect(tabs[3].text()).toContain("未归属模块");
    expect(wrapper.get(".weak-item h3").text()).toBe("历史章节");
    wrapper.unmount();
  });

  it("store 写入画像、趋势和薄弱点", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useAnalyticsStore(pinia);

    await store.load("2130590644638494722", "course-token");

    expect(analyticsApi.student).toHaveBeenCalledWith("2130590644638494722", "course-token");
    expect(store.profile?.overallAccuracy).toBe(0.75);
    expect(store.trend).toHaveLength(2);
    expect(store.trend[0].courseId).toBe("course-go");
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
    // 错题主题是题干片段，不再作为 chip 展示。
    expect(wrapper.text()).not.toContain("变量作用域");
    expect(wrapper.text()).toContain("多选题");
    expect(wrapper.find(".trend-chart").exists()).toBe(true);
    // 只有一门课时不渲染模块切换按钮，保持原来的单图样式。
    expect(wrapper.findAll(".module-tab")).toHaveLength(0);
    wrapper.unmount();
  });

  it("购买多门课程时渲染模块切换按钮，切换后只画当前模块", async () => {
    // 一门已购课程就是一个模块：两个模块 = 两个按钮，一次只看一个模块的
    // 知识点趋势，不把十几条线并排塞进同一张图。
    const trend = [
      ...Array.from({ length: 8 }, (_, index) =>
        point(`a-${index}`, `A 课程 · 知识点 ${index + 1}`, "2026-12-14", 0.5, "course-a", "A 课程")
      ),
      ...Array.from({ length: 3 }, (_, index) =>
        point(`b-${index}`, `B 课程 · 知识点 ${index + 1}`, "2026-12-14", 0.8, "course-b", "B 课程")
      )
    ];
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend,
      weakPoints: [
        weakPoint("a-0", "A 课程 · 知识点 1", "A 的归因", "course-a", "A 课程"),
        weakPoint("b-0", "B 课程 · 知识点 1", "B 的归因", "course-b", "B 课程")
      ]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const tabs = wrapper.findAll(".module-tab");
    expect(tabs).toHaveLength(2);
    expect(tabs[0].text()).toContain("A 课程");
    expect(tabs[1].text()).toContain("B 课程");
    // 默认模块：两门课同日作答时取排在前面的 A 课程，只画它的 8 个知识点。
    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(8);
    // 薄弱点默认跟随 A 课程。
    expect(wrapper.findAll(".weak-item")).toHaveLength(1);
    expect(wrapper.text()).toContain("A 的归因");

    await tabs[1].trigger("click");
    await flushPromises();

    // 切到 B 课程后，图与薄弱点一起换成 B 的数据。
    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(3);
    expect(wrapper.text()).toContain("B 的归因");
    expect(wrapper.text()).not.toContain("A 的归因");
    wrapper.unmount();
  });

  it("已购课程多于有作答记录的模块时给出提示", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      profile: { ...board.profile, courseCount: 3 }
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(wrapper.text()).toContain("已购 3 门课程，其中 1 门有作答记录");
    wrapper.unmount();
  });

  it("单日多知识点但不超过一屏时保持原来的竖排点样式", async () => {
    // 用户明确要求：单日不要换成条形图，8 个点竖排在同一根日期刻度上是原样。
    const trend = Array.from({ length: 8 }, (_, index) =>
      point(`chapter-${index}`, `Transformer 实战 · 知识点 ${index + 1}`, "2026-12-14", 0.5)
    );
    vi.mocked(analyticsApi.student).mockResolvedValue({ ...board, trend });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const option = chartOptions[chartOptions.length - 1];
    expect(option.xAxis.type).toBe("category");
    expect(option.series).toHaveLength(8);
    expect(option.series.every((item) => item.type === "line")).toBe(true);
    expect(option.dataZoom).toBeUndefined();
    wrapper.unmount();
  });

  it("单日同分点左右分开，图例保留分数，聚焦后只显示居中的单点", async () => {
    const trend = [1 / 3, 0.3333, 0.5].map((accuracy, i) =>
      point(String(i), `知识点 ${i}`, "2026-12-14", accuracy)
    );
    vi.mocked(analyticsApi.student).mockResolvedValue({ ...board, trend });
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "course-token");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();

    const legend = wrapper.findAll(".trend-legend-item");
    expect(legend.map(item => item.get(".trend-legend-score").text())).toEqual(["33.3%", "33.3%", "50%"]);
    expect(chartOptions.at(-1)?.series).toMatchObject([
      { data: [{ value: 33.3, symbolOffset: [-7, 0], label: { show: false } }] },
      { data: [{ value: 33.3, symbolOffset: [7, 0], label: { show: true } }] },
      { data: [50] }
    ]);
    await legend[0].trigger("click");
    expect(chartOptions.at(-1)?.series).toMatchObject([{ data: [33.3] }]);
    wrapper.unmount();
  });

  it("刷新从单日 8 个知识点变为 9 个时清空旧聚焦并切换图表说明", async () => {
    const trend = Array.from({ length: 9 }, (_, i) =>
      point(String(i), `知识点 ${i}`, "2026-12-14", i / 10)
    );
    vi.mocked(analyticsApi.student)
      .mockResolvedValueOnce({ ...board, trend: trend.slice(0, 8) })
      .mockResolvedValueOnce({ ...board, trend });
    const pinia = createPinia();
    usePortalStore(pinia).login("学员", "course-token");
    const wrapper = mount(AnalyticsBoardView, { global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    await wrapper.get(".trend-legend-item").trigger("click");
    expect(wrapper.get(".focus-bar").text()).toContain("知识点 0");
    await wrapper.get('[aria-label="刷新学情数据"]').trigger("click");
    await flushPromises();
    expect(chartOptions.at(-1)?.series[0].type).toBe("bar");
    expect(wrapper.find(".focus-bar").exists()).toBe(false);
    expect(wrapper.get(".trend-chart").attributes("aria-label")).toBe("各知识点掌握度条形图");
    wrapper.unmount();
  });

  it("多天多知识点仍按日期画线，图例平铺不折叠", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend: [
        point("chapter-a", "Go 基础", "2026-12-11", 0.5),
        point("chapter-a", "Go 基础", "2026-12-12", 0.75),
        point("chapter-b", "并发模型", "2026-12-12", 1)
      ]
    });
    const pinia = createPinia();
    const portal = usePortalStore(pinia);
    portal.login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const option = chartOptions[chartOptions.length - 1];
    expect(option.xAxis.type).toBe("category");
    expect(option.xAxis.data).toEqual(["2026-12-11", "2026-12-12"]);
    expect(option.series).toHaveLength(2);
    expect(option.series.every((item) => item.type === "line")).toBe(true);
    // 图例由页面 HTML 渲染，画布内不再占位，避免多知识点时压住横轴。
    expect(option.legend).toBeUndefined();
    expect(wrapper.findAll(".trend-legend-item")).toHaveLength(2);
    wrapper.unmount();
  });

  it("点图例标签只画该知识点，再点一次回到全部", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend: [
        point("chapter-a", "Go 基础", "2026-12-11", 0.5),
        point("chapter-a", "Go 基础", "2026-12-12", 0.75),
        point("chapter-b", "并发模型", "2026-12-11", 0.3),
        point("chapter-b", "并发模型", "2026-12-12", 0.4)
      ]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(2);

    const items = wrapper.findAll(".trend-legend-item");
    await items[1].trigger("click");

    // 聚焦后只画被点中的那条线，横轴日期不变，方便直接对比。
    const focused = chartOptions[chartOptions.length - 1];
    expect(focused.series).toHaveLength(1);
    expect(focused.xAxis.data).toEqual(["2026-12-11", "2026-12-12"]);
    expect(items[1].classes()).toContain("is-active");
    // 其余标签变淡但仍然可点，直接切换不用先退出。
    expect(items[0].classes()).toContain("is-dim");
    expect(wrapper.find(".focus-bar").exists()).toBe(true);
    expect(wrapper.find(".focus-bar__name").text()).toBe("并发模型");

    await items[1].trigger("click");

    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(2);
    expect(wrapper.find(".focus-bar").exists()).toBe(false);
    wrapper.unmount();
  });

  it("切换聚焦对象时不用先退出，点另一个标签直接换", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend: [
        point("chapter-a", "Go 基础", "2026-12-11", 0.5),
        point("chapter-a", "Go 基础", "2026-12-12", 0.75),
        point("chapter-b", "并发模型", "2026-12-11", 0.3),
        point("chapter-b", "并发模型", "2026-12-12", 0.4)
      ]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const items = wrapper.findAll(".trend-legend-item");
    await items[1].trigger("click");
    await items[0].trigger("click");

    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(1);
    expect(wrapper.find(".focus-bar__name").text()).toBe("Go 基础");
    wrapper.unmount();
  });

  it("点薄弱点卡片把趋势图聚焦到同一知识点", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend: [
        point("chapter-a", "Go 基础", "2026-12-11", 0.5),
        point("chapter-a", "Go 基础", "2026-12-12", 0.75),
        point("chapter-b", "并发模型", "2026-12-11", 0.3),
        point("chapter-b", "并发模型", "2026-12-12", 0.4)
      ],
      weakPoints: [
        weakPoint("chapter-a", "Go 基础", "建议复习变量与函数。"),
        weakPoint("chapter-b", "并发模型", "建议复习 goroutine 与 channel。")
      ]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const card = wrapper.find(".weak-item");
    expect(card.classes()).toContain("is-clickable");
    await card.trigger("click");

    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(1);
    expect(wrapper.find(".focus-bar__name").text()).toBe("Go 基础");
    expect(wrapper.find(".weak-item").classes()).toContain("is-focused");
    // 薄弱点列表本身不联动，仍显示当前模块的全部薄弱点。
    expect(wrapper.findAll(".weak-item")).toHaveLength(2);
    wrapper.unmount();
  });

  it("展开归因不会顺手把趋势图切走", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend: [
        point("chapter-a", "Go 基础", "2026-12-11", 0.5),
        point("chapter-a", "Go 基础", "2026-12-12", 0.75),
        point("chapter-b", "并发模型", "2026-12-11", 0.3),
        point("chapter-b", "并发模型", "2026-12-12", 0.4)
      ]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    await wrapper.find(".weak-reason summary").trigger("click");

    expect(chartOptions[chartOptions.length - 1].series).toHaveLength(2);
    expect(wrapper.find(".focus-bar").exists()).toBe(false);
    wrapper.unmount();
  });

  it("单日条形快照里图例与卡片点击都不做聚焦", async () => {
    // 条形图已经一个知识点一根，再聚焦只是把别的柱子去掉，没有额外信息。
    const trend = Array.from({ length: 12 }, (_, index) =>
      point(`chapter-${index}`, `机器学习 · 知识点 ${index + 1}`, "2026-12-14", index / 12)
    );
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      trend,
      weakPoints: [weakPoint("chapter-1", "机器学习 · 知识点 2", "补一下这一节。")]
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(wrapper.findAll(".trend-legend-item")).toHaveLength(0);
    expect(wrapper.find(".weak-item").classes()).not.toContain("is-clickable");
    wrapper.unmount();
  });

  it.each<{
    name: string;
    trend: ReturnType<typeof point>[];
    axis: string;
    seriesType: string;
  }>([    {
      name: "单天单知识点",
      trend: [point("chapter-a", "Go 基础", "2026-12-14", 0.5)],
      axis: "category",
      seriesType: "line"
    },
    {
      name: "多天单知识点",
      trend: [
        point("chapter-a", "Go 基础", "2026-12-13", 0.4),
        point("chapter-a", "Go 基础", "2026-12-14", 0.6)
      ],
      axis: "category",
      seriesType: "line"
    }
  ])("$name 也只输出一条数据序列", async ({ trend, axis, seriesType }) => {
    vi.mocked(analyticsApi.student).mockResolvedValue({ ...board, trend });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const option = chartOptions[chartOptions.length - 1];
    expect(option.xAxis.type).toBe(axis);
    expect(option.series).toHaveLength(1);
    expect(option.series[0].type).toBe(seriesType);
    wrapper.unmount();
  });

  it("单日单模块知识点超过一屏时改用条形图并启用图内滚动", async () => {
    const trend = Array.from({ length: 12 }, (_, index) =>
      point(`chapter-${index}`, `机器学习 · 知识点 ${index + 1}`, "2026-12-14", index / 12)
    );
    vi.mocked(analyticsApi.student).mockResolvedValue({ ...board, trend });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    const option = chartOptions[chartOptions.length - 1];
    expect(option.yAxis.data).toHaveLength(12);
    expect(option.series[0].type).toBe("bar");
    // 首屏只展示最弱的 6 条，其余用滚轮或右侧滑块在图内翻看。
    expect(option.dataZoom?.map((item) => item.type)).toEqual(["inside", "slider"]);
    expect(option.dataZoom?.[1].endValue).toBe(5);
    wrapper.unmount();
  });

  it("当前模块没有薄弱点时给表扬而不是空白", async () => {
    // 有作答但都达标，属于好事，不能显示“暂无数据”那种中性的空态。
    vi.mocked(analyticsApi.student).mockResolvedValue({ ...board, weakPoints: [] });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(wrapper.find(".weak-empty").exists()).toBe(true);
    expect(wrapper.text()).toContain("这个模块没有薄弱知识点");
    expect(wrapper.text()).toContain("60% 以上");
    wrapper.unmount();
  });

  it("完全没有作答数据时只提示暂无，不夸学生", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValue({
      ...board,
      sample: { ...board.sample, totalAnswers: 0, correctAnswers: 0 },
      trend: [],
      weakPoints: []
    });
    const pinia = createPinia();
    usePortalStore(pinia).login("罗光松", "course-token");
    const wrapper = mount(AnalyticsBoardView, {
      global: { plugins: [pinia, ElementPlus] }
    });
    await flushPromises();

    expect(wrapper.find(".weak-empty").exists()).toBe(false);
    expect(wrapper.text()).toContain("暂无已判分的作答数据");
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

  it.each([[0, "浏览课程"], [1, "开始练习"]] as const)("无作答且有 %i 门课时提供合理入口，不展示视频完成度", async (courseCount, action) => {
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({
      ...board,
      profile: {
        ...board.profile,
        courseCount,
        overallAccuracy: null,
        subjectiveAvgScore: null,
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
    expect(wrapper.get(".next-step button").text()).toBe(action);
    expect(wrapper.get(".metric-card--accent strong").text()).toBe("—");
    wrapper.unmount();
  });
});
