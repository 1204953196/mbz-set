import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createMemoryHistory, createRouter } from "vue-router";

import ChatPage from "@/views/chat/ChatPage.vue";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import { clearSessionAccount } from "@/utils/portalSession";
import { listTeachingConversations } from "@/api/teaching";

/**
 * 答疑页学员身份回归测试。
 *
 * 历史缺陷：登录只写了账号名与 token，跨域会话的 studentId 只有学情页会补；
 * 直接进答疑页提问时请求体 studentId 为空，后端按游客拒绝（400，
 * "学生 ID 不能为空，游客不能调用答疑接口"）。
 * 这里钉住：登录态只有 token、会话里还没有学员 ID 时，答疑页挂载要先补取
 * 会员 ID 再拉历史会话，并把它写进跨域会话。
 */
vi.mock("@/api/mbzEdu", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/mbzEdu")>();
  return {
    ...actual,
    fetchMemberInfo: vi.fn(async () => ({ id: "2130590644638494722", nickname: "小明" }))
  };
});

vi.mock("@/api/teaching", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/teaching")>();
  return {
    ...actual,
    listTeachingConversations: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 50 })),
    listTeachingMessages: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 100 }))
  };
});

const listConversationsMock = vi.mocked(listTeachingConversations);

beforeEach(() => {
  clearSessionAccount();
  listConversationsMock.mockClear();
});

describe("答疑页学员身份", () => {
  it("会话里缺 studentId 时先按 token 补取会员 ID，再用它拉历史会话", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    // 模拟旧版本登录 / 会员资料当时没取到：已登录，但 studentId 还空着
    usePortalStore().login("小明", "token-xyz");

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/chat", component: ChatPage },
        { path: "/login", component: { template: "<div />" } }
      ]
    });
    await router.push("/chat");
    await router.isReady();

    const wrapper = mount(ChatPage, { global: { plugins: [ElementPlus, router, pinia] } });
    await flushPromises();

    expect(useSessionStore().studentId).toBe("2130590644638494722");
    expect(listConversationsMock).toHaveBeenCalledWith({
      studentId: "2130590644638494722",
      page: 1,
      pageSize: 50
    });
    wrapper.unmount();
  });
});
