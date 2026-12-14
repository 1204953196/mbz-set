import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/http")>();
  return { ...actual, request: vi.fn() };
});

import { request } from "@/api/http";
import { practiceApi } from "@/api/practice";
import type { PracticeStartRequest } from "@/types/practice";

const startInput: PracticeStartRequest = {
  studentId: "2038618714734256130",
  courseId: "course-1",
  courseTitle: "第五模块",
  courseDocument: "课件正文",
  videos: []
};

const succeeded = {
  taskId: "task-1",
  status: "succeeded" as const,
  result: { practiceId: "pr_1" },
  error: null
};

let seed = 1;
/** 模拟 http://IP 的非安全上下文：没有 crypto.subtle，也没有 crypto.randomUUID。 */
const insecureCrypto = {
  getRandomValues(bytes: Uint8Array) {
    bytes.forEach((_, index) => {
      bytes[index] = (seed + index) & 0xff;
    });
    seed += 1;
    return bytes;
  }
};

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const keyOf = (call: number): string => {
  const config = vi.mocked(request).mock.calls[call][0];
  return config.headers?.["Idempotency-Key"] as string;
};

beforeEach(() => {
  vi.mocked(request).mockReset();
  sessionStorage.clear();
  seed = 1;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("出题任务键", () => {
  it("部署在 http://IP（无 crypto.subtle）时不再抛 reading 'digest'，并带出任务键", async () => {
    vi.stubGlobal("crypto", insecureCrypto);
    vi.mocked(request).mockResolvedValue(succeeded);

    await expect(practiceApi.start(startInput, "token")).resolves.toEqual({ practiceId: "pr_1" });
    expect(keyOf(0)).toMatch(uuidV4);
  });

  it("失败后重试复用同一个任务键（非安全上下文）", async () => {
    vi.stubGlobal("crypto", insecureCrypto);
    vi.mocked(request).mockRejectedValueOnce(new Error("网络中断")).mockResolvedValue(succeeded);

    await expect(practiceApi.start(startInput, "token")).rejects.toThrow("网络中断");
    await practiceApi.start(startInput, "token");

    expect(keyOf(1)).toBe(keyOf(0));
  });

  it("失败后重试复用同一个任务键（安全上下文走 SHA-256 摘要）", async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error("网络中断")).mockResolvedValue(succeeded);

    await expect(practiceApi.start(startInput, "token")).rejects.toThrow("网络中断");
    await practiceApi.start(startInput, "token");

    expect(keyOf(0)).toMatch(uuidV4);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it("不同输入的键不同（不会把两卷并成一卷）", async () => {
    vi.stubGlobal("crypto", insecureCrypto);
    vi.mocked(request).mockRejectedValue(new Error("网络中断"));

    await expect(practiceApi.start(startInput, "token")).rejects.toThrow();
    await expect(practiceApi.start({ ...startInput, courseTitle: "另一个课程" }, "token")).rejects.toThrow();

    expect(keyOf(0)).not.toBe(keyOf(1));
  });
});
