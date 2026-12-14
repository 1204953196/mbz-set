/** 组员 1 的冻结练习接口。出题与批改使用独立的等待时限。 */
import { ApiError, request } from "@/api/http";
import type {
  AvailableVideosResponse, ChapterExamRequest, PracticeDetailResponse, PracticeHistoryResponse,
  PracticePendingResponse, PracticeStartRequest, PracticeStartResponse, PracticeSubmitRequest,
  PracticeSubmitResponse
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

// 存储被禁用或已满时，同一页面内仍保留重试所需的幂等键。
const pendingKeys = new Map<string, string>();
function requestKey(key: string): string {
  let id = pendingKeys.get(key);
  if (id) return id;
  try { id = sessionStorage.getItem(key) ?? undefined; } catch { /* 使用内存 */ }
  id ??= crypto.randomUUID();
  pendingKeys.set(key, id);
  try { sessionStorage.setItem(key, id); } catch { /* 使用内存 */ }
  return id;
}

function finishKey(key: string): void {
  pendingKeys.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* 存储不可用 */ }
}

async function inputDigest(input: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(input)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function jobScope(student: string, action: string): Promise<string> {
  return "mbz.practice.job." + await inputDigest([student, action]) + ".";
}

// 页面刷新会中断原来的轮询。接回试卷后，不再用已完成的出题键发起下一卷。
async function finishRecovered(student: string, mode: string): Promise<void> {
  const scope = await jobScope(student, mode === "chapter_exam" ? "chapter-exam" : "start");
  const keys = new Set(pendingKeys.keys());
  try { Object.keys(sessionStorage).forEach(key => keys.add(key)); } catch { /* 使用内存 */ }
  keys.forEach(key => { if (key.startsWith(scope)) finishKey(key); });
}

async function queuedRequest<T>(action: string, data: object, studentId: string, token: string): Promise<T> {
  // 任务键只包含输入摘要，页面单独管理作答草稿。
  const storageKey = await jobScope(studentId, action) + await inputDigest(data);
  const taskId = requestKey(storageKey);
  const authentication = headers(studentId, token);
  const task = await request<TaskResponse<T>>({
    url: root + "/jobs/" + action, method: "POST", data,
    headers: { ...authentication, "Idempotency-Key": taskId }
  });
  try {
    const result = await waitForTask(task, authentication);
    finishKey(storageKey);
    return result;
  } catch (error) {
    if (error instanceof FinishedTaskError) finishKey(storageKey);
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
    if (!task) return null;
    try {
      const paper = await waitForTask(task, authentication);
      await finishRecovered(studentId, sessionType);
      return paper;
    } catch (error) {
      if (error instanceof FinishedTaskError) await finishRecovered(studentId, sessionType);
      throw error;
    }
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
  pending(studentId: string, sessionType: "practice" | "chapter_exam", token: string) {
    return request<PracticePendingResponse>({
      url: root + "/pending", params: { studentId, sessionType }, headers: headers(studentId, token)
    });
  },
  async current(studentId: string, sessionType: "practice" | "chapter_exam", token: string) {
    const paper = await request<PracticeDetailResponse | null>({
      url: root + "/current", params: { studentId, sessionType }, headers: headers(studentId, token)
    });
    if (paper?.status === "in_progress" && paper.questions.length) await finishRecovered(studentId, sessionType);
    return paper;
  },
  detail(practiceId: string, studentId: string, token: string) {
    return request<PracticeDetailResponse>({
      url: root + "/" + encodeURIComponent(practiceId), headers: headers(studentId, token)
    });
  }
};
