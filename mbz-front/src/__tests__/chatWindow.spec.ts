import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ElementPlus from "element-plus";

import ChatWindow from "@/components/ChatWindow.vue";

describe("ChatWindow", () => {
  it("无消息时展示空态", () => {
    const wrapper = mount(ChatWindow, {
      props: { messages: [] },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find(".el-empty").exists()).toBe(true);
  });

  it("渲染消息流", () => {
    const wrapper = mount(ChatWindow, {
      props: {
        messages: [
          { id: "m1", role: "user", content: "想学 Go" },
          { id: "m2", role: "assistant", content: "推荐 Go 后端开发实战" }
        ]
      },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.text()).toContain("想学 Go");
    expect(wrapper.text()).toContain("推荐 Go 后端开发实战");
  });

  it("无消息时渲染 #empty 槽内容，不再退回内置空态", () => {
    const wrapper = mount(ChatWindow, {
      props: { messages: [] },
      slots: { empty: '<p class="my-empty">欢迎</p>' },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find(".my-empty").exists()).toBe(true);
    expect(wrapper.find(".el-empty").exists()).toBe(false);
  });

  it("消息流末尾渲染 #status 槽内容", () => {
    const wrapper = mount(ChatWindow, {
      props: { messages: [{ id: "m1", role: "user", content: "想学 Go" }] },
      slots: { status: '<p class="my-status">正在回复…</p>' },
      global: { plugins: [ElementPlus] }
    });
    expect(wrapper.find(".my-status").exists()).toBe(true);
  });

  it("空内容不触发 send", async () => {
    const wrapper = mount(ChatWindow, {
      props: { messages: [] },
      global: { plugins: [ElementPlus] }
    });
    await wrapper.find("textarea").setValue("   ");
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("send")).toBeUndefined();
  });
});
