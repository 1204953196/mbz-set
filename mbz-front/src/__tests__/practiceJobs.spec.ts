import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { practiceApi } from "@/api/practice";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/api/http", () => ({ request: send, ApiError: class extends Error {} }));

const data = { studentId: "learner", courseId: "course", videos: [{videoId:"v"}] };
const paper = { practiceId: "paper", questions: [{}], status: "in_progress" };
const success = { taskId: "task", status:"succeeded", result:paper };
const keyAt = (i:number) => send.mock.calls[i]![0].headers["Idempotency-Key"];

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  send.mockReset();
  sessionStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

it.each(["current","pendingPaper"] as const)("接回 %s 后重新出题不会取到上一张试卷", async (method) => {
  send.mockRejectedValueOnce(new Error("response lost"));
  await expect(practiceApi.start(data,"")).rejects.toThrow();
  send.mockResolvedValueOnce(method==="current" ? paper : success);
  await practiceApi[method]("learner","practice","");
  send.mockResolvedValueOnce(success);
  await practiceApi.start(data,"");
  expect(keyAt(2)).not.toBe(keyAt(0));
});

it("通信中断后重试保留请求键，其他学生或考试的恢复不影响本次请求",async () => {
  send.mockRejectedValueOnce(new Error("offline"));
  await expect(practiceApi.start(data,"")).rejects.toThrow();
  send.mockResolvedValueOnce(paper).mockResolvedValueOnce(paper).mockResolvedValueOnce(success);
  await practiceApi.current("other","practice","");
  await practiceApi.current("learner","chapter_exam","");
  await practiceApi.start(data,"");
  expect(keyAt(3)).toBe(keyAt(0));
});

it("HTTP 非安全上下文没有 subtle 和 randomUUID 时仍能生成并复用请求键",async () => {
  vi.stubGlobal("crypto", {
    getRandomValues: (bytes: Uint8Array) => webcrypto.getRandomValues(bytes)
  });
  send.mockRejectedValueOnce(new Error("offline"));
  await expect(practiceApi.start(data,"")).rejects.toThrow();
  send.mockResolvedValueOnce(success);
  await practiceApi.start(data,"");
  expect(keyAt(1)).toBe(keyAt(0));
  expect(keyAt(0)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
