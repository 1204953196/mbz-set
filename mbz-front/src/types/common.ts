/**
 * 通用类型（02 文档 §7 唯一来源，组长维护）。
 * 所有外部 ID 一律 string —— 上游雪花 ID 超 JS 安全整数，用 number 会静默丢精度（D-14）。
 */

import type { QuestionType } from "./enums";

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T | null
  traceId: string
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface QuestionOption {
  label: string
  text: string
}

/**
 * 视频条目：字段来自既有课程系统接口（02 文档 §6.1.1）。
 * videoId / courseId / chapterId 一律 string（D-14）。
 * durationSeconds 是浮点秒，不是整数（D-15）。
 */
export interface VideoItem {
  videoId: string
  courseId: string
  chapterId: string
  title: string
  durationSeconds: number
  durationMinutes: number
  courseDocument: string | null
  summary: string | null
  sortOrder: number
  hasContent: boolean
  completed: boolean
}

export interface ReferenceAnswer {
  indexes?: number[]
  values?: string[]
  points?: string[]
}

export interface Question {
  reviewDegraded?: boolean;
  questionId: string
  questionType: QuestionType
  videoId?: string | null
  stem: string
  options?: QuestionOption[]
  code?: string | null
  blanks?: string[]
  scenario?: string | null
  referenceAnswer: ReferenceAnswer
  explanation: string
  /** 审核确认的实际难度：基础 / 应用 / 综合；只用于展示。 */
  difficulty?: string | null
}

export interface GradeResult {
  questionId: string
  isCorrect: boolean
  score: number
  feedback: string
  reference: string
  explanation?: string
}

/**
 * 学生作答：多选为下标数组，主观题为字符串，代码填空为字符串数组。
 * 与后端 PracticeAnswerInput.answer 同形（02 文档 §6.4）。
 */
export type AnswerValue = number[] | string | string[];
