import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createWebHistory, type Router } from "vue-router";

import ServiceWidget from "@/components/portal/ServiceWidget.vue";
import { openConsultPanel, resetConsultPanel } from "@/components/portal/consultPanel";

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }));

vi.mock("@/api/http", () => ({ post: postMock }));

/**
 * 门户官网营销助手：
 * - 入口按钮常驻右下角，点击后原地展开对话窗口，**不再跳到 /chat**；
 * - 消息流复用公共组件 ChatWindow，回复来自 POST /api/v1/sales/chat；
 * - 访客可用，不传 userId。
 */
async function mountWidget(): Promise<{ wrapper: VueWrapper; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      { path: "/chat", component: { template: "<div />" } }
    ]
  });
  await router.push("/");
  await router.isReady();
  const wrapper = mount(ServiceWidget, {
    global: { plugins: [ElementPlus, router, pinia] }
  });
  return { wrapper, router };
}

/**
 * 面板是否展开。
 * 面板用 v-show 控制显隐，这里直接看行内 display，
 * 不依赖 jsdom 的 getComputedStyle（对游离节点会给出与行内样式不一致的结果）。
 */
function panelShown(wrapper: VueWrapper): boolean {
  const panel = wrapper.find(".service-panel");
  return panel.exists() && (panel.element as HTMLElement).style.display !== "none";
}

function reply(text: string): Record<string, unknown> {
  return { reply: text, intent: "course_intro", courses: [], leadCaptured: false };
}

describe("ServiceWidget（门户营销助手）", () => {
  beforeEach(() => {
    postMock.mockReset();
    resetConsultPanel();
  });

  it("默认收起，只露出咨询入口", async () => {
    const { wrapper } = await mountWidget();
    expect(wrapper.find(".service-entry").exists()).toBe(true);
    expect(wrapper.find(".service-entry").attributes("aria-expanded")).toBe("false");
    expect(panelShown(wrapper)).toBe(false);
  });

  it("点击入口原地展开对话窗口，不跳转页面", async () => {
    const { wrapper, router } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await flushPromises();
    expect(panelShown(wrapper)).toBe(true);
    expect(wrapper.find(".service-entry").attributes("aria-expanded")).toBe("true");
    expect(wrapper.find(".chat-window").exists()).toBe(true);
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("首页咨询入口调用 openConsultPanel 也能原地展开", async () => {
    const { wrapper, router } = await mountWidget();
    openConsultPanel();
    await flushPromises();
    expect(panelShown(wrapper)).toBe(true);
    expect(wrapper.find(".chat-window").exists()).toBe(true);
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("发送消息调用售前咨询接口并展示回复", async () => {
    postMock.mockResolvedValue(reply("推荐 Go 后端开发实战"));
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await wrapper.find("textarea").setValue("我想学后端");
    await wrapper.find(".chat-window__input button").trigger("click");
    await flushPromises();

    expect(postMock).toHaveBeenCalledTimes(1);
    const [path, payload] = postMock.mock.calls[0];
    expect(path).toBe("/sales/chat");
    expect(payload.message).toBe("我想学后端");
    expect(payload.conversationId).toMatch(/^conv_[0-9a-f]{12}$/);
    expect(payload.userId).toBeUndefined();
    expect(wrapper.text()).toContain("我想学后端");
    expect(wrapper.text()).toContain("推荐 Go 后端开发实战");
  });

  it("点开场问题直接发问", async () => {
    postMock.mockResolvedValue(reply("适合零基础"));
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await wrapper.findAll(".service-panel__starter")[0].trigger("click");
    await flushPromises();
    expect(postMock.mock.calls[0][1].message).toBe("零基础能学吗");
    expect(wrapper.text()).toContain("适合零基础");
  });

  it("空态把开场问题放进欢迎语，有消息后不再展示", async () => {
    postMock.mockResolvedValue(reply("适合零基础"));
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    expect(wrapper.find(".service-welcome").exists()).toBe(true);
    expect(wrapper.findAll(".service-panel__starter")).toHaveLength(3);

    await wrapper.findAll(".service-panel__starter")[0].trigger("click");
    await flushPromises();
    expect(wrapper.find(".service-welcome").exists()).toBe(false);
    expect(wrapper.findAll(".service-panel__starter")).toHaveLength(0);
  });

  it("发送中在消息流末尾展示正在回复，收到回复后消失", async () => {
    let resolveReply: (value: Record<string, unknown>) => void = () => {};
    postMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveReply = resolve;
      })
    );
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await wrapper.findAll(".service-panel__starter")[0].trigger("click");
    await flushPromises();

    expect(wrapper.find(".service-panel__note").text()).toContain("正在回复");
    resolveReply(reply("适合零基础"));
    await flushPromises();
    expect(wrapper.find(".service-panel__note").exists()).toBe(false);
    expect(wrapper.text()).toContain("适合零基础");
  });

  it("请求失败时给出重试入口，重试成功后展示回复", async () => {
    postMock.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(reply("报名后填写报到信息"));
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await wrapper.find("textarea").setValue("怎么报名");
    await wrapper.find(".chat-window__input button").trigger("click");
    await flushPromises();

    expect(wrapper.find(".service-panel__note--error").exists()).toBe(true);
    expect(wrapper.text()).toContain("怎么报名");

    await wrapper.find(".service-panel__note--error .service-panel__link").trigger("click");
    await flushPromises();

    expect(postMock).toHaveBeenCalledTimes(2);
    expect(wrapper.find(".service-panel__note--error").exists()).toBe(false);
    expect(wrapper.text()).toContain("报名后填写报到信息");
    // 重试不重复追加用户消息
    expect(wrapper.findAll(".chat-window__item--user")).toHaveLength(1);
  });

  it("关闭后重开保留对话，新对话清空消息流", async () => {
    postMock.mockResolvedValue(reply("推荐 Go 后端开发实战"));
    const { wrapper } = await mountWidget();
    await wrapper.find(".service-entry").trigger("click");
    await wrapper.find("textarea").setValue("我想学后端");
    await wrapper.find(".chat-window__input button").trigger("click");
    await flushPromises();

    await wrapper.find(".service-entry").trigger("click");
    expect(panelShown(wrapper)).toBe(false);
    await wrapper.find(".service-entry").trigger("click");
    expect(panelShown(wrapper)).toBe(true);
    expect(wrapper.text()).toContain("推荐 Go 后端开发实战");

    await wrapper.find(".service-panel__head .service-panel__link").trigger("click");
    expect(wrapper.findAll(".chat-window__item")).toHaveLength(0);
  });
});
