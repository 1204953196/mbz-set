import { http } from '@/api/http'
import type {
  KbActivateResult,
  KbChunk,
  KbChunkUpdatePayload,
  KbDocument,
  KbDocumentActionResult,
  KbDocumentQuery,
  KbDocumentUpdatePayload,
  KbIndexList,
  KbOverview,
  KbRebuildResult,
  KbSearchTestRequest,
  KbSearchTestResult,
  KbSettings,
  KbSettingsPayload,
  KbTask,
  KbUploadResult,
  KbType,
  PageResult,
  ReviewAction,
} from '@/types/admin'

/**
 * 资料库接口封装。
 *
 * 路径相对 axios 的 baseURL（/api/v1），页面里不出现任何 URL 字符串常量；
 * 统一响应 `{code,message,data,traceId}` 已由 http 拦截器解包，这里直接拿 data。
 */
const KB_BASE = '/admin/kb'

/** 上传资料：multipart，字段名固定 file / kbType / title（+ 可选 courseId / chapterId）。 */
export function uploadKbDocument(form: FormData): Promise<KbUploadResult> {
  return http.post<KbUploadResult>(KB_BASE + '/documents', form)
}

/** 资料列表（服务端分页）。 */
export function fetchKbDocuments(query: KbDocumentQuery): Promise<PageResult<KbDocument>> {
  return http.get<PageResult<KbDocument>>(KB_BASE + '/documents', {
    params: {
      kbType: query.kbType,
      keyword: query.keyword || undefined,
      status: query.status || undefined,
      page: query.page,
      pageSize: query.pageSize,
    },
  })
}

/** 资料详情。 */
export function fetchKbDocument(documentId: string): Promise<KbDocument> {
  return http.get<KbDocument>(KB_BASE + '/documents/' + documentId)
}

/** 提交审核。 */
export function submitKbDocument(documentId: string): Promise<KbDocumentActionResult> {
  return http.post<KbDocumentActionResult>(KB_BASE + '/documents/' + documentId + '/submit')
}

/** 审核：通过 / 驳回（驳回必须带意见）。 */
export function reviewKbDocument(
  documentId: string,
  action: ReviewAction,
  comment: string,
): Promise<KbDocumentActionResult> {
  return http.post<KbDocumentActionResult>(KB_BASE + '/documents/' + documentId + '/review', {
    action,
    comment,
  })
}

/** 删除资料。 */
export function deleteKbDocument(documentId: string): Promise<null> {
  return http.delete<null>(KB_BASE + '/documents/' + documentId)
}

/** 资料切片（服务端分页）。 */
export function fetchKbChunks(
  documentId: string,
  page: number,
  pageSize: number,
): Promise<PageResult<KbChunk>> {
  return http.get<PageResult<KbChunk>>(KB_BASE + '/documents/' + documentId + '/chunks', {
    params: { page, pageSize },
  })
}

/** 编辑切片正文 / 禁用单条；改完资料需重新提审并重建索引。 */
export function updateKbChunk(chunkId: string, payload: KbChunkUpdatePayload): Promise<KbChunk> {
  return http.patch<KbChunk>(KB_BASE + '/chunks/' + chunkId, payload)
}

/** 改标题 / 绑定课程章节 / 启停；启停会触发索引重建。 */
export function updateKbDocument(
  documentId: string,
  payload: KbDocumentUpdatePayload,
): Promise<KbDocument> {
  return http.patch<KbDocument>(KB_BASE + '/documents/' + documentId, payload)
}

/** 库概览：资料数、切片数、active 版本、模型与阈值。 */
export function fetchKbOverview(kbType: KbType): Promise<KbOverview> {
  return http.get<KbOverview>(KB_BASE + '/overview', { params: { kbType } })
}

/** 任务进度。 */
export function fetchKbTask(taskId: string): Promise<KbTask> {
  return http.get<KbTask>(KB_BASE + '/tasks/' + taskId)
}

/** 索引版本列表 + 当前生效版本。 */
export function fetchKbIndexes(kbType: KbType): Promise<KbIndexList> {
  return http.get<KbIndexList>(KB_BASE + '/indexes', { params: { kbType } })
}

/** 全量重建索引，返回任务号用于轮询进度。 */
export function rebuildKbIndex(kbType: KbType): Promise<KbRebuildResult> {
  return http.post<KbRebuildResult>(KB_BASE + '/indexes/rebuild', { kbType })
}

/** 切换生效版本。 */
export function activateKbIndex(versionId: string): Promise<KbActivateResult> {
  return http.post<KbActivateResult>(KB_BASE + '/indexes/' + versionId + '/activate')
}

/** 检索测试：只走向量检索，不调用 LLM。 */
export function searchTestKb(payload: KbSearchTestRequest): Promise<KbSearchTestResult> {
  return http.post<KbSearchTestResult>(KB_BASE + '/search-test', payload)
}

/** 读取检索配置。 */
export function fetchKbSettings(kbType: KbType): Promise<KbSettings> {
  return http.get<KbSettings>(KB_BASE + '/settings/' + kbType)
}

/** 保存检索配置，保存后即时生效。 */
export function saveKbSettings(kbType: KbType, payload: KbSettingsPayload): Promise<KbSettings> {
  return http.put<KbSettings>(KB_BASE + '/settings/' + kbType, payload)
}
