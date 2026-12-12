import { describe, expect, it } from "vitest";

import { API_BASE_URL, ErrorCode, assertStringIds } from "@/api/http";

describe("http 封装（公共层口径）", () => {
  it("baseURL 固定为 /api/v1", () => {
    expect(API_BASE_URL).toBe("/api/v1");
  });

  it("错误码字典与后端 13 个错误码一致", () => {
    expect(ErrorCode.SUCCESS).toBe(0);
    expect(ErrorCode.DAILY_QUOTA_EXCEEDED).toBe(42201);
    expect(ErrorCode.LLM_UNAVAILABLE).toBe(50001);
    expect(ErrorCode.GRADING_DEGRADED).toBe(50003);
  });

  it("外部 ID 是字符串时放行（D-14 精度红线）", () => {
    expect(() =>
      assertStringIds({ courseId: "1947866074820304898", studentId: "009007199254740993" })
    ).not.toThrow();
  });

  it("外部 ID 传 number 时拦截（否则静默丢精度）", () => {
    expect(() => assertStringIds({ courseId: 1947866074820304898 })).toThrow(TypeError);
  });

  it("嵌套结构里的 number ID 同样被拦截", () => {
    expect(() => assertStringIds({ items: [{ videoId: 2038618714734256130 }] })).toThrow(TypeError);
    expect(() => assertStringIds({ params: { studentId: 123 } })).toThrow(TypeError);
  });

  it("非 ID 字段不受影响", () => {
    expect(() => assertStringIds({ page: 1, pageSize: 20, score: 95.5 })).not.toThrow();
  });
});
