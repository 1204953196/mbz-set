import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import { fetchMemberInfo, fetchMyCourseList, readCourseItem } from "@/api/mbzEdu";
import { analyticsApi } from "@/api/analytics";
import { practiceApi } from "@/api/practice";
import {
  listTeachingConversations, listTeachingMessages, sendTeachingAsk, type TeachingMessagePage
} from "@/api/teaching";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import { useTeachingStore } from "@/stores/teaching";
import ChatReply from "@/components/ChatReply.vue";
import WorkspaceHomeView from "@/views/workspace/WorkspaceHomeView.vue";
import TeachingChatPanel from "@/views/chat/TeachingChatPanel.vue";
import { tutorQuestion } from "@/views/practice/practiceReview";
import type { TeachingAskResponse } from "@/types";

vi.mock("@/api/teaching", () => ({
  sendTeachingAsk: vi.fn(), listTeachingConversations: vi.fn(), listTeachingMessages: vi.fn()
}));
vi.mock("@/api/mbzEdu", async importOriginal => ({
  ...await importOriginal<typeof import("@/api/mbzEdu")>(),
  fetchMemberInfo: vi.fn(),
  fetchMyCourseList: vi.fn()
}));
vi.mock("@/api/analytics", () => ({ analyticsApi: { student: vi.fn() } }));
vi.mock("@/api/practice", () => ({ practiceApi: { pending: vi.fn(), history: vi.fn() } }));

const id = "2130590644638494722";
const courseId = "1947866074820304898";
const reply = { answer: "注意力层的作用", sources: [], answered: true };
const board = {
  profile: {
    studentId: id, courseCount: 1, completedVideoCount: 2, totalVideoCount: 3,
    overallAccuracy: 0.5, subjectiveAvgScore: null, lastActiveAt: null
  },
  sample: {
    totalAnswers: 2, correctAnswers: 1, practiceAnswers: 2, practiceCorrect: 1, practiceAccuracy: 0.5,
    examAnswers: 0, examCorrect: 0, examAccuracy: null
  },
  trend: [],
  weakPoints: [{
    chapterId: "chapter", chapterTitle: "Transformer", accuracy: 0.5, reason: "复习位置编码",
    answerCount: 2, correctCount: 1, recentAccuracy: 0.5, recentCount: 2, topics: ["位置编码"], typeStats: []
  }]
};

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  setActivePinia(createPinia());
  usePortalStore().login("学员甲", "ticket-a");
  vi.mocked(fetchMemberInfo).mockResolvedValue({ id });
  vi.mocked(fetchMyCourseList).mockResolvedValue({
    total: 1, current: 1, pages: 1, size: 3,
    items: [readCourseItem({ id: courseId, title: "Transformer 热身赛" })!]
  });
  vi.mocked(sendTeachingAsk).mockResolvedValue(reply);
  vi.mocked(analyticsApi.student).mockResolvedValue(board);
  vi.mocked(practiceApi.pending).mockResolvedValue({ hasPending: false });
  vi.mocked(practiceApi.history).mockImplementation(async (_student, sessionType) => ({
    total: 1, page: 1, pageSize: 10, items: [{
      practiceId: sessionType + "-id", status: "submitted", sessionType, correctCount: 1,
      questionCount: 2, fullScore: 100, totalScore: 50, courseTitle: "Transformer",
      submittedAt: sessionType === "practice" ? "2026-12-10T00:00:00Z" : "2026-12-11T00:00:00Z"
    }]
  }));
});

async function routeTo(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ["/home", "/courses", "/my-courses", "/practice", "/exam", "/analytics", "/chat"]
      .map(path => ({ path, component: { template: "<div />" } }))
  });
  await router.push(path);
  await router.isReady();
  return router;
}

async function home() {
  const router = await routeTo("/home");
  const wrapper = mount(WorkspaceHomeView, { global: { plugins: [router, ElementPlus] } });
  await flushPromises();
  return { wrapper, router };
}

describe("学习首页", () => {
  it("待交卷查询较慢时最近作答可先显示，查询失败时保留历史并独立重试", async () => {
    let rejectPending!: (reason: Error) => void;
    vi.mocked(practiceApi.pending).mockReturnValueOnce(new Promise((_, reject) => { rejectPending = reject; }));
    const { wrapper } = await home();
    expect(wrapper.findAll(".record")).toHaveLength(2);
    expect(wrapper.find(".records .el-skeleton").exists()).toBe(false);
    rejectPending(new Error("offline"));
    await flushPromises();
    expect(wrapper.get(".records").text()).not.toContain("部分记录暂时无法读取");
    expect(wrapper.text()).toContain("未交卷");
    vi.mocked(practiceApi.pending).mockResolvedValueOnce({ hasPending: true });
    await wrapper.get(".pending-warning button").trigger("click");
    await flushPromises();
    expect(wrapper.get(".resume .action").attributes("href")).toBe("/practice?resume=1");
    expect(practiceApi.history).toHaveBeenCalledTimes(2);
    expect(analyticsApi.student).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("切换账号后清理旧课程、作答和问题，不接纳迟到的课程列表", async () => {
    let finish!: (result: Awaited<ReturnType<typeof fetchMyCourseList>>) => void;
    vi.mocked(fetchMyCourseList).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { wrapper } = await home();
    await wrapper.get("textarea").setValue("原学员的疑问");
    vi.mocked(fetchMemberInfo).mockResolvedValueOnce({ id: "new" });
    vi.mocked(fetchMyCourseList).mockResolvedValueOnce({ total: 0, items: [], current: 1, pages: 0, size: 3 });
    vi.mocked(practiceApi.history).mockResolvedValue({ total: 0, items: [], page: 1, pageSize: 10 });
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({ ...board, profile: { ...board.profile, studentId: "new" }, weakPoints: [] });
    usePortalStore().login("学员乙", "ticket-b");
    await flushPromises();
    finish({ current: 1, pages: 1, total: 1, size: 3, items: [readCourseItem({ id: courseId, title: "原学员课程" })!] });
    await flushPromises();
    expect(wrapper.text()).not.toContain("原学员课程");
    expect(wrapper.get("textarea").element.value).toBe("");
    expect(wrapper.find(".record").exists()).toBe(false);
    expect(analyticsApi.student).toHaveBeenLastCalledWith("new", "ticket-b");
    wrapper.unmount();
  });

  it("学情读取失败后可单独重试，不重发课程和历史查询", async () => {
    vi.mocked(analyticsApi.student).mockRejectedValueOnce(new Error("offline"));
    const { wrapper } = await home();
    await wrapper.get(".overview .empty button").trigger("click");
    await flushPromises();
    expect(wrapper.get(".overview").text()).toContain("50%");
    expect(analyticsApi.student).toHaveBeenCalledTimes(2);
    expect(practiceApi.history).toHaveBeenCalledTimes(2);
    expect(fetchMyCourseList).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("同时有未交卷和待复习内容时，优先提供两个续答入口", async () => {
    vi.mocked(practiceApi.pending).mockResolvedValue({ hasPending: true });
    const { wrapper } = await home();
    expect(fetchMemberInfo).toHaveBeenCalledWith("ticket-a");
    expect(analyticsApi.student).toHaveBeenCalledWith(id, "ticket-a");
    expect(practiceApi.pending).toHaveBeenCalledWith(id, "chapter_exam", "ticket-a");
    expect(wrapper.findAll(".resume a").map(a => a.attributes("href"))).toEqual(["/practice?resume=1", "/exam?resume=1"]);
    expect(wrapper.get(".course a.action").attributes("href")).toBe("/practice?course=" + courseId);
    wrapper.unmount();
  });

  it("已交卷则建议复习，最近记录按时间混排，链接区分练习与考试", async () => {
    const { wrapper, router } = await home();
    expect(wrapper.get(".resume .action").attributes("href")).toBe("/analytics");
    expect(wrapper.get(".resume").text()).toContain("累计答对 1 / 2");
    expect(wrapper.findAll(".record").map(a => a.attributes("href"))).toEqual([
      "/exam?review=chapter_exam-id", "/practice?review=practice-id"
    ]);
    await wrapper.get(".weak button").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/chat?tab=teaching");
    expect(useTeachingStore().draft).toContain("位置编码");
    expect(sendTeachingAsk).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("学情和部分记录出错时仍可从已购课程去练习", async () => {
    vi.mocked(analyticsApi.student).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(practiceApi.history).mockRejectedValueOnce(new Error("offline"));
    const { wrapper } = await home();
    expect(wrapper.get(".resume .action").attributes("href")).toBe("/practice?course=" + courseId);
    expect(wrapper.findAll(".record")).toHaveLength(1);
    expect(wrapper.text()).toContain("部分记录暂时无法读取");
    wrapper.unmount();
  });

  it("首次登录没有课程或学习记录时显示找课入口", async () => {
    vi.mocked(analyticsApi.student).mockResolvedValueOnce({ ...board, weakPoints: [] });
    vi.mocked(practiceApi.history).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10 });
    vi.mocked(fetchMyCourseList).mockResolvedValueOnce({ total: 0, items: [], current: 1, pages: 0, size: 3 });
    const { wrapper } = await home();
    expect(wrapper.get(".resume .action").attributes("href")).toBe("/courses");
    expect(wrapper.text()).toContain("还没有已购课程");
    wrapper.unmount();
  });
});

describe("学习身份与答疑衔接", () => {
  const historyPage: TeachingMessagePage = {
    items: [{
      conversationId: "conv_old", messageId: "m1", message: "之前的问题",
      role: "user", sources: null, createdAt: null
    }],
    page: 1, pageSize: 100, total: 1
  };

  it("从答疑页打开本人历史并续聊，后续提问沿用所选会话编号", async () => {
    const summary = {
      conversationId: "conv_old", studentId: id, messageCount: 1,
      firstQuestion: "之前的问题", startedAt: null, lastMessageAt: null
    };
    vi.mocked(listTeachingConversations).mockResolvedValueOnce({
      items: [summary], total: 1, page: 1, pageSize: 50
    });
    vi.mocked(listTeachingMessages).mockResolvedValueOnce(historyPage);
    const router = await routeTo("/chat?tab=teaching");
    const wrapper = mount(TeachingChatPanel, { global: { plugins: [router, ElementPlus], stubs: {
      ElDrawer: { props: ["modelValue"], template: '<aside v-if="modelValue"><slot /></aside>' }
    } } });
    await wrapper.get(".conversation-actions .text-link").trigger("click");
    await flushPromises();
    expect(listTeachingConversations).toHaveBeenCalledWith({ studentId: id, page: 1, pageSize: 50 });
    await wrapper.get(".history-item").trigger("click");
    await flushPromises();
    expect(listTeachingMessages).toHaveBeenCalledWith("conv_old", { studentId: id, page: 1, pageSize: 100 });
    expect(wrapper.get(".chat-window__body").text()).toContain("之前的问题");
    expect(sendTeachingAsk).not.toHaveBeenCalled();
    await useTeachingStore().ask("再举一个例子");
    expect(sendTeachingAsk).toHaveBeenCalledWith({ studentId: id, conversationId: "conv_old", message: "再举一个例子" });
    wrapper.unmount();
  });

  it("历史请求失败保留草稿，换账号后忽略旧学员迟到的历史消息", async () => {
    const teaching = useTeachingStore();
    teaching.prepare("未发出的题目", "返回练习", "/practice");
    vi.mocked(listTeachingMessages).mockRejectedValueOnce(new Error("offline"));
    expect(await teaching.loadMessages("conv_old")).toBe(false);
    expect(teaching.draft).toBe("未发出的题目");
    expect(teaching.conversationsError).toBeTruthy();
    let finish!: (page: TeachingMessagePage) => void;
    vi.mocked(listTeachingMessages).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const restoring = teaching.loadMessages("conv_old");
    await flushPromises();
    usePortalStore().login("学员乙", "ticket-b");
    finish(historyPage);
    expect(await restoring).toBe(false);
    expect(teaching.messages).toEqual([]);
    expect(teaching.draft).toBe("");
    expect(useSessionStore().conversationId).toBe("");
  });

  it("并发读取共享身份请求，登出后丢弃先前的资料", async () => {
    let resolve!: (value: { id: string }) => void;
    vi.mocked(fetchMemberInfo).mockReturnValueOnce(new Promise(r => { resolve = r; }));
    const session = useSessionStore();
    const results = Promise.allSettled([session.ensureStudent(), session.ensureStudent()]);
    expect(fetchMemberInfo).toHaveBeenCalledTimes(1);
    usePortalStore().logout();
    resolve({ id });
    expect((await results).every(item => item.status === "rejected")).toBe(true);
    expect(session.studentId).toBe("");
  });

  it("切换学员时清空问题、历史与返回链接，迟到的回答不会进入新会话", async () => {
    let finish!: (value: TeachingAskResponse) => void;
    vi.mocked(sendTeachingAsk).mockReturnValueOnce(new Promise(r => { finish = r; }));
    const teaching = useTeachingStore();
    const portal = usePortalStore();
    const first = teaching.ask("旧问题");
    await flushPromises();
    teaching.prepare("待问问题", "返回练习回顾", "/practice?review=old");
    const a = vi.mocked(sendTeachingAsk).mock.calls[0][0];
    expect(a.studentId).toBe(id);
    portal.logout();
    expect(teaching.messages).toEqual([]);
    expect(teaching.draft).toBe("");
    expect(teaching.source).toBeUndefined();
    portal.login("学员乙", "ticket-b");
    vi.mocked(fetchMemberInfo).mockResolvedValueOnce({ id: "2130590644638494723" });
    await teaching.ask("新问题");
    const b = vi.mocked(sendTeachingAsk).mock.calls[1][0];
    expect(b.studentId).toBe("2130590644638494723");
    expect(b.conversationId).not.toBe(a.conversationId);
    finish({ ...reply, answer: "旧回复" });
    await first;
    expect(teaching.messages.map(m => m.content)).toEqual(["新问题", reply.answer]);
  });

  it("无法确认身份时不发送，重试成功只出现一次问题", async () => {
    vi.mocked(fetchMemberInfo).mockResolvedValueOnce(null);
    const teaching = useTeachingStore();
    await teaching.ask("请解释一下位置编码");
    expect(sendTeachingAsk).not.toHaveBeenCalled();
    expect(teaching.error).toContain("学员身份");
    await teaching.retry();
    expect(sendTeachingAsk).toHaveBeenCalledTimes(1);
    expect(teaching.messages).toHaveLength(2);
    expect(teaching.error).toBe("");
  });

  it("从回顾带入可编辑的题面，不含答案和评分，返回链接只包含试卷编号", async () => {
    const content = tutorQuestion({
      questionId: "q1", questionType: "multi_choice", stem: "选择输出", scenario: "测试场景",
      code: "print(1)", options: [{ label: "A", text: "输出 1" }],
      referenceAnswer: { indexes: [0] }, explanation: "内部解析"
    });
    expect(content).toContain("测试场景\n选择输出\nprint(1)\nA. 输出 1");
    expect(content).not.toMatch(/内部解析|indexes|q1/);
    const teaching = useTeachingStore();
    teaching.prepare(content, "返回练习回顾", { path: "/practice", query: { review: "pr1" } });
    const router = await routeTo("/chat?tab=teaching");
    const wrapper = mount(TeachingChatPanel, { global: { plugins: [router, ElementPlus] } });
    expect(wrapper.get("textarea").element.value).toBe(content);
    expect(wrapper.get(".heading a").attributes("href")).toBe("/practice?review=pr1");
    await wrapper.get("textarea").setValue("另一个问题");
    expect(teaching.draft).toBe("另一个问题");
    await wrapper.get("textarea").trigger("keydown", { key: "Enter", ctrlKey: true, isComposing: true });
    expect(sendTeachingAsk).not.toHaveBeenCalled();
    await wrapper.get("textarea").trigger("keydown", { key: "Enter", ctrlKey: true });
    await flushPromises();
    expect(sendTeachingAsk).toHaveBeenCalledWith(expect.objectContaining({ message: "另一个问题" }));
    expect(teaching.draft).toBe("");
    wrapper.unmount();
  });

  it("代码保留缩进，说明支持行内代码和重点，返回的 HTML 始终按纯文本显示", () => {
    const content = [
      "**核心概念** 看这里的 `a`。", "```js", "  const a = '<img src=bad>';", "```", "继续练习"
    ].join("\n");
    const wrapper = mount(ChatReply, { props: { content } });
    expect(wrapper.get("strong").text()).toBe("核心概念");
    expect(wrapper.get(".reply-text code").text()).toBe("a");
    expect(wrapper.get("pre code").element.textContent).toBe("  const a = '<img src=bad>';");
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.text()).toContain("继续练习");
    wrapper.unmount();
  });
});
