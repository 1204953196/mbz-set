/**
 * 学情分析接口。
 *
 * 统一走 src/api/http.ts，成功响应已经解包为 data；外部 studentId
 * 始终以字符串传入，避免雪花 ID 精度丢失。
 */

import { get } from "@/api/http";
import type { AnalyticsBoardResponse } from "@/types";

export const analyticsApi = {
  student(studentId: string): Promise<AnalyticsBoardResponse> {
    if (!studentId.trim()) {
      return Promise.reject(new Error("当前登录学员 ID 为空"));
    }
    return get<AnalyticsBoardResponse>(
      "/analytics/student/" + encodeURIComponent(studentId)
    );
  }
};

export default analyticsApi;
