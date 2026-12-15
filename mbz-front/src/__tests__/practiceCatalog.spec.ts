import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorCode } from "@/api/http";
import { practiceCatalog } from "@/api/practiceCatalog";

function mockResponse(body: unknown, status = 200) {
  const send = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", send);
  return send;
}
afterEach(() => vi.unstubAllGlobals());

describe("练习页课程会话", () => {
  it.each([
    [200, { code: 20081, message: "登录过期" }],
    [200, { code: 20000, data: { userInfo: null } }],
    [403, {}]
  ] as const)("失效凭证应引导重新登录（%i %j）", async (status, body) => {
    mockResponse(body, status);
    await expect(practiceCatalog.session("expired")).rejects.toMatchObject({ code: ErrorCode.UNAUTHORIZED });
  });

  it("代理没有返回课程数据时给出明确错误，网络故障不退出登录", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<!doctype html><html></html>")));
    await expect(practiceCatalog.session("token")).rejects.toThrow("课程平台");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(practiceCatalog.courses("token")).rejects.toThrow("课程平台");
  });

  it("已购列表带空请求体，返回的嵌套课程与练习使用同一课程编号", async () => {
    const send = mockResponse({
      code: 20000, data: { items: [{ id: "order", courseId: "2038618714734256130", course: { title: "课" } }] }
    });
    await expect(practiceCatalog.courses("token")).resolves.toEqual([{ id: "2038618714734256130", title: "课" }]);
    expect(send).toHaveBeenCalledWith(expect.stringContaining("/getUsersCourseList/1/8"), expect.objectContaining({
      method: "POST", body: "{}", headers: { token: "token", "Content-Type": "application/json" }
    }));
  });
});
