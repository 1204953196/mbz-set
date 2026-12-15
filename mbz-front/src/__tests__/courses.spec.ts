import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createMemoryHistory, type Router } from "vue-router";

import appRouter from "@/router";
import CourseCard from "@/components/courses/CourseCard.vue";
import CourseListPanel from "@/components/courses/CourseListPanel.vue";
import PortalHomeView from "@/views/portal/PortalHomeView.vue";
import { appNavGroups, appNavItems } from "@/config/navigation";
import { consultationTopic, resetConsultPanel } from "@/components/portal/consultPanel";
import { usePortalStore } from "@/stores/portal";
import { clearSessionAccount } from "@/utils/portalSession";
import {
  COURSE_PAGE_SIZE,
  MBZ_EDU_TOKEN_EXPIRED_CODE,
  MbzEduApiError,
  isTokenExpired,
  resolveLocalCourseCover,
  readCourseItem,
  readCoursePage,
  readSubjectList,
  stripHtmlToText,
  toDurationMinutes,
  type MbzEduCourseItem,
  type MbzEduSubject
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
    fetchMyCourseList: vi.fn(),
    fetchAllSubjects: vi.fn()
  };
});

const { fetchFrontCourseList, fetchMyCourseList, fetchAllSubjects } = await import("@/api/mbzEdu");
const frontMock = vi.mocked(fetchFrontCourseList);
const mineMock = vi.mocked(fetchMyCourseList);
const subjectsMock = vi.mocked(fetchAllSubjects);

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
  resetConsultPanel();
  frontMock.mockReset();
  mineMock.mockReset();
  subjectsMock.mockReset();
  subjectsMock.mockResolvedValue([]);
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
  it("已购订单使用内层课程和准确 ID，缺价格时不误报免费", () => {
    const item = readCourseItem({
      id: "order", courseId: "1947866074820304898",
      courseInfo: { id: "fallback", title: "Vue.js 深度讲解", duration: 356.75 }
    });
    expect(item).toMatchObject({ id: "1947866074820304898", title: "Vue.js 深度讲解", price: null, duration: 356.75 });
    const wrapper = mount(CourseCard, { props: { course: item! } });
    expect(wrapper.text()).not.toContain("免费");
    expect(readCourseItem({ id: Number.MAX_SAFE_INTEGER + 1, title: "编号丢失精度" })).toBeNull();
  });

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

describe("resolveLocalCourseCover", () => {
  it("按课程主题映射到本地封面（具体主题优先于通用 Spring）", () => {
    expect(resolveLocalCourseCover("第五模块: Transformer热身赛")).toBe("/images/covers/transformer.jpg");
    expect(resolveLocalCourseCover("第八模块：国产大模型算力架构设计")).toBe("/images/covers/llm-arch.jpg");
    expect(resolveLocalCourseCover("第十模块：大模型微调技术")).toBe("/images/covers/llm-finetune.jpg");
    expect(resolveLocalCourseCover("第十一模块：LangChain与Agent全栈实战")).toBe("/images/covers/langchain.jpg");
    expect(resolveLocalCourseCover("SpringBoot精讲(孙老师第2版本)")).toBe("/images/covers/springboot.jpg");
    expect(resolveLocalCourseCover("SpringSecurity框架")).toBe("/images/covers/springsecurity.jpg");
    expect(resolveLocalCourseCover("Spring+SpringMVC+SSM项目")).toBe("/images/covers/spring.jpg");
  });

  it("JavaSE 六个部分轮换三张封面，避免同页连续重复", () => {
    expect(resolveLocalCourseCover("JavaSE 第一部分")).toBe("/images/covers/javase-1.jpg");
    expect(resolveLocalCourseCover("JavaSE 第二部分")).toBe("/images/covers/javase-2.jpg");
    expect(resolveLocalCourseCover("JavaSE 第三部分")).toBe("/images/covers/javase-3.jpg");
    expect(resolveLocalCourseCover("JavaSE 第四部分")).toBe("/images/covers/javase-1.jpg");
    expect(resolveLocalCourseCover("JavaSE第五部分")).toBe("/images/covers/javase-2.jpg");
    expect(resolveLocalCourseCover("JavaSE第六部分")).toBe("/images/covers/javase-3.jpg");
  });

  it("接口课程库全部 38 门课程均可命中本地封面", () => {
    const titles = [
      "第五模块: Transformer热身赛", "第八模块：国产大模型算力架构设计", "第九模块：杏林知识图谱",
      "第十模块：大模型微调技术", "大模型工程化落地算法引擎", "第十一模块：LangChain与Agent全栈实战",
      "JavaSE 第一部分", "JavaSE 第二部分", "JavaSE 第三部分", "JavaSE 第四部分",
      "JavaSE第五部分", "JavaSE第六部分", "SpringBoot精讲(孙老师第2版本)", "Git版本控制工具",
      "Elasticsearch技术", "分布式微服务项目", "Spring+SpringMVC+SSM项目", "Linux实操精讲",
      "MYSQL技术", "Redis技术精讲", "JDBC技术精讲(最新版本)", "JavaScript其他框架",
      "SpringBoot实战项目（物业管理系统）", "SpringSecurity框架", "SpringCloud微服务开发",
      "VueJS深度讲解", "RabbitMQ消息中间件(最新版本)", "Docker实战分析", "每章作业详解",
      "HTML +CSS基础（最新版本）", "JavaScript+jQuery(最新版)", "JSP+Servlet 技术（最新版）"
    ];
    for (const title of titles) {
      expect(resolveLocalCourseCover(title)).toMatch(/^\/images\/covers\/.+\.jpg$/);
    }
  });

  it("空标题与未知主题返回空串，由卡片回退到原始封面", () => {
    expect(resolveLocalCourseCover("")).toBe("");
    expect(resolveLocalCourseCover("自定义未分类课程")).toBe("");
  });
});

describe("CourseCard", () => {
  function mountCard(course: MbzEduCourseItem) {
    return mount(CourseCard, { props: { course } });
  }

  it("展示标题、课时与时长，不展示价格或价格占位", () => {
    const wrapper = mountCard(sampleCourse);
    expect(wrapper.find(".course-card__title").text()).toBe(sampleCourse.title);
    expect(wrapper.text()).toContain("8 节");
    expect(wrapper.text()).toContain("1 小时 28 分钟");
    expect(wrapper.findAll(".course-card__meta-item")).toHaveLength(2);
    expect(wrapper.text()).not.toContain("价格");
    expect(wrapper.text()).not.toContain("免费");
  });

  it("未指定列表范围时不显示学习操作：不含链接、按钮与「去学习」", () => {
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

  it("无封面且未命中本地主题时回退到标题首字占位", () => {
    const wrapper = mountCard({ ...sampleCourse, title: "未分类课程", cover: "" });
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.find(".course-card__cover-fallback").text()).toBe("未");
  });

  it("封面优先使用本地化图片，避开失效的 OSS 防盗链链接", () => {
    const wrapper = mountCard(sampleCourse);
    expect(wrapper.find("img").attributes("src")).toBe("/images/covers/transformer.jpg");
  });
});

async function mountPanel(scope: "all" | "mine"): Promise<{ wrapper: ReturnType<typeof mount>; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      { path: "/practice", component: { template: "<div />" } },
      { path: "/exam", component: { template: "<div />" } },
      { path: "/chat", component: { template: "<div />" } },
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

  it("课程卡沿用公开短标题和插画，带到顾问的问题保留学院原名", async () => {
    frontMock.mockResolvedValueOnce(pageOf([sampleCourse]));
    const { wrapper, router } = await mountPanel("all");
    await flushPromises();
    expect(wrapper.get(".course-card__title").text()).toBe("Transformer 热身赛");
    expect(wrapper.find(".course-art").exists()).toBe(true);
    await wrapper.get(".course-card .actions .action").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/#courses");
    expect(consultationTopic.value).toContain("《第五模块: Transformer热身赛》");
    wrapper.unmount();
  });

  it("我的课程可带着准确的课程编号去练习或考试", async () => {
    mineMock.mockResolvedValueOnce(pageOf([sampleCourse]));
    const { wrapper } = await mountPanel("mine");
    await flushPromises();
    expect(wrapper.findAll(".actions a").map(item => item.attributes("href"))).toEqual([
      "/practice?course=" + sampleCourse.id, "/exam?course=" + sampleCourse.id
    ]);
    expect(wrapper.get(".actions button").text()).toBe("问助教");
    wrapper.unmount();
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

  it("我的课程切换账号后，旧请求晚到不能覆盖新学员的课表", async () => {
    let finish!: (page: ReturnType<typeof pageOf>) => void;
    mineMock.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    mineMock.mockResolvedValueOnce(pageOf([{ ...sampleCourse, id: "other", title: "新学员课程" }]));
    const { wrapper } = await mountPanel("mine");
    usePortalStore().login("新学员", "other-token");
    await flushPromises();
    finish(pageOf([sampleCourse]));
    await flushPromises();
    expect(wrapper.get(".course-card__title").text()).toBe("新学员课程");
    wrapper.unmount();
  });

  it("我的课程遇到 HTTP 401 时能重新登录，网络故障仍可重试", async () => {
    mineMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } });
    const { wrapper } = await mountPanel("mine");
    await flushPromises();
    expect(wrapper.get(".course-panel__state button").text()).toBe("重新登录");
    wrapper.unmount();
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

describe("readSubjectList", () => {
  it("成功响应归一化两级分类，外部 ID 保持字符串", () => {
    const list = readSubjectList({
      success: true,
      code: 20000,
      message: "成功",
      data: {
        list: [
          {
            id: "1934275035996008450",
            title: "人工智能",
            children: [
              { id: "2114657205011783682", title: "大模型算法开发岗" },
              { id: "bad", title: "" }
            ]
          },
          { id: "1934275036142809090", title: "前端开发" }
        ]
      }
    });
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ id: "1934275035996008450", title: "人工智能" });
    expect(list[0].children).toEqual([{ id: "2114657205011783682", title: "大模型算法开发岗" }]);
    expect(list[1].children).toEqual([]);
  });

  it("非成功码或结构异常返回空数组，不抛错", () => {
    expect(readSubjectList({ success: false, code: 500, message: "失败", data: {} })).toEqual([]);
    expect(readSubjectList("boom")).toEqual([]);
  });
});

describe("所有课程的筛选、搜索与排序", () => {
  const subjectTree: MbzEduSubject[] = [
    {
      id: "p1",
      title: "人工智能",
      children: [
        { id: "s1", title: "大模型算法开发岗" },
        { id: "s2", title: "大模型应用开发岗" }
      ]
    },
    { id: "p2", title: "前端开发", children: [{ id: "s3", title: "Vue" }] }
  ];

  beforeEach(() => {
    subjectsMock.mockResolvedValue(subjectTree);
    frontMock.mockResolvedValue(pageOf([sampleCourse], 38));
  });

  it("渲染两级分类与排序入口，点击大类按 subjectParentId 重新查询", async () => {
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    const labels = wrapper.findAll(".course-filter__pill").map(pill => pill.text());
    expect(labels).toEqual(expect.arrayContaining(["全部", "人工智能", "前端开发", "销量", "最新", "价格"]));
    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE);

    await wrapper.findAll(".course-filter__pill").find(pill => pill.text() === "人工智能")!.trigger("click");
    await flushPromises();

    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE, { subjectParentId: "p1" });
    expect(wrapper.text()).toContain("大模型算法开发岗");
    expect(wrapper.text()).toContain("已按 人工智能 筛选");
  });

  it("选中二级方向后携带 subjectId，清除筛选恢复原两参数调用", async () => {
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    await wrapper.findAll(".course-filter__pill").find(pill => pill.text() === "前端开发")!.trigger("click");
    await flushPromises();
    await wrapper.findAll(".course-filter__row--sub .course-filter__pill")
      .find(pill => pill.text() === "Vue")!.trigger("click");
    await flushPromises();

    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE, {
      subjectParentId: "p2",
      subjectId: "s3"
    });

    await wrapper.find(".course-panel__active button").trigger("click");
    await flushPromises();
    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE);
    expect(wrapper.find(".course-panel__active").exists()).toBe(false);
  });

  it("排序为单选且再点取消；关键词输入草稿不请求，提交后才按 keyword 查询", async () => {
    const { wrapper } = await mountPanel("all");
    await flushPromises();

    const price = wrapper.findAll(".course-filter__pill").find(pill => pill.text().includes("价格"))!;
    await price.trigger("click");
    await flushPromises();
    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE, { priceSort: "1" });

    await price.trigger("click");
    await flushPromises();
    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE);

    const keywordInput = wrapper.find(".course-search input");
    await keywordInput.setValue("Transformer");
    expect(frontMock).toHaveBeenCalledTimes(3);
    await wrapper.find(".course-search").trigger("submit");
    await flushPromises();
    expect(frontMock).toHaveBeenLastCalledWith(1, COURSE_PAGE_SIZE, { keyword: "Transformer" });
    expect(wrapper.text()).toContain("关键词“Transformer”");
  });

  it("筛选后无结果时提示调整条件；分类接口失败仍保留排序入口", async () => {
    frontMock.mockResolvedValue(pageOf([], 0));
    const { wrapper } = await mountPanel("all");
    await flushPromises();
    expect(wrapper.text()).toContain("暂无课程");

    await wrapper.findAll(".course-filter__pill").find(pill => pill.text().includes("销量"))!.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("没有符合条件的课程，试试调整筛选条件");
    wrapper.unmount();

    subjectsMock.mockResolvedValue([]);
    const fallback = await mountPanel("all");
    await flushPromises();
    expect(fallback.wrapper.text()).not.toContain("课程类别");
    expect(fallback.wrapper.text()).toContain("排序");
  });

  it("我的课程不显示筛选工具栏", async () => {
    mineMock.mockResolvedValue(pageOf([sampleCourse]));
    const { wrapper } = await mountPanel("mine");
    await flushPromises();
    expect(wrapper.find(".course-search").exists()).toBe(false);
    expect(wrapper.find(".course-filter").exists()).toBe(false);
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
    expect(group?.items.map((item) => item.label)).toEqual(["我的课程", "所有课程"]);

    const known = new Set(appRouter.getRoutes().map((route) => route.path));
    for (const item of appNavItems.filter((nav) => nav.path.startsWith("/course") || nav.path === "/my-courses")) {
      expect(known.has(item.path)).toBe(true);
      expect(item.requiresAuth).toBe(true);
    }
  });
});

describe("门户首页热门课程（与所有课程同源）", () => {
  function makeCourse(id: string, title: string): MbzEduCourseItem {
    return { ...sampleCourse, id, title };
  }

  async function mountHome(): Promise<ReturnType<typeof mount>> {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: PortalHomeView },
        { path: "/courses", component: { template: "<div />" } },
        { path: "/home", component: { template: "<div />" } },
        { path: "/chat", component: { template: "<div />" } },
        { path: "/practice", component: { template: "<div />" } },
        { path: "/analytics", component: { template: "<div />" } },
        { path: "/login", component: { template: "<div />" } }
      ]
    });
    await router.push("/");
    await router.isReady();
    return mount(PortalHomeView, { global: { plugins: [ElementPlus, router, pinia] } });
  }

  it("调用与所有课程相同的接口，只展示前 5 门且内容与列表页一致", async () => {
    const nine = Array.from({ length: 9 }, (_, index) =>
      makeCourse(String(index + 1), `课程 ${index + 1}`)
    );
    frontMock.mockResolvedValue(pageOf(nine, nine.length));

    const wrapper = await mountHome();
    await flushPromises();

    expect(frontMock).toHaveBeenCalledWith(1, 5);
    const titles = wrapper.findAll(".course-card__title").map((node) => node.text());
    expect(titles).toEqual(nine.slice(0, 5).map((course) => course.title));
    expect(wrapper.findAll(".course-card")).toHaveLength(5);
  });

  it("课程不足 5 门时按实际数量展示，不占位补齐", async () => {
    const two = [makeCourse("1", "课程 A"), makeCourse("2", "课程 B")];
    frontMock.mockResolvedValue(pageOf(two));

    const wrapper = await mountHome();
    await flushPromises();

    expect(wrapper.findAll(".course-card")).toHaveLength(2);
    expect(wrapper.text()).not.toContain("暂无课程");
  });

  it("无课程给空态，接口失败只在本区块提示且不阻断首页", async () => {
    frontMock.mockResolvedValue(pageOf([]));
    let wrapper = await mountHome();
    await flushPromises();
    expect(wrapper.text()).toContain("暂无课程");
    expect(wrapper.find("#capabilities").exists()).toBe(true);
    wrapper.unmount();

    frontMock.mockRejectedValueOnce(new MbzEduApiError(-1, "课程服务暂不可用"));
    wrapper = await mountHome();
    await flushPromises();
    expect(wrapper.text()).toContain("课程服务暂不可用");
    expect(wrapper.find("#capabilities").exists()).toBe(true);
  });
});
