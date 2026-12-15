import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createMemoryHistory } from "vue-router";

import { appNavGroups, appNavItems, publicNavItems } from "@/config/navigation";
import { coveredFeatureRefs, featureDomains } from "@/config/features";
import appRouter from "@/router";
import WorkspaceHomeView from "@/views/workspace/WorkspaceHomeView.vue";
import { usePortalStore } from "@/stores/portal";

vi.mock("@/api/practice", () => ({
  practiceApi: {
    pending: async () => ({ hasPending: false }),
    history: async () => ({ items: [] })
  }
}));
vi.mock("@/api/analytics", () => ({
  analyticsApi: { student: async () => ({ profile: null, trend: [], weakPoints: [] }) }
}));

/**
 * 工作台会拉取推荐课程（api/mbzEdu.ts），测试一律 mock，**不真实请求 mbz-edu.cn**。
 */
vi.mock("@/api/mbzEdu", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/mbzEdu")>();
  return {
    ...actual,
    fetchMemberInfo: async () => ({ id: "student-1" }),
    fetchMyCourseList: vi
      .fn()
      .mockResolvedValue({ current: 1, size: 6, total: 0, pages: 0, items: [] })
  };
});

/**
 * 页面结构单一数据源的自检（组长维护）：
 * - 应用导航里的每个 path 必须是真实路由（不然点导航会 404）
 * - 功能目录必须覆盖工作台展示范围内的全部 FR 编号（展示范围内不重不漏）
 * - 门户公开导航不得指向需要登录的路径（访客点得到）
 */
describe("应用导航配置", () => {
  it("导航项的 path 都是已注册路由", () => {
    const known = new Set(appRouter.getRoutes().map((route) => route.path));
    for (const item of appNavItems) {
      expect(known.has(item.path)).toBe(true);
    }
  });

  it("导航按学习任务分组，覆盖全部功能页", () => {
    expect(appNavGroups.map((group) => group.key)).toEqual([
      "workspace",
      "courses",
      "review"
    ]);
    const paths = appNavItems.map((item) => item.path);
    expect(paths).toContain("/home");
    expect(paths).toContain("/courses");
    expect(paths).toContain("/my-courses");
    expect(paths).toContain("/chat");
    expect(paths).toContain("/practice");
    expect(paths).toContain("/exam");
    expect(paths).toContain("/analytics");
  });

  it("对话页只留答疑助教，且标记为需登录", () => {
    const chat = appNavItems.filter((item) => item.path === "/chat");
    expect(chat.map((item) => item.tab)).toEqual(["teaching"]);
    expect(chat[0].requiresAuth).toBe(true);
  });

  it("登录后导航不保留营销客服入口", () => {
    expect(appNavItems.map((item) => item.key)).not.toContain("sales");
    expect(appNavItems.map((item) => item.to)).not.toContain("/chat?tab=sales");
  });

  it("门户公开导航指向真实路由", () => {
    const known = new Set(appRouter.getRoutes().map((route) => route.path));
    for (const item of publicNavItems) {
      const [path] = item.to.split("#")[0].split("?");
      expect(known.has(path)).toBe(true);
    }
  });

  it("门户公开导航只有公开内容，不再挂「在线咨询」", () => {
    expect(publicNavItems.map((item) => item.key)).toEqual(["home", "courses", "paths", "faq"]);
  });
});

describe("功能目录（需求覆盖）", () => {
  it("覆盖工作台展示范围内的全部 FR 编号", () => {
    const expected = [
      "FR-008",
      "FR-009",
      ...Array.from({ length: 12 }, (_, i) => `FR-${String(i + 10).padStart(3, "0")}`),
      "FR-022",
      "FR-023",
      "FR-024",
      "FR-036",
      "FR-037",
      "FR-038",
      "FR-039",
      "FR-040"
    ];
    expect(coveredFeatureRefs).toEqual([...expected].sort());
  });

  it("工作台功能目录不展示营销客服", () => {
    expect(featureDomains.map((domain) => domain.key)).not.toContain("sales");
    expect(coveredFeatureRefs).not.toContain("FR-001");
  });

  it("学习首页只显示学习任务和进度，研发分工与需求编号不进入界面", async () => {
    setActivePinia(createPinia());
    usePortalStore().login("测试学员", "test-session");
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/home", component: WorkspaceHomeView },
        { path: "/my-courses", component: { template: "<div />" } },
        { path: "/courses", component: { template: "<div />" } },
        { path: "/chat", component: { template: "<div />" } },
        { path: "/practice", component: { template: "<div />" } },
        { path: "/exam", component: { template: "<div />" } },
        { path: "/analytics", component: { template: "<div />" } }
      ]
    });
    await router.push("/home");
    await router.isReady();

    const wrapper = mount(WorkspaceHomeView, {
      global: { plugins: [ElementPlus, router] }
    });
    await flushPromises();
    expect(wrapper.text()).not.toMatch(/FR-\d+|组员|需求功能|营销客服|功能目录/);
    expect(wrapper.text()).toContain("我的课程");
    expect(wrapper.text()).toContain("最近作答");
    expect(wrapper.text()).toContain("学习概况");
    expect(wrapper.find(".tutor").text()).toContain("AI 答疑助教");
    expect(wrapper.find(".resume a").attributes("href")).toBe("/courses");
    wrapper.unmount();
    usePortalStore().logout();
  });

  it("每个功能条目都有标题、说明与页面入口", () => {
    for (const domain of featureDomains) {
      expect(domain.items.length).toBeGreaterThan(0);
      for (const item of domain.items) {
        expect(item.title.length).toBeGreaterThan(0);
        expect(item.desc.length).toBeGreaterThan(0);
        expect(item.to.length).toBeGreaterThan(0);
      }
    }
  });

  it("功能条目的入口都能落到已注册路由", () => {
    const known = new Set(appRouter.getRoutes().map((route) => route.path));
    for (const domain of featureDomains) {
      for (const item of domain.items) {
        const [path] = item.to.split("?");
        expect(known.has(path)).toBe(true);
      }
    }
  });

  it("FR 编号在目录内不重复", () => {
    const all = featureDomains.flatMap((domain) => domain.items.map((item) => item.fr));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("路由表与壳", () => {
  it("门户官网与应用页分别挂在两套壳下", () => {
    const routes = appRouter.getRoutes();
    const portalHome = routes.find((route) => route.name === "portal-home");
    const workspace = routes.find((route) => route.name === "workspace-home");
    const chat = routes.find((route) => route.name === "chat");
    expect(portalHome?.meta.shell).toBe("portal");
    expect(workspace?.meta.requiresAuth).toBe(true);
    expect(chat?.meta.requiresAuth).toBeUndefined();
  });

  it("旧门户路径仍可兼容跳转", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: appRouter.options.routes
    });
    await router.push("/portal");
    expect(router.currentRoute.value.path).toBe("/");
    await router.push("/portal/login");
    expect(router.currentRoute.value.path).toBe("/login");
  });
});
