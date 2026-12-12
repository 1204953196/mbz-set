/** 组员 1 的冻结练习接口。出题与批改使用独立的等待时限。 */
import { ApiError, request } from "@/api/http";
import type {
  AvailableVideosResponse, ChapterExamRequest, PracticeDetailResponse, PracticeHistoryResponse,
  PracticeStartRequest, PracticeStartResponse, PracticeSubmitRequest, PracticeSubmitResponse
} from "@/types/practice";

const root = "/practice";
const modelTimeout = 180_000;
const headers = (studentId: string, token: string) => ({
  "X-Student-Id": studentId, ...(token ? { token } : {})
});

interface TaskResponse<T> {
  taskId: string
  status: "queued" | "running" | "succeeded" | "failed"
  result: T | null
  error: { code: number; message: string } | null
}

async function queuedRequest<T>(action: string, data: object, studentId: string, token: string): Promise<T> {
  // 浏览器只保存任务键和输入哈希。重试同一操作会接回原任务，不保存正文、作答或 token。
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([action, studentId, data])));
  const storageKey = "mbz.practice.job." + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const taskId = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
  sessionStorage.setItem(storageKey, taskId);
  const authentication = headers(studentId, token);
  const task = await request<TaskResponse<T>>({
    url: root + "/jobs/" + action, method: "POST", data,
    headers: { ...authentication, "Idempotency-Key": taskId }
  });
  try {
    const result = await waitForTask(task, authentication);
    sessionStorage.removeItem(storageKey);
    return result;
  } catch (error) {
    if (error instanceof FinishedTaskError) sessionStorage.removeItem(storageKey);
    throw error;
  }
}

class FinishedTaskError extends ApiError {}

async function waitForTask<T>(task: TaskResponse<T>, authentication: ReturnType<typeof headers>): Promise<T> {
  const deadline = Date.now() + modelTimeout;
  while (task.status === "queued" || task.status === "running") {
    if (Date.now() >= deadline) throw new Error("后台仍在处理，再次操作会继续查询同一任务");
    await new Promise<void>(resolve => window.setTimeout(resolve, 1500));
    task = await request<TaskResponse<T>>({ url: root + "/jobs/" + task.taskId, headers: authentication });
  }
  if (task.status === "failed" && task.error) {
    throw new FinishedTaskError(task.error.code, task.error.message, "");
  }
  if (task.result === null) throw new Error("后台任务未返回有效结果");
  return task.result;
}

export const practiceApi = {
  async pendingPaper(studentId: string, sessionType: string, token: string) {
    const authentication = headers(studentId, token);
    const task = await request<TaskResponse<PracticeStartResponse> | null>({
      url: root + "/jobs/current", params: { sessionType }, headers: authentication
    });
    return task ? waitForTask(task, authentication) : null;
  },
  available(studentId: string, courseId: string, token: string) {
    return request<AvailableVideosResponse>({
      url: root + "/available-videos", params: { studentId, courseId }, headers: headers(studentId, token)
    });
  },
  start(data: PracticeStartRequest, token: string) {
    return queuedRequest<PracticeStartResponse>("start", data, data.studentId, token);
  },
  exam(data: ChapterExamRequest, token: string) {
    return queuedRequest<PracticeStartResponse>("chapter-exam", data, data.studentId, token);
  },
  submit(data: PracticeSubmitRequest, studentId: string, token: string) {
    return queuedRequest<PracticeSubmitResponse>("submit", data, studentId, token);
  },
  history(studentId: string, sessionType: string, page: number, token: string) {
    return request<PracticeHistoryResponse>({
      url: root + "/history", params: { studentId, sessionType, page, pageSize: 10 },
      headers: headers(studentId, token)
    });
  },
  current(studentId: string, sessionType: "practice" | "chapter_exam", token: string) {
    return request<PracticeDetailResponse | null>({
      url: root + "/current", params: { studentId, sessionType }, headers: headers(studentId, token)
    });
  },
  detail(practiceId: string, studentId: string, token: string) {
    return request<PracticeDetailResponse>({
      url: root + "/" + encodeURIComponent(practiceId), headers: headers(studentId, token)
    });
  }
};
