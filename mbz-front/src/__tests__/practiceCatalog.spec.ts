import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, ErrorCode } from "@/api/http";
import { practiceCatalog } from "@/api/practiceCatalog";

function reply(status: number, raw: string) {
  return { ok: status >= 200 && status < 300, status, text: async () => raw };
}

const nginx405 = "<html>\r\n<head><title>405 Not Allowed</title></head>\r\n<body>\r\n" +
  "<center><h1>405 Not Allowed</h1></center>\r\n<hr><center>nginx</center>\r\n</body>\r\n</html>";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** 断言 promise 必定失败，并把它断言成期望的错误类型。 */
async function failureOf<T>(promise: Promise<unknown>): Promise<T> {
  try {
    await promise;
  } catch (error) {
    return error as T;
  }
  throw new Error("预期请求失败，但实际成功");
}

describe("课程平台代理", () => {
  it("网关把 POST 当静态文件（405 + HTML）时给出部署提示，而不是 JSON 解析原文", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(405, nginx405));
    vi.stubGlobal("fetch", fetchMock);

    const failure = await failureOf<Error>(practiceCatalog.courses("token"));

    expect(failure).toBeInstanceOf(Error);
    expect(failure.message).toContain("课程平台代理未生效");
    expect(failure.message).toContain("405");
    expect(failure.message).not.toContain("<!DOCTYPE");
    expect(fetchMock).toHaveBeenCalledWith("/practice-upstream/eduservice/coursefront/getUsersCourseList/1/8", {
      method: "POST",
      headers: { token: "token", "Content-Type": "application/json" },
      body: "{}",
      redirect: "error",
      signal: expect.any(AbortSignal)
    });
  });

  it("HTTP 200 但返回登录页 HTML 时提示非 JSON 响应", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200, "<!DOCTYPE html><html></html>")));

    await expect(practiceCatalog.session("token")).rejects.toThrow("非 JSON");
  });

  it("网络中断时提示检查代理，而不是 Failed to fetch", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(practiceCatalog.session("token")).rejects.toThrow("无法连接课程平台");
  });

  it("上游返回 401 时仍按登录失效处理", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(401, '{"code":40100}')));

    const failure = await failureOf<ApiError>(practiceCatalog.session("token"));

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure.code).toBe(ErrorCode.UNAUTHORIZED);
  });
});
