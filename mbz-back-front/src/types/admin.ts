/**
 * 管理后台（admin_console）接口契约的 TS 类型。
 *
 * 与后端 `api/contracts/admin.py` 逐字段对齐：
 * - 接口字段一律 camelCase，枚举值与 02 文档 §3 一致；
 * - 外部 ID（courseId / chapterId）原样透传，按字符串处理，不加工；
 * - 时间字段是 ISO 8601 字符串，展示前用 `formatDateTime` 格式化。
 */

/** 知识库类型：营销助手库 / 智能助教库。 */
export type KbType = 'sales' | 'teaching'

/** 资料状态机（后端 documentStatus）。 */
export type DocumentStatus =
  | 'uploaded'
  | 'parsing'
  | 'chunked'
  | 'pending_review'
  | 'rejected'
  | 'embedding'
  | 'published'
  | 'disabled'
  | 'failed'

/** 后台异步任务状态。 */
export type TaskStatus = 'pending' | 'running' | 'succeeded' | 'failed'

/** 审核动作（02 文档 §3.2 reviewAction）。 */
export type ReviewAction = 'submit' | 'approve' | 'reject' | 'withdraw'

/**
 * 管理端功能权限键（02 文档 §7 的 adminPermission 全集）。
 *
 * 会话管理登录后即可使用，无需功能权限；sales.conversations 仅作为冻结契约的
 * 历史键保留在类型里兼容既有账号配置，不参与会话页鉴权。
 */
export type AdminPermission =
  | 'kb.sales'
  | 'kb.teaching'
  | 'kb.review'
  | 'kb.chunks'
  | 'kb.settings'
  | 'kb.overview'
  | 'audit'
  | 'users'
  | 'sales.conversations'
  | 'sales.leads'

/** 会话助手类型：营销助手 / 智能助教（D-17 分表）。 */
export type AssistantType = 'sales' | 'teaching'

/** 会话消息角色（02 文档 §3.2 conversationRole）。 */
export type ConversationRole = 'user' | 'assistant'

/** 会话摘要（按 conversationId + userId 分组）。 */
export interface Conversation {
  conversationId: string
  assistantType: AssistantType
  userId: string | null
  messageCount: number
  firstQuestion: string
  lastActiveAt: string
  createdAt: string
}

/** 会话消息明细。 */
export interface ConversationMessage {
  messageId: string
  conversationId: string
  assistantType: AssistantType
  role: ConversationRole
  message: string
  sources: Array<Record<string, unknown>> | null
  createdAt: string
}

/** 会话列表查询条件。 */
export interface ConversationQuery {
  assistantType: AssistantType
  userId?: string
  startTime?: string
  endTime?: string
  keyword?: string
  page: number
  pageSize: number
}

/** 新增会话首条消息。 */
export interface ConversationCreatePayload {
  assistantType: AssistantType
  role: ConversationRole
  message: string
  userId?: string
  sources?: Array<Record<string, unknown>>
  conversationId?: string
}

/** 追加会话消息。 */
export interface ConversationMessageCreatePayload {
  role: ConversationRole
  message: string
  userId?: string
  sources?: Array<Record<string, unknown>>
}

/** 营销线索状态（02 文档 §3.2 leadStatus）。 */
export type LeadStatus = 'new' | 'following' | 'converted' | 'invalid'

/** 营销线索渠道（02 文档 §3.2 leadChannel）。 */
export type LeadChannel = 'web' | 'wechat' | 'phone' | 'referral' | 'other'

/** 营销线索条目（只读；手机号与微信号已在接口层脱敏）。 */
export interface LeadItem {
  leadId: string
  phone: string | null
  wechat: string | null
  intentSubject: string | null
  intentPosition: string | null
  channel: LeadChannel | null
  status: LeadStatus
  vipReported: boolean
  createdAt: string
}

/** 线索列表查询条件。 */
export interface LeadQuery {
  status?: LeadStatus | ''
  channel?: LeadChannel | ''
  startTime?: string
  endTime?: string
  page: number
  pageSize: number
}

/** 登录后的管理员身份。 */
export interface AdminProfile {
  adminId: string
  username: string
  displayName: string
  /** 生效权限键；为空表示不做前端过滤，全部可见（真正的拦截在后端）。 */
  permissions: string[]
}

export interface AdminLoginRequest {
  username: string
  password: string
}

export interface AdminLoginResponse {
  token: string
  /** 令牌过期时间，ISO 8601 字符串。 */
  expiresAt: string
  profile: AdminProfile
}

/** 后台管理员账号（口令哈希永不下发）。 */
export interface AdminUser {
  adminId: string
  username: string
  displayName: string
  permissions: AdminPermission[]
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

/** 账号列表查询条件。 */
export interface AdminUserQuery {
  keyword?: string
  page: number
  pageSize: number
}

/** 新建账号：口令只在创建时提交。 */
export interface AdminUserCreatePayload {
  username: string
  password: string
  displayName: string
  permissions: AdminPermission[]
}

/** 修改账号：字段缺省表示不改，口令空串同样表示不改。 */
export interface AdminUserUpdatePayload {
  displayName?: string
  permissions?: AdminPermission[]
  isActive?: boolean
  password?: string
}

/** 统一分页信封：page 从 1 起，pageSize 默认 20、上限 100。 */
export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

/** 资料条目。 */
export interface KbDocument {
  documentId: string
  kbType: KbType
  title: string
  fileName: string
  /** 文件扩展名，不含点。 */
  fileExt: string
  /** 文件大小（字节）。 */
  fileSize: number
  storagePath: string
  /** 外部课程 ID，字符串透传，可空。 */
  courseId: string | null
  /** 外部章节 ID，字符串透传，可空。 */
  chapterId: string | null
  pageCount: number
  chunkCount: number
  status: DocumentStatus
  /** 失败原因（仅 failed 时有值）。 */
  errorMessage: string | null
  isEnabled: boolean
  createdBy: string
  reviewedBy: string | null
  reviewedAt: string | null
  reviewComment: string | null
  createdAt: string
  updatedAt: string
}

/** 切片修改请求：编辑正文 / 禁用单条。 */
export interface KbChunkUpdatePayload {
  /** 新正文；传 null 表示不改。 */
  text?: string
  /** 是否参与索引；传 null 表示不改。 */
  isEnabled?: boolean
}

/** 资料修改请求：改标题 / 绑定课程章节 / 启停。 */
export interface KbDocumentUpdatePayload {
  title?: string
  courseId?: string
  chapterId?: string
  isEnabled?: boolean
}

/** 资料切片。 */
export interface KbChunk {
  chunkId: string
  documentId: string
  kbType: KbType
  /** 切片序号。 */
  seq: number
  text: string
  /** 标题层级路径，如 "第 1 章 > 1.1 小节"。 */
  headingPath: string
  /** 页码，MD / TXT 可能为空。 */
  pageNo: number | null
  charCount: number
  isEnabled: boolean
  createdAt: string
  updatedAt: string
}

/** 上传结果。 */
export interface KbUploadResult {
  documentId: string
  taskId: string
  status: DocumentStatus
}

/** 提交审核 / 审核动作的结果。 */
export interface KbDocumentActionResult {
  documentId: string
  status: DocumentStatus
  /** 触发的异步任务（建库等），没有则为 null。 */
  taskId: string | null
}

/** 资料列表查询条件。 */
export interface KbDocumentQuery {
  kbType: KbType
  keyword?: string
  status?: DocumentStatus | ''
  page: number
  pageSize: number
}

/** 异步任务进度。 */
export interface KbTask {
  taskId: string
  kbType: KbType
  documentId: string
  status: TaskStatus
  /** 当前阶段，如 parsing / chunking / embedding。 */
  stage: string
  /** 进度百分比（0~100）。 */
  percent: number
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

/** 索引版本。 */
export interface KbIndexVersion {
  versionId: string
  kbType: KbType
  versionNo: number
  indexDir: string
  modelName: string
  /** 向量维度。 */
  dim: number
  chunkCount: number
  docCount: number
  /** 构建耗时（秒）。 */
  buildSeconds: number
  isActive: boolean
  builtAt: string
}

export interface KbIndexList {
  items: KbIndexVersion[]
  /** 当前生效版本号。 */
  activeVersionNo: number | null
}

/** 全量重建结果。 */
export interface KbRebuildResult {
  versionId: string
  versionNo: number
  taskId: string
}

/** 切换生效版本结果。 */
export interface KbActivateResult {
  versionId: string
  versionNo: number
  isActive: boolean
}

/** 检索命中片段。 */
export interface SearchHit {
  chunkId: string
  documentId: string
  title: string
  headingPath: string
  pageNo: number | null
  text: string
  score: number
  /** 分数是否达到阈值。 */
  passed: boolean
}

export interface KbSearchTestRequest {
  kbType: KbType
  query: string
  topK: number
  threshold: number
}

export interface KbSearchTestResult {
  hits: SearchHit[]
  activeVersionNo: number | null
  threshold: number
  topK: number
}

/** 检索配置。 */
export interface KbSettings {
  kbType: KbType
  /** 相似度阈值，0~1。 */
  threshold: number
  /** 返回条数，1~20。 */
  topK: number
  updatedBy: string | null
  updatedAt: string | null
}

/** 库概览：资料数、切片数、active 版本、模型与阈值。 */
export interface KbOverview {
  kbType: KbType
  /** 检索集合名（sales_kb / teaching_kb）。 */
  collection: string
  /** 当前生效版本号；还没有建库时为 null。 */
  activeVersionNo: number | null
  modelName: string | null
  /** 向量维度。 */
  dim: number | null
  chunkCount: number
  docCount: number
  builtAt: string | null
  /** 构建耗时（秒）。 */
  buildSeconds: number
  threshold: number
  topK: number
}

export interface KbSettingsPayload {
  threshold: number
  topK: number
}
