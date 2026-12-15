import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createMemoryHistory, type Router } from "vue-router";

import appRouter from "@/router";
import ChatPage from "@/views/chat/ChatPage.vue";
import PortalHomeView from "@/views/portal/PortalHomeView.vue";
import PortalLayout from "@/layouts/PortalLayout.vue";
import { courses, paths, searchCourses } from "@/views/portal/data";
import { resetConsultPanel } from "@/components/portal/consultPanel";
import { usePortalStore } from "@/stores/portal";
import {
  clearSessionAccount,
  isSessionAuthenticated,
  readSessionAccount,
  resolveAccountName,
  writeSessionAccount,
  writeSessionToken
} from "@/utils/portalSession";

/**
 * 首页热门课程现在与「所有课程」页共用 fetchFrontCourseList，
 * 本文件只验证页面结构与咨询入口，课程接口一律 mock，不真实请求 mbz-edu.cn。
 */
vi.mock("@/api/mbzEdu", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/mbzEdu")>();
  return {
    ...actual,
    fetchFrontCourseList: vi
      .fn()
      .mockImplementation(async (_page: number, size: number) => {
        const items = courses.slice(0, size).map(course => actual.readCourseItem({
          id: course.id, title: course.name, duration: (course.minutes ?? 0) * 60
        }));
        return { current: 1, size, total: courses.length, pages: Math.ceil(courses.length / size), items };
      })
  };
});

/**
 * 页面结构口径（2026-12-11 改版）的守卫与边界测试：
 * - 登录态读写与持久化（sessionStorage）
 * - 路由守卫：工作台 /home、练习 /practice、考试 /exam、看板 /analytics 需登录；
 *   对话页 /chat 只承载答疑助教，答疑标签（?tab=teaching）需登录；
 * - 门户官网首页：**不含**学习进度与资料库（与功能页不重合）
 * - 门户官网顶栏：公开导航 + 访客客服入口
 */
beforeEach(() => {
  clearSessionAccount();
  resetConsultPanel();
});

/** 右下角咨询助手面板是否展开（面板用 v-show 控制显隐） */
function panelShown(wrapper: ReturnType<typeof mount>): boolean {
  const panel = wrapper.find(".service-panel");
  return panel.exists() && (panel.element as HTMLElement).style.display !== "none";
}

describe("portalSession 登录态持久化", () => {
  it("写入后能读回账号名并判定为已登录", () => {
    writeSessionAccount("admin");
    expect(readSessionAccount()).toBe("admin");
    expect(isSessionAuthenticated()).toBe(true);
  });

  it("清除后视为未登录", () => {
    writeSessionAccount("admin");
    clearSessionAccount();
    expect(readSessionAccount()).toBe("");
    expect(isSessionAuthenticated()).toBe(false);
  });

  it("只有凭证没有账号名时仍视为已登录（空昵称不会把人弹回登录页）", () => {
    writeSessionToken("token-xyz");
    expect(isSessionAuthenticated()).toBe(true);
  });
});

describe("resolveAccountName", () => {
  it("昵称为空串或空白时回退到手机号", () => {
    expect(resolveAccountName("", "13800000000")).toBe("13800000000");
    expect(resolveAccountName("   ", "13800000000")).toBe("13800000000");
    expect(resolveAccountName(undefined, "13800000000")).toBe("13800000000");
    expect(resolveAccountName(null, "13800000000")).toBe("13800000000");
  });

  it("昵称非空时用昵称（去掉首尾空白）", () => {
    expect(resolveAccountName("小明", "13800000000")).toBe("小明");
    expect(resolveAccountName("  小明  ", "13800000000")).toBe("小明");
  });

  it("昵称与手机号都为空时返回空串", () => {
    expect(resolveAccountName("", "")).toBe("");
  });
});

describe("portal store 登录态", () => {
  it("登录写入 sessionStorage，退出同时清掉内存态与存储态", () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const portal = usePortalStore();

    expect(portal.isLoggedIn).toBe(false);
    portal.login("admin");
    expect(portal.isLoggedIn).toBe(true);
    expect(readSessionAccount()).toBe("admin");

    portal.logout();
    expect(portal.isLoggedIn).toBe(false);
    expect(readSessionAccount()).toBe("");
  });

  it("只有凭证没有账号名时展示名兜底为「已登录」（不留空白）", () => {
    writeSessionToken("token-xyz");
    const pinia = createPinia();
    setActivePinia(pinia);
    const portal = usePortalStore();

    expect(portal.isLoggedIn).toBe(true);
    expect(portal.account).toBe("");
    expect(portal.displayName).toBe("已登录");
  });

  it("新实例能从 sessionStorage 恢复登录态（刷新页面后守卫仍生效）", () => {
    writeSessionAccount("admin");
    const pinia = createPinia();
    setActivePinia(pinia);
    const portal = usePortalStore();
    expect(portal.account).toBe("admin");
    expect(portal.isLoggedIn).toBe(true);
  });
});

describe("路由登录守卫", () => {
  it("未登录访问需要登录的页面跳到登录页并记住原目标", async () => {
    await appRouter.push("/home");
    await appRouter.isReady();
    expect(appRouter.currentRoute.value.path).toBe("/login");
    expect(appRouter.currentRoute.value.query.redirect).toBe("/home");
  });

  it("练习、考试、学情看板都需要登录", async () => {
    for (const path of ["/practice", "/exam", "/analytics"]) {
      await appRouter.push(path);
      expect(appRouter.currentRoute.value.path).toBe("/login");
      expect(appRouter.currentRoute.value.query.redirect).toBe(path);
    }
  });

  it("对话页不再有营销标签：旧地址 ?tab=sales 仍停在对话页，由页面落到答疑助教", async () => {
    await appRouter.push("/chat?tab=sales");
    expect(appRouter.currentRoute.value.path).toBe("/chat");
  });

  it("答疑助教标签未登录直达时跳登录页并记住原目标", async () => {
    await appRouter.push("/chat?tab=teaching");
    expect(appRouter.currentRoute.value.path).toBe("/login");
    expect(appRouter.currentRoute.value.query.redirect).toBe("/chat?tab=teaching");
  });

  it("登录成功后可以进入应用内页面", async () => {
    writeSessionAccount("admin");
    await appRouter.push("/home");
    expect(appRouter.currentRoute.value.path).toBe("/home");
  });

  it("账号名为空但有凭证时也能进入工作台（不被弹回登录页）", async () => {
    writeSessionToken("token-xyz");
    await appRouter.push("/home");
    expect(appRouter.currentRoute.value.path).toBe("/home");
  });

  it("已登录再访问登录页直接回工作台", async () => {
    writeSessionAccount("admin");
    await appRouter.push("/login");
    expect(appRouter.currentRoute.value.path).toBe("/home");
  });
});

async function mountPortal(): Promise<{ wrapper: ReturnType<typeof mount>; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: PortalHomeView },
      { path: "/login", component: { template: "<div />" } },
      { path: "/home", component: { template: "<div />" } },
      { path: "/chat", component: { template: "<div />" } }
    ]
  });
  await router.push("/");
  await router.isReady();
  const wrapper = mount(PortalLayout, {
    global: { plugins: [ElementPlus, router, pinia] }
  });
  return { wrapper, router };
}

describe("对话页（登录后工作台不保留营销客服）", () => {
  async function mountChat(): Promise<ReturnType<typeof mount>> {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/chat", component: ChatPage },
        { path: "/login", component: { template: "<div />" } }
      ]
    });
    await router.push("/chat?tab=sales");
    await router.isReady();
    return mount(ChatPage, { global: { plugins: [ElementPlus, router, pinia] } });
  }

  it("旧营销地址也只落到答疑助教，不再渲染营销面板", async () => {
    const wrapper = await mountChat();
    expect(wrapper.text()).not.toContain("营销客服");
    expect(wrapper.find(".chat-page__locked").exists()).toBe(true);
  });

  it("登录后渲染答疑助教面板", async () => {
    const wrapper = await mountChat();
    usePortalStore().login("admin");
    await flushPromises();
    expect(wrapper.find(".chat-page__locked").exists()).toBe(false);
    expect(wrapper.text()).toContain("答疑助教");
  });
});

describe("门户官网首页与顶栏导航", () => {
  it("顶栏只有公开导航，不再挂「在线咨询」", async () => {
    const { wrapper } = await mountPortal();
    await flushPromises();

    const labels = wrapper.findAll(".portal-nav__item").map((item) => item.text());
    expect(labels).toEqual(["首页", "课程中心", "学习路线", "常见问题"]);
    expect(labels).not.toContain("在线咨询");
  });

  it("页脚不含「在线咨询」与登录入口", async () => {
    const { wrapper } = await mountPortal();
    await flushPromises();

    const footer = wrapper.find(".portal-footer");
    expect(footer.text()).not.toContain("在线咨询");
    expect(footer.text()).not.toContain("登录后工作台");
    expect(footer.findAll("a").map(link => link.attributes("href"))).toEqual(["/#courses", "/#capabilities", "/#faq"]);

    expect(wrapper.find(".portal-account").text()).toContain("登录");
  });

  it("首页的咨询入口打开同一个咨询助手，不跳转页面", async () => {
    const { wrapper, router } = await mountPortal();
    await flushPromises();
    expect(panelShown(wrapper)).toBe(false);

    const entries = [
      wrapper.find(".portal-hero__actions button"),
      wrapper.find(".course-card__btn"),
      wrapper.find(".portal-cta__actions button")
    ];
    for (const entry of entries) {
      expect(entry.exists()).toBe(true);
      expect(entry.element.tagName).toBe("BUTTON");
    }

    await entries[0].trigger("click");
    await flushPromises();
    expect(panelShown(wrapper)).toBe(true);
    expect(wrapper.find(".service-panel .chat-window").exists()).toBe(true);

    // 已展开时再点其他入口仍是同一个窗口，不会跳走
    for (const entry of entries.slice(1)) {
      await entry.trigger("click");
      await flushPromises();
      expect(panelShown(wrapper)).toBe(true);
      expect(router.currentRoute.value.path).toBe("/");
    }
    expect(wrapper.findAll(".service-panel")).toHaveLength(1);
  });

  it("从学习路线咨询，预填方向但不发送，不把访客带进应用壳", async () => {
    const { wrapper, router } = await mountPortal();
    await flushPromises();
    expect(panelShown(wrapper)).toBe(false);

    expect(wrapper.find(".capability-card").exists()).toBe(false);
    const action = wrapper.find(".route-content .text-link");
    expect(action.element.tagName).toBe("BUTTON");

    await action.trigger("click");
    await flushPromises();
    expect(wrapper.get("textarea").element.value).toContain("前端开发");
    expect(wrapper.find(".chat-window__item").exists()).toBe(false);
    expect(panelShown(wrapper)).toBe(true);
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("首页不含学习进度与资料库（与功能页内容不重合）", async () => {
    const { wrapper } = await mountPortal();
    await flushPromises();

    expect(wrapper.find(".portal-hero").exists()).toBe(true);
    expect(wrapper.find("#capabilities").exists()).toBe(true);
    expect(wrapper.find("#courses").exists()).toBe(true);
    expect(wrapper.find("#faq").exists()).toBe(true);

    // 已移除的首页板块：学习进度与资料库归功能页
    expect(wrapper.find("#learning").exists()).toBe(false);
    expect(wrapper.find("#library").exists()).toBe(false);
  });

  it("登录后首页提供返回学习中心的入口", async () => {
    const { wrapper } = await mountPortal();
    usePortalStore().login("admin");
    await flushPromises();

    expect(wrapper.find("#capabilities").exists()).toBe(true);
    expect(wrapper.find(".portal-account__user").text()).toBe("admin");
    expect(wrapper.find(".portal-account__link").text()).toContain("学习中心");
  });

  it("课程目录中的每一步路线都指向有效课程，支持常用拼写和岗位名", () => {
    expect(new Set(courses.map(item => item.id)).size).toBe(courses.length);
    expect(courses.every(item => typeof item.id === "string")).toBe(true);
    for (const path of paths) expect(path.courses.map(item => item.title)).toEqual(path.steps);
    expect(searchCourses("Vue JS")[0].title).toBe("Vue.js 深度讲解");
    expect(searchCourses("大模型算法开发岗")).toHaveLength(4);
  });

  it("接口简介也命中关键词时，直接匹配课程名的结果优先", () => {
    const project = { ...courses[0], title: "微服务项目", name: "分布式项目", summary: "包含 VueJS 实战" };
    const vue = courses.find(course => course.title === "Vue.js 深度讲解")!;
    expect(searchCourses("VueJS", "", [project, vue])).toEqual([vue, project]);
  });

  it("方向筛选、展开目录、搜索和清除都能在官网完成", async () => {
    const { wrapper, router } = await mountPortal();
    await flushPromises();
    expect(wrapper.findAll(".course-card")).toHaveLength(5);
    await wrapper.get('.categories [aria-label="后端开发"]').trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".course-card")).toHaveLength(4);
    expect(wrapper.findAll(".course-card").every(card => card.text().includes("后端开发"))).toBe(true);
    await wrapper.get(".more-courses").trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".course-card")).toHaveLength(12);
    await wrapper.get(".finder input").setValue("VueJS");
    await wrapper.get(".finder").trigger("submit");
    await flushPromises();
    expect(router.currentRoute.value.query.q).toBe("VueJS");
    expect(wrapper.get(".course-card h3").text()).toBe("Vue.js 深度讲解");
    await wrapper.get(".course-card__btn").trigger("click");
    await flushPromises();
    expect(wrapper.get("textarea").element.value).toContain("《VueJS深度讲解》");
    await wrapper.get(".more-courses").trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".course-card")).toHaveLength(5);
    expect(wrapper.find(".query").exists()).toBe(false);
    wrapper.unmount();
  });
});
