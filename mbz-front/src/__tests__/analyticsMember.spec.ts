/**
 * analyticsApi.memberId 真实实现测试。
 *
 * 课程平台在 token 过期时仍然返回 `code=20000, message="成功"`，只是
 * `data.userInfo` 为 null。若把它当成“成功”，学情页会弹出「成功」当错误提示，
 * 用户完全看不懂。这里固定住“成功但没身份”必须提示重新登录。
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/api/analytics";
import { ErrorCode } from "@/api/http";

function mockFetch(body: string): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status: 200 }))
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("analyticsApi.memberId", () => {
  it.each([
    new Response("unauthorized", { status: 401 }),
    new Response('{"code":20081,"data":null}'),
    new Response('{"code":20000,"data":{"userInfo":{"id":"  "}}}')
  ])("会话过期或缺少学员编号时返回可识别的登录错误", async response => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response));
    await expect(analyticsApi.memberId("expired")).rejects.toMatchObject({ code: ErrorCode.UNAUTHORIZED });
  });

  it("网关返回 HTML 时提示重试，不泄露解析异常或误报登录失效", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("<html>Gateway</html>", { status: 502 })));
    await expect(analyticsApi.memberId("valid")).rejects.toThrow("课程平台暂时不可用");
  });

  it("token 失效时提示重新登录，而不是把「成功」当错误", async () => {
    mockFetch('{"success":true,"code":20000,"message":"成功","data":{"userInfo":null}}');

    await expect(analyticsApi.memberId("expired-token")).rejects.toThrow(
      "课程平台登录状态已失效，请重新登录"
    );
  });

  it("返回超出安全范围的雪花 ID 时保留完整字符串", async () => {
    mockFetch(
      '{"success":true,"code":20000,"message":"成功","data":{"userInfo":{"id":2130590644638494722}}}'
    );

    await expect(analyticsApi.memberId("valid-token")).resolves.toBe(
      "2130590644638494722"
    );
  });
});
