import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ElementPlus from "element-plus";
import { createRouter, createWebHistory, type Router } from "vue-router";

import PortalLoginView from "@/views/portal/PortalLoginView.vue";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import {
  clearSessionAccount,
  readSessionStudentId,
  readSessionToken,
  writeSessionStudentId
} from "@/utils/portalSession";
import { MbzEduAuthError, readLoginToken, readMemberInfo, readMemberInfoText } from "@/api/mbzEdu";

/**
 * 门户登录（走码帮主学院线上账号体系 api/mbzEdu.ts）：
 * - 纯函数：登录响应取 token、会员资料响应取 userInfo
 * - 登录页：手机号密码提交真实接口 -> 记录登录态并进入**登录后工作台 /home**；
 *   带 redirect 时回到原目标页；接口报错或输入为空 -> 不登录
 *
 * 测试一律 mock 掉网络调用，**不真实请求 mbz-edu.cn**。
 */
vi.mock("@/api/mbzEdu", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/mbzEdu")>();
  return {
    ...actual,
    loginWithMobile: vi.fn(),
    fetchMemberInfo: vi.fn()
  };
});

const { loginWithMobile, fetchMemberInfo } = await import("@/api/mbzEdu");
const loginMock = vi.mocked(loginWithMobile);
const memberMock = vi.mocked(fetchMemberInfo);

// 登录态持久化在 sessionStorage，用例之间必须清理，避免相互污染
beforeEach(() => {
  clearSessionAccount();
  loginMock.mockReset();
  memberMock.mockReset();
  memberMock.mockResolvedValue(null);
});

async function mountLogin(): Promise<{ wrapper: ReturnType<typeof mount>; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      { path: "/login", component: { template: "<div />" } },
      { path: "/home", component: { template: "<div />" } },
      { path: "/practice", component: { template: "<div />" } }
    ]
  });
  await router.push("/login");
  await router.isReady();
  const wrapper = mount(PortalLoginView, {
    global: { plugins: [ElementPlus, router, pinia] }
  });
  return { wrapper, router };
}

async function submit(wrapper: ReturnType<typeof mount>, mobile: string, secret: string): Promise<void> {
  const inputs = wrapper.findAll(".portal-sign__input");
  await inputs[0].setValue(mobile);
  await inputs[1].setValue(secret);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

describe("readLoginToken", () => {
  it("成功码 20000 且带 token 时返回 token", () => {
    expect(
      readLoginToken({ success: true, code: 20000, message: "成功", data: { token: "abc123" } })
    ).toBe("abc123");
  });

  it("非成功码时抛出对方返回的中文提示", () => {
    try {
      readLoginToken({ success: false, code: 20001, message: "该用户不存在！", data: {} });
      expect.unreachable("应当抛出 MbzEduAuthError");
    } catch (error) {
      expect(error).toBeInstanceOf(MbzEduAuthError);
      expect((error as MbzEduAuthError).code).toBe(20001);
      expect((error as MbzEduAuthError).message).toBe("该用户不存在！");
    }
  });

  it("成功但缺 token 时抛错", () => {
    expect(() => readLoginToken({ success: true, code: 20000, message: "成功", data: {} })).toThrow(
      MbzEduAuthError
    );
  });

  it("响应体不是对象时抛错", () => {
    expect(() => readLoginToken("boom")).toThrow(MbzEduAuthError);
  });
});

describe("readMemberInfo", () => {
  it("成功且有 userInfo 时取出展示字段", () => {
    expect(
      readMemberInfo({
        success: true,
        code: 20000,
        message: "成功",
        data: { userInfo: { id: "1", nickname: "小明", mobile: "13800000000" } }
      })
    ).toEqual({ id: "1", nickname: "小明", mobile: "13800000000", avatar: undefined, isVip: undefined });
  });

  it("未登录、资料为空或结构不符时返回 null", () => {
    expect(readMemberInfo({ success: true, code: 20000, message: "成功", data: { userInfo: null } })).toBeNull();
    expect(readMemberInfo({ success: false, code: 20081, message: "未登录", data: {} })).toBeNull();
    expect(readMemberInfo(null)).toBeNull();
  });

  it("会员 id 是超出安全范围的数字时保留完整字符串（学员 ID 不能丢精度）", () => {
    const raw = '{"success":true,"code":20000,"message":"成功","data":{"userInfo":{"id":2130590644638494722,"nickname":"小明"}}}';
    expect(readMemberInfoText(raw)?.id).toBe("2130590644638494722");
  });
});

describe("PortalLoginView", () => {
  it("登录成功记录登录态与 token 并进入登录后工作台", async () => {
    loginMock.mockResolvedValue("token-xyz");
    memberMock.mockResolvedValue({ nickname: "小明" });

    const { wrapper, router } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");

    expect(loginMock).toHaveBeenCalledWith("13800000000", "secret");
    const portal = usePortalStore();
    expect(portal.account).toBe("小明");
    expect(portal.token).toBe("token-xyz");
    expect(portal.isLoggedIn).toBe(true);
    expect(readSessionToken()).toBe("token-xyz");
    expect(router.currentRoute.value.path).toBe("/home");
  });

  it("登录成功把会员 ID 写进跨域会话并持久化（答疑/学情按 studentId 归属）", async () => {
    loginMock.mockResolvedValue("token-xyz");
    memberMock.mockResolvedValue({ nickname: "小明", id: "2130590644638494722" });

    const { wrapper } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");

    expect(useSessionStore().studentId).toBe("2130590644638494722");
    expect(readSessionStudentId()).toBe("2130590644638494722");
  });

  it("拿不到会员资料时用手机号作为账号名", async () => {
    loginMock.mockResolvedValue("token-xyz");
    memberMock.mockResolvedValue(null);

    const { wrapper } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");

    expect(usePortalStore().account).toBe("13800000000");
    expect(useSessionStore().studentId).toBe("");
  });

  it("会员昵称为空串时回退到手机号（否则登录成功后又被守卫弹回登录页）", async () => {
    loginMock.mockResolvedValue("token-xyz");
    memberMock.mockResolvedValue({ nickname: "" });

    const { wrapper, router } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");

    expect(usePortalStore().account).toBe("13800000000");
    expect(usePortalStore().isLoggedIn).toBe(true);
    expect(router.currentRoute.value.path).toBe("/home");
  });

  it("带 redirect 时登录后回到原目标页", async () => {
    loginMock.mockResolvedValue("token-xyz");

    const { wrapper, router } = await mountLogin();
    await router.push("/login?redirect=/practice");
    await submit(wrapper, "13800000000", "secret");

    expect(router.currentRoute.value.path).toBe("/practice");
  });

  it("接口返回错误时不登录且停留在登录页", async () => {
    loginMock.mockRejectedValue(new MbzEduAuthError(20001, "该用户不存在！"));

    const { wrapper, router } = await mountLogin();
    await submit(wrapper, "13800000000", "wrong");

    expect(usePortalStore().isLoggedIn).toBe(false);
    expect(readSessionToken()).toBe("");
    expect(router.currentRoute.value.path).toBe("/login");
  });

  it("网络异常时同样不登录", async () => {
    loginMock.mockRejectedValue(new Error("Network Error"));

    const { wrapper } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");

    expect(usePortalStore().isLoggedIn).toBe(false);
  });

  it("手机号或密码为空时不请求接口", async () => {
    const { wrapper } = await mountLogin();
    await submit(wrapper, "", "");

    expect(loginMock).not.toHaveBeenCalled();
    expect(usePortalStore().isLoggedIn).toBe(false);
  });

  it("退出登录后清空账号与 token", async () => {
    loginMock.mockResolvedValue("token-xyz");

    const { wrapper } = await mountLogin();
    await submit(wrapper, "13800000000", "secret");
    const portal = usePortalStore();
    portal.logout();

    expect(portal.account).toBe("");
    expect(portal.token).toBe("");
    expect(portal.isLoggedIn).toBe(false);
    expect(readSessionToken()).toBe("");
    expect(useSessionStore().studentId).toBe("");
    expect(readSessionStudentId()).toBe("");
  });

  it("新会话实例能从 sessionStorage 恢复学员 ID（刷新页面后仍能调用业务接口）", () => {
    writeSessionStudentId("2130590644638494722");
    const pinia = createPinia();
    setActivePinia(pinia);

    expect(useSessionStore().studentId).toBe("2130590644638494722");
  });
});
