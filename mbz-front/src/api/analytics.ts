/**
 * 学情分析接口。
 *
 * 统一走 src/api/http.ts，成功响应已经解包为 data；外部 studentId
 * 始终以字符串传入，避免雪花 ID 精度丢失。
 */

import { ApiError, ErrorCode, request } from "@/api/http";
import { MBZ_EDU_BASE_URL, MBZ_EDU_SUCCESS_CODE, MBZ_EDU_TOKEN_EXPIRED_CODE, readMemberInfo } from "@/api/mbzEdu";
import { parseCourseJson } from "@/utils/courseJson";
import type { AnalyticsBoardResponse } from "@/types";

function expiredSession() {
  return new ApiError(ErrorCode.UNAUTHORIZED, "课程平台登录状态已失效，请重新登录", "");
}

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
      headers: token.trim() ? { token } : undefined,
      silent: true
    });
  },

  /**
   * 从浏览器直连课程平台读取当前会员 ID。
   *
   * 学情页只需要身份信息；直连可以避免本地 Vite 代理受网络策略影响。
   * parseCourseJson 会保留超出 JS 安全范围的雪花 ID。
   */
  async memberId(token: string): Promise<string> {
    if (!token.trim()) throw expiredSession();
    try {
      const response = await fetch(MBZ_EDU_BASE_URL + "/educenter/member/getMemberInfo", {
        headers: { token },
        signal: AbortSignal.timeout(12_000)
      });
      if (response.status === 401 || response.status === 403) throw expiredSession();
      if (!response.ok) throw new Error();
      const payload = parseCourseJson(await response.text()) as { code?: number } | null;
      if (payload?.code === MBZ_EDU_TOKEN_EXPIRED_CODE || payload?.code === ErrorCode.UNAUTHORIZED) {
        throw expiredSession();
      }
      if (payload?.code !== MBZ_EDU_SUCCESS_CODE) throw new Error();
      // token 过期时上游也可能返回 code=20000，但 userInfo 为 null。
      const id = readMemberInfo(payload)?.id?.trim();
      if (!id) throw expiredSession();
      return id;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new Error("课程平台暂时不可用，请稍后重试");
    }
  }
};

export default analyticsApi;
