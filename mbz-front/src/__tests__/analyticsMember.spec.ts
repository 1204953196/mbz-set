/**
 * analyticsApi.memberId 真实实现测试。
 *
 * 课程平台在 token 过期时仍然返回 `code=20000, message="成功"`，只是
 * `data.userInfo` 为 null。若把它当成“成功”，学情页会弹出「成功」当错误提示，
 * 用户完全看不懂。这里固定住“成功但没身份”必须提示重新登录。
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/api/analytics";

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
