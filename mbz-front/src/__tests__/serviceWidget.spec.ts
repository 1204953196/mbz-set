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

  it("收起后重开保留对话，新对话清空消息流", async () => {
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

  it.each(["resolve", "reject"])("新对话隔离尚未结束的旧请求，旧请求 %s", async outcome => {
    let finish!: () => void;
    postMock.mockImplementationOnce(() => new Promise((resolve, reject) => {
      finish = () => outcome === "resolve" ? resolve(reply("上一轮回复")) : reject(new Error("timeout"));
    })).mockResolvedValue(reply("这轮回复"));
    const { wrapper } = await mountWidget();
    openConsultPanel("关于第一门课");
    await flushPromises();
    await wrapper.get(".chat-window__input button").trigger("click");
    await wrapper.get(".service-panel__head .service-panel__link").trigger("click");
    await wrapper.get("textarea").setValue("新的问题");
    await wrapper.get(".chat-window__input button").trigger("click");
    await flushPromises();
    finish();
    await flushPromises();
    expect(wrapper.text()).toContain("这轮回复");
    expect(wrapper.text()).not.toContain("上一轮回复");
    expect(wrapper.find(".service-panel__note--error").exists()).toBe(false);
    expect(postMock.mock.calls[0][1].conversationId).not.toBe(postMock.mock.calls[1][1].conversationId);
    wrapper.unmount();
  });

  it("同轮复用会话，结束咨询后清空消息、草稿和会话标识", async () => {
    const { wrapper } = await mountWidget();
    postMock.mockResolvedValue(reply("收到"));
    openConsultPanel();
    await flushPromises();
    async function send(text: string) {
      await wrapper.get("textarea").setValue(text);
      await wrapper.get(".chat-window__input button").trigger("click");
      await flushPromises();
    }
    await send("后端方向");
    await send("Java");
    await wrapper.get("textarea").setValue("未发出");
    await wrapper.get('[aria-label="结束咨询"]').trigger("click");
    expect(panelShown(wrapper)).toBe(false);
    openConsultPanel();
    await flushPromises();
    expect(wrapper.get("textarea").element.value).toBe("");
    expect(wrapper.find(".chat-window__item").exists()).toBe(false);
    await send("从头开始");
    const ids = postMock.mock.calls.map(([,payload]) => payload.conversationId);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[1]).not.toBe(ids[2]);
    wrapper.unmount();
  });

  it("按客服返回的分类和方向选课，可改选、看详情并保留同一会话", async () => {
    const { wrapper } = await mountWidget();
    const subject = { subjectName: "人工智能" };
    const menu = { ...reply("您想学哪类课程？\n- 人工智能\n- 前端开发"), intent: "direction_guide" };
    const ai = { ...menu, subject, reply: "看看这些方向。\n- 大模型应用开发岗\n- 大模型算法开发岗\n- 大模型公共知识" };
    const course = { courseId: "1", courseName: "第五模块: Transformer热身赛", durationMinutes: 88 };
    const result = { ...reply("为您推荐这门。"), courses: [course], subject };
    postMock.mockResolvedValueOnce(menu).mockResolvedValueOnce(ai).mockResolvedValueOnce(result)
      .mockResolvedValueOnce({ ...result, reply: "介绍自注意力机制。" }).mockResolvedValueOnce(ai)
      .mockResolvedValueOnce(menu);
    openConsultPanel();
    await flushPromises();
    async function choose(label: string) {
      const button = wrapper.findAll("button").filter(el => el.text() === label).at(-1)!;
      await button.trigger("click");
      await flushPromises();
    }
    await choose("帮我推荐课程");
    expect(wrapper.findAll(".directions button").map(el => el.text())).toEqual(["人工智能", "前端开发"]);
    await choose("人工智能");
    expect(wrapper.get('[aria-label="选择学习方向"]').text()).toContain("大模型公共知识");
    expect(wrapper.find("details").exists()).toBe(false);
    await choose("大模型算法开发岗");
    expect(wrapper.get("summary").text()).toContain("1 小时 28 分钟");
    await choose("了解课程");
    expect(wrapper.text()).toContain("介绍自注意力机制");
    await choose("换个方向");
    await choose("换个分类");
    expect(postMock.mock.calls.map(([,body]) => body.message)).toEqual([
      "帮我推荐课程", "人工智能", "大模型算法开发岗", "请介绍一下《第五模块: Transformer热身赛》", "人工智能", "换个分类"
    ]);
    expect(new Set(postMock.mock.calls.map(([,body]) => body.conversationId)).size).toBe(1);
    await choose("新对话");
    expect(wrapper.find(".directions").exists()).toBe(false);
    expect(wrapper.find(".options").exists()).toBe(false);
    wrapper.unmount();
  });

  it("普通答疑中提到分类不自动生成选项", async () => {
    const { wrapper } = await mountWidget();
    postMock.mockResolvedValueOnce({ ...reply("人工智能相关岗位包括算法研发和应用开发。"), intent: "study_faq" });
    openConsultPanel("AI有哪些岗位？");
    await flushPromises();
    await wrapper.get(".chat-window__input button").trigger("click");
    await flushPromises();
    expect(wrapper.find(".directions").exists()).toBe(false);
    wrapper.unmount();
  });

  it("展示可选方向和全部推荐课，意向可带入预约，未确认不提交", async () => {
    const { wrapper } = await mountWidget();
    const courses = [1, 2, 3, 4].map(i => ({ courseId: String(i), courseName: "课程" + i, intro: "介绍" + i }));
    postMock.mockResolvedValueOnce(reply("人工智能方向有大模型算法开发岗和大模型应用开发岗"))
      .mockResolvedValueOnce({ ...reply("这些课适合你"), courses });
    openConsultPanel("人工智能");
    await flushPromises();
    expect(postMock).not.toHaveBeenCalled();
    await wrapper.get(".chat-window__input button").trigger("click");
    await flushPromises();
    await wrapper.findAll(".directions button").find(button => button.text() === "大模型算法开发岗")!.trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".options details")).toHaveLength(4);
    const last = wrapper.findAll(".options details")[3];
    expect(last.text()).toContain("介绍4");
    await last.findAll("button").find(button => button.text() === "预约咨询")!.trigger("click");
    expect(wrapper.get("select").element.value).toBe("课程4");
    await wrapper.get('input[type="tel"]').setValue("13800000000");
    await wrapper.get(".reservation").trigger("submit");
    expect(postMock).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("预约失败后保留用户改选的意向，重新填写时仍需明确同意", async () => {
    const { wrapper } = await mountWidget();
    postMock.mockRejectedValueOnce(new Error("offline"));
    openConsultPanel("我想了解《JavaSE 第一部分》");
    await flushPromises();
    await wrapper.get(".appointment").trigger("click");
    await wrapper.get("select").setValue("VueJS深度讲解");
    await wrapper.get('input[type="tel"]').setValue("13800000000");
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await wrapper.get(".reservation").trigger("submit");
    await flushPromises();
    expect(postMock.mock.calls[0][1].message).toContain("我想学前端开发。备注：意向课程《VueJS深度讲解》。");
    await wrapper.get(".appointment").trigger("click");
    expect(wrapper.get("select").element.value).toBe("VueJS深度讲解");
    expect(wrapper.get<HTMLInputElement>('input[type="tel"]').element.value).toBe("");
    expect(wrapper.get<HTMLInputElement>('input[type="checkbox"]').element.checked).toBe(false);
    wrapper.unmount();
  });

  it("同一课程重复进入咨询时允许再次预填，不自动触发第二次发送", async () => {
    const { wrapper } = await mountWidget();
    const topic = "我想了解《JavaSE 第一部分》";
    postMock.mockResolvedValue(reply("收到"));
    openConsultPanel(topic);
    await flushPromises();
    await wrapper.get(".chat-window__input button").trigger("click");
    await flushPromises();
    expect(wrapper.get("textarea").element.value).toBe("");
    openConsultPanel(topic);
    await flushPromises();
    expect(wrapper.get("textarea").element.value).toBe(topic);
    expect(postMock).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("未选课的预约不推测学习方向，发送期间只能提交一次", async () => {
    const { wrapper } = await mountWidget();
    let finish!: (value: Record<string, unknown>) => void;
    postMock.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    openConsultPanel();
    await flushPromises();
    await wrapper.get(".appointment").trigger("click");
    await wrapper.get('input[type="tel"]').setValue("13800000000");
    await wrapper.get('input[type="checkbox"]').setValue(true);
    const form = wrapper.get(".reservation");
    await Promise.all([form.trigger("submit"), form.trigger("submit")]);
    expect(postMock).toHaveBeenCalledTimes(1);
    expect(postMock.mock.calls[0][1].message).toBe("我同意老师联系我，电话：13800000000。");
    finish({ ...reply("暂未能登记联系方式"), leadCaptured: false });
    await flushPromises();
    expect(wrapper.find(".booked").exists()).toBe(false);
    expect(wrapper.get(".appointment").attributes("disabled")).toBeUndefined();
    wrapper.unmount();
  });

  it("预约表单可填写微信号，选填时随登记消息发送", async () => {
    const { wrapper } = await mountWidget();
    postMock.mockResolvedValue(reply("已登记"));
    openConsultPanel();
    await flushPromises();
    await wrapper.get(".appointment").trigger("click");
    await wrapper.get('input[type="tel"]').setValue("13800000000");
    await wrapper.get('input[aria-label="微信号"]').setValue("wxid_abc01");
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await wrapper.get(".reservation").trigger("submit");
    await flushPromises();
    expect(postMock.mock.calls[0][1].message).toBe(
      "我同意老师联系我，电话：13800000000。微信号：wxid_abc01。",
    );
    wrapper.unmount();
  });

  it("咨询消息的国际区号手机号与微信在展示时脱敏，发送内容不变", async () => {
    const { wrapper } = await mountWidget();
    const content = "微信号：sample_user_8，手机号 +8613800000000";
    postMock.mockResolvedValueOnce(reply(content));
    openConsultPanel();
    await flushPromises();
    await wrapper.get("textarea").setValue(content);
    await wrapper.get(".chat-window__input button").trigger("click");
    await flushPromises();
    expect(postMock.mock.calls[0][1].message).toBe(content);
    expect(wrapper.text()).not.toMatch(/sample_user_8|13800000000/);
    expect(wrapper.text()).toContain("微信号：****");
    expect(wrapper.text()).toContain("138****0000");
    wrapper.unmount();
  });

  it("有效手机号和明确同意缺一不可，失败重试不展示原始号码，成功后防止重复提交", async () => {
    const { wrapper } = await mountWidget();
    postMock.mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ ...reply("已记录 138 0000 0000"), leadCaptured: true });
    openConsultPanel("我想了解《JavaSE 第一部分》");
    await flushPromises();
    await wrapper.get(".appointment").trigger("click");
    expect(wrapper.get("select").element.value).toBe("JavaSE 第一部分");
    const phone = wrapper.get('input[type="tel"]');
    const confirm = wrapper.get('.reservation button[type="submit"]');
    await phone.setValue("13800000000");
    expect(confirm.attributes("disabled")).toBeDefined();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await phone.setValue("1234");
    expect(confirm.attributes("disabled")).toBeDefined();
    await phone.setValue("13800000000");
    expect(confirm.attributes("disabled")).toBeUndefined();
    await wrapper.get(".reservation").trigger("submit");
    await flushPromises();
    expect(postMock.mock.calls[0][1].message).toContain("我同意老师联系我，电话：13800000000");
    expect(wrapper.text()).toContain("138****0000");
    expect(wrapper.html()).not.toContain("13800000000");
    await wrapper.get(".service-panel__note--error button").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("已登记联系方式");
    expect(wrapper.text().match(/138\*{4}0000/g)).toHaveLength(2);
    expect(wrapper.find(".appointment").exists()).toBe(false);
    expect(wrapper.findAll(".chat-window__item--user")).toHaveLength(1);
    expect(postMock.mock.calls[1][1]).toEqual(postMock.mock.calls[0][1]);
    wrapper.unmount();
  });
});
