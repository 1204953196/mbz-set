import type { DocumentStatus, TaskStatus } from '@/types/admin'

/**
 * 资料库状态的展示映射。
 *
 * 后端只给英文枚举值，中文标签与配色集中在这里，
 * 页面只按 `status` 取标签，不在各处散落 if/else。
 */

/** 与 Element Plus 的 tag type 对齐。 */
export type TagKind = 'primary' | 'success' | 'info' | 'warning' | 'danger'

export interface StatusMeta {
  /** 中文标签。 */
  label: string
  /** tag 配色。 */
  tag: TagKind
}

/** 资料状态 → 中文标签。 */
export const DOCUMENT_STATUS_META: Record<DocumentStatus, StatusMeta> = {
  uploaded: { label: '已上传', tag: 'info' },
  parsing: { label: '解析中', tag: 'warning' },
  chunked: { label: '已切块', tag: 'primary' },
  pending_review: { label: '待审核', tag: 'warning' },
  rejected: { label: '已驳回', tag: 'danger' },
  embedding: { label: '向量化中', tag: 'warning' },
  published: { label: '已发布', tag: 'success' },
  disabled: { label: '已停用', tag: 'info' },
  failed: { label: '失败', tag: 'danger' },
}

/** 任务状态 → 中文标签。 */
export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  pending: { label: '排队中', tag: 'info' },
  running: { label: '执行中', tag: 'warning' },
  succeeded: { label: '已完成', tag: 'success' },
  failed: { label: '失败', tag: 'danger' },
}

/**
 * 任务阶段 → 中文标签。
 *
 * 后端阶段名随流水线演进，这里覆盖已知的几个；
 * 未收录的直接原样展示，不猜语义。
 */
export const TASK_STAGE_LABELS: Record<string, string> = {
  upload: '上传',
  uploaded: '上传',
  parsing: '解析',
  parse: '解析',
  chunking: '切块',
  chunked: '切块',
  embedding: '向量化',
  indexing: '建索引',
  publishing: '发布',
  published: '发布',
  done: '完成',
}

const FALLBACK: StatusMeta = { label: '未知', tag: 'info' }

/** 取资料状态标签；后端出现未定义值时不报错，退回「未知」。 */
export function documentStatusMeta(status: DocumentStatus | string): StatusMeta {
  return DOCUMENT_STATUS_META[status as DocumentStatus] ?? FALLBACK
}

/** 取任务状态标签。 */
export function taskStatusMeta(status: TaskStatus | string): StatusMeta {
  return TASK_STATUS_META[status as TaskStatus] ?? FALLBACK
}

/** 取任务阶段的中文名；未收录的阶段原样返回。 */
export function taskStageLabel(stage: string | null | undefined): string {
  if (!stage) return '—'
  return TASK_STAGE_LABELS[stage] ?? stage
}

/** 资料状态下一步可执行的动作。 */
export function reviewActionFor(status: DocumentStatus | string): 'submit' | 'approve' | 'reject' | null {
  if (status === 'chunked' || status === 'rejected') return 'submit'
  if (status === 'pending_review') return 'approve'
  return null
}
