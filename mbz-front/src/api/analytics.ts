/**
 * 学情分析接口。
 *
 * 统一走 src/api/http.ts，成功响应已经解包为 data；外部 studentId
 * 始终以字符串传入，避免雪花 ID 精度丢失。
 */

import { request } from "@/api/http";
import { parseCourseJson } from "@/api/practiceCatalog";
import type { AnalyticsBoardResponse } from "@/types";

const COURSE_BASE_URL = "https://www.mbz-edu.cn";

export const analyticsApi = {
  /**
   * 读取学情看板。
   *
   * `token` 是课程平台会话：带上它后端才会去课程平台读取真实的已购课程与
   * 课件数；不带时后端退回本地缓存，页面只能看到练习产生的作答数据。
   */
  student(studentId: string, token = ""): Promise<AnalyticsBoardResponse> {
    if (!studentId.trim()) {
      return Promise.reject(new Error("当前登录学员 ID 为空"));
    }
    return request<AnalyticsBoardResponse>({
      method: "GET",
      url: "/analytics/student/" + encodeURIComponent(studentId),
      headers: token.trim() ? { token } : undefined
    });
  },

  /**
   * 从浏览器直连课程平台读取当前会员 ID。
   *
   * 学情页只需要身份信息；直连可以避免本地 Vite 代理受网络策略影响。
   * parseCourseJson 会保留超出 JS 安全范围的雪花 ID。
   */
  async memberId(token: string): Promise<string> {
    if (!token.trim()) {
      throw new Error("课程平台登录凭证为空");
    }
    const response = await fetch(COURSE_BASE_URL + "/educenter/member/getMemberInfo", {
      headers: { token },
      signal: AbortSignal.timeout(12_000)
    });
    const payload = parseCourseJson(await response.text()) as {
      code?: number;
      message?: string;
      data?: { userInfo?: { id?: string | number } | null };
    };
    if (!response.ok || payload.code !== 20000) {
      throw new Error(payload.message || "课程平台登录状态已失效");
    }
    const id = payload.data?.userInfo?.id;
    // token 过期时对方仍返回 code=20000 + message="成功"，只是 userInfo 为 null；
    // 这种“成功但没身份”必须单独判定，否则页面会弹出「成功」当错误提示。
    if (typeof id !== "string" && typeof id !== "number") {
      throw new Error("课程平台登录状态已失效，请重新登录");
    }
    return String(id);
  }
};

export default analyticsApi;
