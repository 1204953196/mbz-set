import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createMemoryHistory, type Router } from "vue-router";

import appRouter from "@/router";
import CourseCard from "@/components/courses/CourseCard.vue";
import CourseListPanel from "@/components/courses/CourseListPanel.vue";
import { appNavGroups, appNavItems } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";
import { clearSessionAccount } from "@/utils/portalSession";
import {
  COURSE_PAGE_SIZE,
  MBZ_EDU_TOKEN_EXPIRED_CODE,
  MbzEduApiError,
  isTokenExpired,
  readCourseItem,
  readCoursePage,
  stripHtmlToText,
  toDurationMinutes,
  type MbzEduCourseItem
} from "@/api/mbzEdu";

/**
 * 课程入口（所有课程 / 我的课程 / 工作台推荐课程）自检：
 * - 纯函数：课程分页解析、HTML 转纯文本、时长换算、播放器地址；
 * - 课程卡片：展示字段、纯展示不含跳转、简介不注入 HTML；
 * - 列表面板：loading / empty / error 三态、分页、凭证过期给「重新登录」；
 * - 路由与导航：两个页面都需登录，导航项落到已注册路由。
 *
 * 网络调用一律 mock，**不真实请求 mbz-edu.cn**。
 */
vi.mock("@/api/mbzEdu", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/mbzEdu")>();
  return {
    ...actual,
    fetchFrontCourseList: vi.fn(),
    fetchMyCourseList: vi.fn()
  };
});

const { fetchFrontCourseList, fetchMyCourseList } = await import("@/api/mbzEdu");
const frontMock = vi.mocked(fetchFrontCourseList);
const mineMock = vi.mocked(fetchMyCourseList);

const sampleCourse: MbzEduCourseItem = {
  id: "1947866074820304898",
  title: "第五模块: Transformer热身赛",
  cover: "https://example.com/cover.jpg",
  price: 0,
  lessonNum: 8,
  duration: 5293,
  buyCount: 0,
  viewCount: 0,
  description: "<p>本模块是 <strong>Transformer</strong> 入门内容</p>",
  teacherId: "2999999999999999999",
  subjectId: "2114657205011783682",
  subjectParentId: "1934275035996008450",
  gmtCreate: "2025-07-23 11:47:16"
};

function pageOf(items: MbzEduCourseItem[], total = items.length) {
  return { current: 1, size: COURSE_PAGE_SIZE, total, pages: 1, items };
}

beforeEach(() => {
  clearSessionAccount();
  frontMock.mockReset();
  mineMock.mockReset();
});

describe("readCoursePage", () => {
  it("成功响应归一化：id 保持字符串、duration 不取整", () => {
    const page = readCoursePage({
      success: true,
      code: 20000,
      message: "成功",
      data: {
        current: 1,
        size: 12,
        total: 38,
        pages: 4,
        items: [
          {
            id: "1947866074820304898",
            title: "第五模块",
            cover: "https://example.com/a.jpg",
            price: 0,
            lessonNum: 8,
            duration: 5293.5,
            buyCount: 0,
            viewCount: 0,
            description: "<p>简介</p>",
            teacherId: "2999999999999999999",
            subjectId: "2114657205011783682",
            subjectParentId: "1934275035996008450",
            gmtCreate: "2025-07-23 11:47:16"
          }
        ]
      }
    });

    expect(page.total).toBe(38);
    expect(page.pages).toBe(4);
    expect(page.items).toHaveLength(1);
    expect(typeof page.items[0].id).toBe("string");
    expect(page.items[0].id).toBe("1947866074820304898");
    expect(page.items[0].duration).toBe(5293.5);
  });

  it("非成功码抛出对方的中文提示，并保留错误码", () => {
    try {
      readCoursePage({ success: false, code: 20081, message: "登陆凭证过期，请重新登录", data: {} });
      expect.unreachable("应当抛出 MbzEduApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(MbzEduApiError);
      expect((error as MbzEduApiError).code).toBe(MBZ_EDU_TOKEN_EXPIRED_CODE);
      expect((error as MbzEduApiError).message).toBe("登陆凭证过期，请重新登录");
      expect(isTokenExpired(error)).toBe(true);
    }
  });

  it("响应体不是对象或缺 data 时抛错", () => {
    expect(() => readCoursePage("boom")).toThrow(MbzEduApiError);
    expect(() => readCoursePage({ success: true, code: 20000, message: "成功" })).toThrow(
      MbzEduApiError
    );
  });

  it("丢弃缺 id 或缺标题的脏条目，不让整页失败", () => {
    const page = readCoursePage({
      success: true,
      code: 20000,
      message: "成功",
      data: { items: [{ id: "", title: "无 id" }, { id: "1" }, { id: "2", title: "正常" }] }
    });
    expect(page.items.map((item) => item.id)).toEqual(["2"]);
  });

  it("兼容 records / list 命名的列表字段", () => {
    expect(
      readCoursePage({ success: true, code: 20000, message: "成功", data: { records: [{ id: "9", title: "A" }] } })
        .items
    ).toHaveLength(1);
    expect(
      readCoursePage({ success: true, code: 20000, message: "成功", data: { list: [{ id: "9", title: "A" }] } })
        .items
    ).toHaveLength(1);
  });
});

describe("readCourseItem", () => {
  it("数值形态的外部 ID 也转成字符串保留", () => {
    const item = readCourseItem({ id: 123, title: "课程" });
    expect(item?.id).toBe("123");
  });

  it("非对象或缺关键字段时返回 null", () => {
    expect(readCourseItem(null)).toBeNull();
    expect(readCourseItem({ title: "缺 id" })).toBeNull();
    expect(readCourseItem({ id: "1" })).toBeNull();
  });
});

describe("stripHtmlToText", () => {
  it("去标签、解实体、折叠空白", () => {
    expect(stripHtmlToText("<p>本模块&nbsp;&nbsp;是 <strong>Transformer</strong> 入门</p>")).toBe(
      "本模块 是 Transformer 入门"
    );
  });

  it("整块丢弃 script / style，不留脚本内容", () => {
    expect(stripHtmlToText("<script>alert(1)</script><style>p{}</style><p>正文</p>")).toBe("正文");
  });

  it("空串与非字符串返回空串", () => {
    expect(stripHtmlToText("")).toBe("");
    expect(stripHtmlToText(undefined as unknown as string)).toBe("");
  });
});

describe("toDurationMinutes", () => {
  it("分钟由秒换算，秒数不取整", () => {
    expect(toDurationMinutes(5293)).toBeCloseTo(5293 / 60, 10);
    expect(toDurationMinutes(431.019)).toBeCloseTo(431.019 / 60, 10);
    expect(toDurationMinutes(0)).toBe(0);
    expect(toDurationMinutes(Number.NaN)).toBe(0);
  });
});

describe("CourseCard", () => {
  function mountCard(course: MbzEduCourseItem) {
    return mount(CourseCard, { props: { course } });
  }

  it("展示标题、课时、时长与价格（0 元显示免费）", () => {
    const wrapper = mountCard(sampleCourse);
    expect(wrapper.find(".course-card__title").text()).toBe(sampleCourse.title);
    expect(wrapper.text()).toContain("8 节");
    expect(wrapper.text()).toContain((5293 / 60).toFixed(1) + " 分钟");
    expect(wrapper.text()).toContain("免费");
  });

  it("卡片只做展示：不含链接、按钮与「去学习」", () => {
    const wrapper = mountCard(sampleCourse);
    expect(wrapper.findAll("a")).toHaveLength(0);
    expect(wrapper.findAll("button")).toHaveLength(0);
    expect(wrapper.text()).not.toContain("去学习");
    expect(wrapper.text()).not.toContain("/player/");
  });

  it("简介按纯文本展示，不把对方 HTML 注入 DOM", () => {
    const wrapper = mountCard({
      ...sampleCourse,
      description: "<script>alert(1)</script><b>安全文本</b>"
    });
    expect(wrapper.find("script").exists()).toBe(false);
    expect(wrapper.find(".course-card__summary").text()).toBe("安全文本");
  });

  it("无封面时回退到标题首字占位", () => {
    const wrapper = mountCard({ ...sampleCourse, cover: "" });
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.find(".course-card__cover-fallback").text()).toBe("第");
  });
});

async function mountPanel(scope: "all" | "mine"): Promise<{ wrapper: ReturnType<typeof mount>; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/courses", component: { template: "<div />" } },
      { path: "/my-courses", component: { template: "<div />" } },
      { path: "/login", component: { template: "<div />" } }
    ]
  });
  await router.push(scope === "mine" ? "/my-courses" : "/courses");
  await router.isReady();
  const wrapper = mount(CourseListPanel, {
    props: { scope },
    global: { plugins: [ElementPlus, router, pinia] }
  });
  return { wrapper, router };
}

describe("CourseListPanel", () => {
  it("所有课程：加载后渲染卡片与课程总数", async () => {
    frontMock.mockResolvedValue(pageOf([sampleCourse], 38));
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    expect(frontMock).toHaveBeenCalledWith(1, COURSE_PAGE_SIZE);
    expect(wrapper.findAll(".course-card")).toHaveLength(1);
    expect(wrapper.text()).toContain("共 38 门课程");
    expect(wrapper.find(".course-panel__pager").exists()).toBe(true);
  });

  it("所有课程：列表为空时给空态", async () => {
    frontMock.mockResolvedValue(pageOf([], 0));
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    expect(wrapper.findAll(".course-card")).toHaveLength(0);
    expect(wrapper.text()).toContain("暂无课程");
  });

  it("所有课程：接口失败时给错误态，重试会重新请求", async () => {
    frontMock.mockRejectedValueOnce(new Error("Network Error"));
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    expect(wrapper.text()).toContain("课程加载失败，请稍后重试");
    expect(wrapper.findAll(".course-card")).toHaveLength(0);

    frontMock.mockResolvedValueOnce(pageOf([sampleCourse], 1));
    await wrapper.find(".course-panel__state button").trigger("click");
    await flushPromises();

    expect(frontMock).toHaveBeenCalledTimes(2);
    expect(wrapper.findAll(".course-card")).toHaveLength(1);
  });

  it("我的课程：请求带上登录时拿到的 token", async () => {
    mineMock.mockResolvedValue(pageOf([sampleCourse], 1));
    setActivePinia(createPinia());
    usePortalStore().login("小明", "token-abc");

    const { wrapper } = await mountPanel("mine");
    await flushPromises();

    expect(mineMock).toHaveBeenCalledWith(1, COURSE_PAGE_SIZE, "token-abc");
    expect(wrapper.text()).toContain("我的课程");
  });

  it("我的课程：凭证过期时给「重新登录」，点击后清登录态并回登录页", async () => {
    mineMock.mockRejectedValue(new MbzEduApiError(MBZ_EDU_TOKEN_EXPIRED_CODE, "登陆凭证过期，请重新登录"));
    setActivePinia(createPinia());
    usePortalStore().login("小明", "token-abc");

    const { wrapper, router } = await mountPanel("mine");
    await flushPromises();

    expect(wrapper.text()).toContain("登陆凭证过期，请重新登录");
    const button = wrapper.find(".course-panel__state button");
    expect(button.text()).toBe("重新登录");

    await button.trigger("click");
    await flushPromises();

    expect(usePortalStore().isLoggedIn).toBe(false);
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/my-courses");
  });

  it("我的课程：没有已购课程时给出前往所有课程的入口", async () => {
    mineMock.mockResolvedValue(pageOf([], 0));
    setActivePinia(createPinia());
    usePortalStore().login("小明", "token-abc");

    const { wrapper } = await mountPanel("mine");
    await flushPromises();

    expect(wrapper.text()).toContain("还没有已购课程");
    expect(wrapper.find(".course-panel__link").attributes("href")).toBe("/courses");
  });
});

describe("课程路由与导航", () => {
  it("未登录访问两个课程页都跳登录页并记住原目标", async () => {
    for (const path of ["/courses", "/my-courses"]) {
      await appRouter.push(path);
      await appRouter.isReady();
      expect(appRouter.currentRoute.value.path).toBe("/login");
      expect(appRouter.currentRoute.value.query.redirect).toBe(path);
    }
  });

  it("导航里有「课程」分组，两项都落到已注册路由且需登录", () => {
    const group = appNavGroups.find((item) => item.key === "courses");
    expect(group?.items.map((item) => item.label)).toEqual(["所有课程", "我的课程"]);

    const known = new Set(appRouter.getRoutes().map((route) => route.path));
    for (const item of appNavItems.filter((nav) => nav.path.startsWith("/course") || nav.path === "/my-courses")) {
      expect(known.has(item.path)).toBe(true);
      expect(item.requiresAuth).toBe(true);
    }
  });
});
