import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus, { ElCheckboxGroup, ElSelect, ElTabs } from "element-plus";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { useTeachingStore } from "@/stores/teaching";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { practiceApi } from "@/api/practice";
import { ApiError, ErrorCode } from "@/api/http";
import { parseCourseJson, practiceCatalog } from "@/api/practiceCatalog";
import QuestionRenderer from "@/components/QuestionRenderer.vue";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import type { Question } from "@/types";
import PracticeFlow from "@/views/practice/PracticeFlow.vue";
import { durationAllowed, publicQuestion, readableGrade } from "@/views/practice/practiceReview";

vi.mock("@/api/practice", () => ({
  practiceApi: {
    available: vi.fn(), start: vi.fn(), exam: vi.fn(), submit: vi.fn(), history: vi.fn(),
    current: vi.fn(), pending: vi.fn(), pendingPaper: vi.fn(), detail: vi.fn()
  }
}));
vi.mock("@/api/practiceCatalog", { spy: true });

const question: Question = {
  questionId: "q1", questionType: "multi_choice", stem: "正确说法是？",
  options: [{ label: "A", text: "实际选项" }], referenceAnswer: { indexes: [0] }, explanation: "参考解析"
};
const grade = { questionId: "q1", isCorrect: true, score: 1, feedback: "正确", reference: '{"indexes":[0]}' };
const videoId = "2038618714734256130";
const source = { videoId, chapterId: "chapter", title: "知识点", courseDocument: "正文", summary: "摘要", sortOrder: 1 };

beforeEach(() => {
  document.body.innerHTML = "";
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.mocked(practiceApi.current).mockResolvedValue(null);
  vi.mocked(practiceApi.pending).mockResolvedValue({ hasPending: true });
  vi.mocked(practiceApi.pendingPaper).mockResolvedValue(null);
  vi.mocked(practiceCatalog.materials).mockResolvedValue([source, { ...source, videoId: "unfinished", summary: "" }]);
  vi.mocked(practiceApi.available).mockResolvedValue({ videos: [{
    videoId, title: "知识点", durationSeconds: 2700, durationMinutes: 45, contentLength: 2,
    completed: false, hasContent: true
  }] });
  const paper = { practiceId: "pr_1", sessionType: "practice", questions: [question], totalScore: null, fullScore: 100 };
  vi.mocked(practiceApi.start).mockResolvedValue(paper);
  vi.mocked(practiceApi.exam).mockResolvedValue({ ...paper, sessionType: "chapter_exam" });
  vi.mocked(practiceApi.submit).mockResolvedValue({
    practiceId: "pr_1", totalScore: 100, fullScore: 100, correctCount: 1, questionCount: 1, results: [grade]
  });
});

async function page(mode: "practice" | "chapter_exam", router?: Router) {
  const pinia = createPinia();
  setActivePinia(pinia);
  usePortalStore(pinia).login("tester", "test-token");
  const store = usePracticeStore(pinia);
  vi.mocked(practiceCatalog.session).mockResolvedValue("student");
  vi.mocked(practiceCatalog.courses).mockResolvedValue([{ id: "course", title: "测试课程" }]);
  await store.connect();
  const wrapper = mount(PracticeFlow, { props: { mode }, global: { plugins: [pinia, ElementPlus, ...(router ? [router] : [])] } });
  await flushPromises();
  return wrapper;
}

describe("练习与考试", () => {
  it("误接专用服务返回通用 404 时显示中文说明，换回完整服务可重试", async () => {
    vi.mocked(practiceApi.available).mockRejectedValueOnce({
      isAxiosError: true, response: { status: 404, data: { code: 40400, message: "Not Found" } }
    });
    const wrapper = await page("practice");
    expect(document.body.textContent).not.toContain("Not Found");
    expect(document.body.textContent).toContain("练习服务");
    await wrapper.get(".waiting button").trigger("click");
    await flushPromises();
    expect(wrapper.get(".video-list").text()).toContain("知识点");
    wrapper.unmount();
  });

  it("查询未交卷状态失败后允许重查，不能误报没有待办", async () => {
    vi.mocked(practiceApi.pending).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await page("practice");
    const retry = wrapper.findAll("button").find(b => b.text().includes("重查未交卷"));
    expect(retry).toBeDefined();
    await retry!.trigger("click");
    await flushPromises();
    expect(wrapper.get(".continue").text()).toContain("继续未交卷");
    wrapper.unmount();
  });

  it("离开练习后，旧页面的课件加载错误不会在其他路由弹出", async () => {
    let reject!: (error: Error) => void;
    vi.mocked(practiceApi.available).mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
    const wrapper = await page("practice");
    wrapper.unmount();
    reject(new Error("旧页面素材错误"));
    await flushPromises();
    expect(document.body.textContent).not.toContain("旧页面素材错误");
  });

  it("HTTP 409 的未交卷练习冲突可恢复原卷", async () => {
    vi.mocked(practiceApi.start).mockRejectedValueOnce({
      isAxiosError: true, response: { status: 409, data: { code: 40900, message: "存在未交卷的练习" } }
    });
    vi.mocked(practiceApi.current).mockResolvedValueOnce({
      practiceId: "pr_original", studentId: "student", sessionType: "practice", status: "in_progress",
      courseId: "course", videoIds: [videoId], totalScore: null, fullScore: 100, questions: [question], answers: []
    });
    const wrapper = await page("practice");
    wrapper.getComponent(ElCheckboxGroup).vm.$emit("update:modelValue", [videoId]);
    await flushPromises();
    await wrapper.get(".summary .primary-action").trigger("click");
    await flushPromises();
    expect(practiceApi.current).toHaveBeenCalledOnce();
    expect(wrapper.get(".answer-card").text()).toContain("作答 0 / 1 题");
    wrapper.unmount();
  });

  it("提交冲突恢复后展示服务端实际保存的答案", async () => {
    vi.mocked(practiceApi.submit).mockRejectedValueOnce(new ApiError(ErrorCode.CONFLICT, "已提交", "test"));
    vi.mocked(practiceApi.detail).mockResolvedValueOnce({
      practiceId: "pr_1", studentId: "student", sessionType: "practice", status: "submitted",
      videoIds: [videoId], totalScore: 0, fullScore: 100, questions: [question],
      answers: [{ ...grade, answer: null, score: 0, isCorrect: false, feedback: "未作答" }]
    });
    const wrapper = await page("practice");
    wrapper.getComponent(ElCheckboxGroup).vm.$emit("update:modelValue", [videoId]);
    await flushPromises();
    await wrapper.get(".summary .primary-action").trigger("click");
    await flushPromises();
    wrapper.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    await wrapper.get(".questions .primary-action").trigger("click");
    await flushPromises();
    expect(wrapper.get(".result-question .result-status").text()).toBe("未作答");
    wrapper.unmount();
  });

  it.each([
    ["/practice", "first"],
    ["/practice?course=second", "second"]
  ])("多门已购课程在 %s 只加载目标课件，不自动出卷", async (path, courseId) => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/practice", component: { template: "<div />" } }]
    });
    await router.push(path);
    vi.mocked(practiceCatalog.courses).mockResolvedValueOnce([
      { id: "first", title: "第一门" }, { id: "second", title: "指定课程" }
    ]);
    const wrapper = await page("practice", router);
    expect(practiceCatalog.materials).toHaveBeenCalledExactlyOnceWith(courseId, "test-token");
    expect(practiceApi.available).toHaveBeenCalledExactlyOnceWith("student", courseId, "test-token");
    expect(practiceApi.start).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("直接复用平台登录的上游会话读取已购课程，不再重复登录", async () => {
    const pinia = createPinia();
    usePortalStore(pinia).login("tester", "course-session");
    vi.mocked(practiceCatalog.session).mockResolvedValue("real-student");
    vi.mocked(practiceCatalog.courses).mockResolvedValue([{ id: "course", title: "Transformer 热身赛" }]);
    const wrapper = mount(PracticeFlow, { props: { mode: "practice" }, global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(practiceCatalog.session).toHaveBeenCalledWith("course-session");
    expect(practiceCatalog.courses).toHaveBeenCalledWith("course-session");
    expect(wrapper.text()).not.toContain("课程平台密码");
    expect(wrapper.get(".current-course").text()).toContain("Transformer 热身赛");
    wrapper.unmount();
  });

  it("课程数据获取失败时展示错误并允许重试", async () => {
    const pinia = createPinia();
    usePortalStore(pinia).login("tester", "expired-token");
    vi.mocked(practiceCatalog.session).mockRejectedValueOnce(new Error("课程平台查询失败，请确认当前会话仍有效"));
    const wrapper = mount(PracticeFlow, { props: { mode: "practice" }, global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(document.body.textContent).toContain("课程平台查询失败，请确认当前会话仍有效");
    expect(wrapper.text()).toContain("重新读取课程");
    wrapper.unmount();
  });

  it("精确保留上游数字雪花 ID，教材中的原始数字不变", () => {
    const raw = '{"id":2038618714734256130,"duration":45.125,"text":"保留 2038618714734256130"}';
    expect(parseCourseJson(raw)).toEqual({ id: videoId, duration: 45.125, text: "保留 " + videoId });
  });

  it("校验时长边界，区分公开题面与答题后的参考答案", () => {
    expect([2699.999, 2700, 7200, 7200.001].map(durationAllowed)).toEqual([false, true, true, false]);
    expect(publicQuestion(question).referenceAnswer).toEqual({});
    expect(readableGrade(grade, question).reference).toBe("A. 实际选项");
  });

  it.each([false, true])("课件未完成也能出题，提交响应丢失=%s 时展示结果", async (responseLost) => {
    if (responseLost) {
      vi.mocked(practiceApi.submit).mockRejectedValueOnce(new ApiError(ErrorCode.CONFLICT, "已提交", "test"));
      vi.mocked(practiceApi.detail).mockResolvedValueOnce({
        practiceId: "pr_1", studentId: "student", sessionType: "practice", status: "submitted",
        videoIds: [videoId], totalScore: 100, fullScore: 100, questions: [question],
        answers: [{ ...grade, answer: [0] }]
      });
    }
    const wrapper = await page("practice");
    await flushPromises();
    expect(wrapper.findAll(".video-list .el-checkbox")).toHaveLength(1);
    wrapper.getComponent(ElCheckboxGroup).vm.$emit("update:modelValue", [videoId]);
    await flushPromises();
    await wrapper.findAll("button").find(button => button.text() === "生成练习")!.trigger("click");
    await flushPromises();
    expect(practiceApi.start).toHaveBeenCalledWith(expect.objectContaining({
      courseDocument: "正文", videos: [{ videoId }]
    }), "test-token");
    expect(wrapper.get('[aria-label="答题卡"]').text()).toContain("未答 1 题");
    wrapper.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    expect(wrapper.get('[aria-label="答题卡"]').text()).toContain("已答 1 题");
    await wrapper.findAll("button").find(button => button.text() === "提交作答")!.trigger("click");
    await flushPromises();
    expect(practiceApi.submit).toHaveBeenCalledWith({
      practiceId: "pr_1", answers: [{ questionId: "q1", answer: [0] }]
    }, "student", "test-token");
    expect(wrapper.text()).toContain("100.0");
    if (responseLost) expect(practiceApi.detail).toHaveBeenCalledWith("pr_1", "student", "test-token");
    wrapper.unmount();
  });

  it("判题失败后重新打开同一试卷可以恢复，成功后删除草稿", async () => {
    vi.mocked(practiceApi.pendingPaper).mockResolvedValue({
      practiceId: "pr_1", sessionType: "practice", totalScore: null, fullScore: 100, questions: [question]
    });
    const open = async () => {
      const view = await page("practice");
      await view.findAll("button").find(b => b.text().includes("继续未交卷"))!.trigger("click");
      await flushPromises();
      return view;
    };
    const first = await open();
    first.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    vi.mocked(practiceApi.submit).mockRejectedValueOnce(new Error("批改失败"));
    await first.findAll("button").find(b => b.text() === "提交作答")!.trigger("click");
    await flushPromises();
    first.unmount();
    const next = await open();
    expect(next.text()).toContain("已恢复本标签页草稿");
    expect(next.getComponent(QuestionRenderer).props("modelValue")).toEqual([0]);
    await next.findAll("button").find(b => b.text() === "提交作答")!.trigger("click");
    await flushPromises();
    expect(Object.keys(sessionStorage).filter(k => k.startsWith("mbz.practice.draft."))).toHaveLength(0);
    next.unmount();
  });

  it("进入页面查询待提交状态，没有待交卷时不显示继续按钮", async () => {
    vi.mocked(practiceApi.pending).mockResolvedValueOnce({ hasPending: false });
    const wrapper = await page("practice");
    expect(practiceApi.pending).toHaveBeenCalledWith("student", "practice", "test-token");
    expect(wrapper.findAll("button").some(button => button.text().includes("继续未交卷"))).toBe(false);
    wrapper.unmount();
  });

  it("进入页面先停在选课，主动继续后接回正在生成的任务", async () => {
    vi.mocked(practiceApi.pendingPaper).mockResolvedValue({
      practiceId: "pr_pending", sessionType: "practice", totalScore: null, fullScore: 100,
      questions: [question]
    });
    const wrapper = await page("practice");
    await flushPromises();
    expect(practiceApi.pendingPaper).not.toHaveBeenCalled();
    expect(wrapper.findComponent(QuestionRenderer).exists()).toBe(false);
    await wrapper.findAll("button").find(button => button.text() === "继续未交卷练习")!.trigger("click");
    await flushPromises();
    expect(practiceApi.pendingPaper).toHaveBeenCalledWith("student", "practice", "test-token");
    expect(practiceApi.start).not.toHaveBeenCalled();
    expect(wrapper.findComponent(QuestionRenderer).exists()).toBe(true);
    wrapper.unmount();
  });

  it("已有未交卷时，主动继续才显示原卷且不重复发起", async () => {
    vi.mocked(practiceApi.current).mockResolvedValue({
      practiceId: "pr_resume", studentId: "student", sessionType: "practice", status: "in_progress",
      courseId: "course", videoIds: [videoId], totalScore: null, fullScore: 100,
      questions: [{ ...question, referenceAnswer: {}, explanation: "" }], answers: []
    });
    const wrapper = await page("practice");
    await flushPromises();
    expect(practiceApi.current).not.toHaveBeenCalled();
    expect(wrapper.findComponent(QuestionRenderer).exists()).toBe(false);
    await wrapper.findAll("button").find(button => button.text() === "继续未交卷练习")!.trigger("click");
    await flushPromises();
    expect(practiceApi.current).toHaveBeenCalledWith("student", "practice", "test-token");
    expect(wrapper.text()).toContain("作答 0 / 1 题");
    expect(practiceApi.start).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("考试使用非空摘要，跳过完成度筛选", async () => {
    const wrapper = await page("chapter_exam");
    await flushPromises();
    await wrapper.findAll("button").find(button => button.text() === "生成试卷")!.trigger("click");
    await flushPromises();
    expect(practiceApi.available).not.toHaveBeenCalled();
    expect(practiceApi.exam).toHaveBeenCalledWith(expect.objectContaining({
      chapterId: "chapter", videos: [{ videoId, title: "知识点", summary: "摘要" }]
    }), "test-token");
    wrapper.unmount();
  });

  it("未独立核题的练习仍可作答，但前端不显示核题提示", async () => {
    const questions = [{ ...question, reviewDegraded: true }];
    vi.mocked(practiceApi.pendingPaper).mockResolvedValueOnce({
      practiceId: "pr_1", sessionType: "practice", totalScore: null, fullScore: 100, questions
    });
    const wrapper = await page("practice");
    const press = async (label: string) => {
      await wrapper.findAll("button").find(button => button.text() === label)!.trigger("click");
      await flushPromises();
    };
    await press("继续未交卷练习");
    expect(wrapper.findComponent(QuestionRenderer).exists()).toBe(true);
    expect(wrapper.text()).not.toContain("未完成独立核题");
    wrapper.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    await press("提交作答");
    expect(wrapper.text()).not.toContain("部分题目只完成了程序校验");
    expect(wrapper.text()).not.toContain("未完成独立核题");
    wrapper.unmount();
  });

  it("多章考试只提交选中章节的非空摘要，空章禁用生成", async () => {
    const next = { ...source, videoId: "vid2", chapterId: "2038618714734256133", title: "排序", summary: "插入排序" };
    vi.mocked(practiceCatalog.materials).mockResolvedValueOnce([
      source, next, { ...source, videoId: "vid3", chapterId: "empty", summary: " " }
    ]);
    const wrapper = await page("chapter_exam");
    await flushPromises();
    const select = wrapper.getComponent(ElSelect);
    const start = wrapper.findAll("button").find(button => button.text() === "生成试卷")!;
    select.vm.$emit("update:modelValue", "empty");
    await flushPromises();
    expect(start.attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("该章节暂无可考内容");
    select.vm.$emit("update:modelValue", next.chapterId);
    await flushPromises();
    expect(wrapper.get(".material-list").text()).toBe("排序");
    await start.trigger("click");
    await flushPromises();
    expect(practiceApi.exam).toHaveBeenCalledWith(expect.objectContaining({
      chapterId: next.chapterId, videos: [{ videoId: next.videoId, title: "排序", summary: "插入排序" }]
    }), "test-token");
    wrapper.unmount();
  });

  it("发起考试遇到其他章节未交卷时不自动切卷", async () => {
    vi.mocked(practiceApi.exam).mockRejectedValueOnce(new ApiError(ErrorCode.CONFLICT, "其他章节未交卷", "trace"));
    const wrapper = await page("chapter_exam");
    await flushPromises();
    await wrapper.findAll("button").find(button => button.text() === "生成试卷")!.trigger("click");
    await flushPromises();
    expect(practiceApi.current).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("其他章节未交卷");
    wrapper.unmount();
  });

  it("考试记录按会话类型请求，并打开已提交的回顾", async () => {
    vi.mocked(practiceApi.history).mockResolvedValue({ total: 1, page: 1, pageSize: 10, items: [{
      practiceId: "pr_1", sessionType: "chapter_exam", status: "submitted", courseTitle: "回顾课程",
      totalScore: 100, fullScore: 100, correctCount: 1, questionCount: 1
    }] });
    vi.mocked(practiceApi.detail).mockResolvedValue({
      practiceId: "pr_1", sessionType: "chapter_exam", status: "submitted",
      studentId: "student", fullScore: 100, totalScore: 100, videoIds: [videoId],
      questions: [question], answers: [{ ...grade, answer: [0] }]
    });
    const wrapper = await page("chapter_exam");
    const tabs = wrapper.getComponent(ElTabs);
    tabs.vm.$emit("update:modelValue", "history");
    await flushPromises();
    expect(practiceApi.history).toHaveBeenCalledWith("student", "chapter_exam", 1, "test-token");
    expect(wrapper.text()).toContain("回顾课程");
    await wrapper.findAll("button").find(button => button.text() === "回顾")!.trigger("click");
    await flushPromises();
    expect(practiceApi.detail).toHaveBeenCalledWith("pr_1", "student", "test-token");
    wrapper.unmount();
  });

  it("历史列表加载失败后即使详情成功，关闭回顾仍然有重试入口", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/practice", component: { template: "<div />" } }]
    });
    await router.push("/practice?review=pr_1");
    vi.mocked(practiceApi.history)
      .mockRejectedValueOnce(new Error("加载历史失败"))
      .mockResolvedValueOnce({ total: 0, page: 1, pageSize: 10, items: [] });
    vi.mocked(practiceApi.detail).mockResolvedValueOnce({
      practiceId: "pr_1", sessionType: "practice", status: "submitted",
      studentId: "student", fullScore: 100, totalScore: 100, videoIds: [videoId],
      questions: [question], answers: [{ ...grade, answer: [0] }]
    });
    const wrapper = await page("practice", router);
    expect(wrapper.get(".review-score").text()).toContain("100 / 100");
    await wrapper.get(".review-dialog .el-dialog__headerbtn").trigger("click");
    await flushPromises();
    expect(wrapper.get(".records").text()).toContain("记录加载失败");
    await wrapper.get(".records .el-empty button").trigger("click");
    await flushPromises();
    expect(practiceApi.history).toHaveBeenCalledTimes(2);
    expect(wrapper.get(".records").text()).toContain("暂无已提交记录");
    wrapper.unmount();
  });

  it("未交卷的试卷不按错误答案显示在逐题回顾", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/practice", component: { template: "<div />" } }]
    });
    await router.push("/practice?review=pr_unfinished");
    vi.mocked(practiceApi.history).mockResolvedValueOnce({ total: 0, page: 1, pageSize: 10, items: [] });
    vi.mocked(practiceApi.detail).mockResolvedValueOnce({
      practiceId: "pr_unfinished", sessionType: "practice", status: "in_progress",
      studentId: "student", fullScore: 100, totalScore: null, videoIds: [videoId],
      questions: [question], answers: []
    });
    const wrapper = await page("practice", router);
    expect(wrapper.find(".review-score").exists()).toBe(false);
    expect(document.body.textContent).toContain("尚未交卷");
    expect(wrapper.get(".records").text()).toContain("暂无已提交记录");
    wrapper.unmount();
  });

  it("本地 admin 进入练习后直接加载测试课程，无需 token 或课程平台请求", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    usePortalStore(pinia).login("admin");
    const wrapper = mount(PracticeFlow, { props: { mode: "practice" }, global: { plugins: [pinia, ElementPlus] } });
    await flushPromises();
    expect(wrapper.text()).toContain("测试课程");
    expect(wrapper.find('input[aria-label="课程平台 token"]').exists()).toBe(false);
    expect(practiceApi.available).toHaveBeenCalledWith("9300001", "9300101", "");
    expect(practiceCatalog.session).not.toHaveBeenCalled();
    expect(practiceCatalog.materials).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});

it("继续任务时显示后台错误，不误报没有试卷", async () => {
  vi.mocked(practiceApi.pendingPaper).mockRejectedValueOnce(new Error("本次生成未通过审核"));
  const wrapper=await page("practice");
  await wrapper.findAll("button").find(b=>b.text()==="继续未交卷练习")!.trigger("click");
  await flushPromises();
  expect(document.body.textContent).toContain("本次生成未通过审核");
  expect(practiceApi.start).not.toHaveBeenCalled();
  wrapper.unmount();
});

describe("学习首页与回顾入口", () => {
  it("首页直接续答后交卷，返回选课时自动补齐原课程素材", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/practice", component: { template: "<div />" } }]
    });
    await router.push("/practice?resume=1");
    vi.mocked(practiceApi.current).mockResolvedValueOnce({
      practiceId: "pr_1", studentId: "student", sessionType: "practice", status: "in_progress",
      courseId: "course", videoIds: [videoId], totalScore: null, fullScore: 100,
      questions: [question], answers: []
    });
    const wrapper = await page("practice", router);
    expect(practiceCatalog.materials).not.toHaveBeenCalled();
    wrapper.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    await wrapper.get(".questions .primary-action").trigger("click");
    await flushPromises();
    await wrapper.get(".back-course").trigger("click");
    await flushPromises();
    expect(practiceCatalog.materials).toHaveBeenCalledExactlyOnceWith("course", "test-token");
    expect(wrapper.get(".video-list").text()).toContain("知识点");
    wrapper.unmount();
  });

  it("点击继续练习进入原卷，完成后只把题面带给助教，可精确返回原卷", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ["/practice", "/chat"].map(path => ({ path, component: { template: "<div />" } }))
    });
    await router.push("/practice?resume=1");
    vi.mocked(practiceApi.current).mockResolvedValueOnce({
      practiceId: "pr_1", studentId: "student", sessionType: "practice", status: "in_progress",
      courseId: "course", videoIds: [videoId], totalScore: null, fullScore: 100,
      questions: [question], answers: []
    });
    const wrapper = await page("practice", router);
    expect(practiceApi.start).not.toHaveBeenCalled();
    wrapper.getComponent(QuestionRenderer).vm.$emit("update:modelValue", [0]);
    await flushPromises();
    await wrapper.findAll("button").find(button => button.text() === "提交作答")!.trigger("click");
    await flushPromises();
    await wrapper.get(".ask-tutor").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/chat?tab=teaching");
    const teaching = useTeachingStore();
    expect(teaching.draft).toContain("A. 实际选项");
    expect(teaching.draft).not.toContain("参考解析");
    expect(router.resolve(teaching.source!.to).fullPath).toBe("/practice?review=pr_1&item=1");
    wrapper.unmount();
  });

  it("按试卷编号进入回顾时加载本人的记录和详情，不重复出题", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/exam", component: { template: "<div />" } }]
    });
    await router.push("/exam?review=pr_previous&item=1");
    vi.mocked(practiceApi.history).mockResolvedValueOnce({ items: [], page: 1, total: 0, pageSize: 10 });
    vi.mocked(practiceApi.detail).mockResolvedValueOnce({
      practiceId: "pr_previous", studentId: "student", sessionType: "chapter_exam", status: "submitted",
      courseId: "course", videoIds: [videoId], totalScore: 100, fullScore: 100,
      questions: [question], answers: [{ ...grade, answer: [0] }]
    });
    const wrapper = await page("chapter_exam", router);
    await flushPromises();
    expect(practiceApi.history).toHaveBeenCalledWith("student", "chapter_exam", 1, "test-token");
    expect(practiceApi.detail).toHaveBeenCalledWith("pr_previous", "student", "test-token");
    expect(practiceApi.exam).not.toHaveBeenCalled();
    expect(wrapper.get('[data-review-item="1"]').classes()).toContain("is-active");
    wrapper.unmount();
  });

  it("课程链接只预选已购项目，陌生 ID 不请求课件也不创建试卷", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/practice", component: { template: "<div />" } }]
    });
    await router.push("/practice?course=other-course");
    const wrapper = await page("practice", router);
    expect(document.body.textContent).toContain("没有找到这门已购课程");
    expect(practiceCatalog.materials).not.toHaveBeenCalled();
    expect(practiceApi.start).not.toHaveBeenCalled();
    await wrapper.get(".waiting button").trigger("click");
    await flushPromises();
    expect(practiceCatalog.materials).toHaveBeenCalledExactlyOnceWith("course", "test-token");
    expect(wrapper.get(".video-list").text()).toContain("知识点");
    wrapper.unmount();
  });
});
