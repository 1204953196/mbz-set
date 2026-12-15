import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ElementPlus from "element-plus";
import { createMemoryHistory, createRouter } from "vue-router";
import {
  listTeachingConversations, listTeachingMessages, sendTeachingAsk,
  type TeachingConversationSummary, type TeachingMessagePage
} from "@/api/teaching";
import { useSessionStore } from "@/stores/useSession";
import { useTeachingStore } from "@/stores/teaching";
import { usePortalStore } from "@/stores/portal";
import TeachingChatPanel from "@/views/chat/TeachingChatPanel.vue";

vi.mock("@/api/teaching", () => ({
  sendTeachingAsk: vi.fn(), listTeachingConversations: vi.fn(), listTeachingMessages: vi.fn()
}));

const studentId = "2130590644638494722";
function summary(id: number): TeachingConversationSummary {
  return {
    conversationId: "conv_" + id, messageCount: 2, studentId,
    firstQuestion: "第 " + id + " 次提问", startedAt: null, lastMessageAt: null
  };
}

const oldPage: TeachingMessagePage = {
  items: [{
    conversationId: "conv_1", messageId: "m1", role: "user", message: "之前的问题",
    sources: null, createdAt: null
  }],
  total: 1, page: 1, pageSize: 100
};

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  setActivePinia(createPinia());
  usePortalStore().login("学员", "course-ticket");
  useSessionStore().setStudentId(studentId);
});

async function openHistory() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", alias: "/practice", component: { template: "<main />" } }]
  });
  await router.push("/");
  const wrapper = mount(TeachingChatPanel, { global: {
    plugins: [router, ElementPlus],
    stubs: {
      ElDrawer: {
        props: ["modelValue"], emits: ["close"],
        template: `<aside v-if="modelValue"><button class="close" @click="$emit('close')" /><slot /></aside>`
      }
    }
  } });
  await wrapper.get(".conversation-actions .text-link").trigger("click");
  await flushPromises();
  return wrapper;
}

describe("答疑历史与续聊", () => {
  it("首问的手机号码脱敏，历史超过 50 条时可查看更早的会话", async () => {
    const items = Array.from({ length: 50 }, (_, index) => summary(index + 1));
    items[0].firstQuestion = "示例手机号 13800000000";
    vi.mocked(listTeachingConversations)
      .mockResolvedValueOnce({ items, total: 51, page: 1, pageSize: 50 })
      .mockResolvedValueOnce({ items: [summary(51)], total: 51, page: 2, pageSize: 50 });
    const wrapper = await openHistory();
    expect(wrapper.text()).toContain("138****0000");
    expect(wrapper.html()).not.toContain("13800000000");
    await wrapper.get(".history-more").trigger("click");
    await flushPromises();
    expect(listTeachingConversations).toHaveBeenLastCalledWith({ studentId, page: 2, pageSize: 50 });
    expect(wrapper.findAll(".history-item")).toHaveLength(51);
    expect(wrapper.text()).toContain("第 51 次提问");
    expect(wrapper.find(".history-more").exists()).toBe(false);
    wrapper.unmount();
  });

  it("取消历史加载后仍可继续当前会话，迟到的记录不能覆盖新题面", async () => {
    let finish!: (data: TeachingMessagePage) => void;
    vi.mocked(listTeachingConversations).mockResolvedValueOnce({
      items: [summary(1)], total: 1, page: 1, pageSize: 50
    });
    vi.mocked(listTeachingMessages).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const store = useTeachingStore();
    const wrapper = await openHistory();
    await wrapper.get(".history-item").trigger("click");
    await flushPromises();
    expect(store.restoring).toBe(true);
    await wrapper.get("aside .close").trigger("click");
    expect(store.restoring).toBe(false);
    store.prepare("请讲讲错题", "返回练习", "/practice");
    finish(oldPage);
    await flushPromises();
    expect(useSessionStore().conversationId).toBe("");
    expect(store.draft).toBe("请讲讲错题");
    expect(store.source?.label).toBe("返回练习");
    expect(store.messages).toEqual([]);
    wrapper.unmount();
  });

  it("重试旧请求不清空尚未发送的新问题", async () => {
    vi.mocked(sendTeachingAsk).mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ answer: "原问题的答案", sources: [], answered: true });
    const store = useTeachingStore();
    await store.ask("第一题");
    store.draft = "第二题，还没写完";
    await store.retry();
    expect(store.draft).toBe("第二题，还没写完");
    expect(store.messages.map(item => item.content)).toEqual(["第一题", "原问题的答案"]);
  });
});
