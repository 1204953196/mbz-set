import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus, { ElCheckboxGroup, ElTabs } from "element-plus";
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
    current: vi.fn(), pendingPaper: vi.fn(), detail: vi.fn()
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
  vi.clearAllMocks();
  vi.mocked(practiceApi.current).mockResolvedValue(null);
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

async function page(mode: "practice" | "chapter_exam") {
  const pinia = createPinia();
  setActivePinia(pinia);
  usePortalStore(pinia).login("tester");
  const store = usePracticeStore(pinia);
  vi.mocked(practiceCatalog.session).mockResolvedValue("student");
  vi.mocked(practiceCatalog.courses).mockResolvedValue([{ id: "course", title: "测试课程" }]);
  await store.connect("test-token");
  return mount(PracticeFlow, { props: { mode }, global: { plugins: [pinia, ElementPlus] } });
}

describe("练习与考试", () => {
  it("从页面登录真实课程并用同一会话读取已购课程", async () => {
    const pinia = createPinia();
    usePortalStore(pinia).login("tester");
    vi.mocked(practiceCatalog.login).mockResolvedValue("course-session");
    vi.mocked(practiceCatalog.session).mockResolvedValue("real-student");
    vi.mocked(practiceCatalog.courses).mockResolvedValue([{ id: "course", title: "Transformer 热身赛" }]);
    const wrapper = mount(PracticeFlow, { props: { mode: "practice" }, global: { plugins: [pinia, ElementPlus] } });
    await wrapper.get('input[aria-label="课程平台手机号"]').setValue("test-mobile");
    await wrapper.get('input[aria-label="课程平台密码"]').setValue("test-password");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(practiceCatalog.login).toHaveBeenCalledTimes(1);
    expect(practiceCatalog.courses).toHaveBeenCalledWith("course-session");
    expect(wrapper.get(".course-card").text()).toContain("Transformer 热身赛");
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
    await wrapper.get(".course-card").trigger("click");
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
    await wrapper.get(".course-card").trigger("click");
    await flushPromises();
    await wrapper.findAll("button").find(button => button.text() === "生成试卷")!.trigger("click");
    await flushPromises();
    expect(practiceApi.available).not.toHaveBeenCalled();
    expect(practiceApi.exam).toHaveBeenCalledWith(expect.objectContaining({
      chapterId: "chapter", videos: [{ videoId, title: "知识点", summary: "摘要" }]
    }), "test-token");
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
