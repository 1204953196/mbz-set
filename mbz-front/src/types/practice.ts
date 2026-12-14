/**
 * practice 域类型（组员1 拥有实现，组长维护契约类型）。
 * 字段与 api/contracts/practice.py 逐项对应。
 */

import type { AnswerValue, GradeResult, Question } from "./common";
import type { PracticeStatus, SessionType } from "./enums";

export interface AvailableVideo {
  videoId: string
  title: string
  durationSeconds: number
  durationMinutes: number
  contentLength: number
  hasContent: boolean
  completed: boolean
}

export interface AvailableVideosResponse {
  videos: AvailableVideo[]
}

export interface VideoRef {
  videoId: string
}

export interface ChapterExamVideoRef {
  videoId: string
  title?: string | null;
  summary?: string | null;
}

export interface PracticeStartRequest {
  studentId: string
  courseId: string
  courseTitle?: string | null;
  courseDocument?: string | null;
  videos: VideoRef[];
}

export interface ChapterExamRequest {
  studentId: string
  chapterId: string
  courseId: string
  courseTitle?: string | null;
  videos: ChapterExamVideoRef[];
}

export interface PracticeStartResponse {
  practiceId: string
  sessionType: SessionType | string;
  totalScore: number | null;
  fullScore: number;
  questions: Question[];
  difficultyDistribution?: Record<string, number>;
}

export interface PracticePendingResponse {
  hasPending: boolean
}

export interface PracticeAnswerInput {
  questionId: string
  answer: AnswerValue | null;
}

export interface PracticeSubmitRequest {
  practiceId: string
  answers: PracticeAnswerInput[];
}

export interface PracticeSubmitResponse {
  practiceId: string
  totalScore: number
  fullScore: number
  correctCount: number
  questionCount: number
  results: GradeResult[];
}

export interface PracticeHistoryItem {
  practiceId: string
  sessionType: SessionType | string;
  courseTitle?: string | null;
  startedAt?: string | null;
  submittedAt?: string | null;
  totalScore: number | null;
  fullScore: number;
  correctCount: number
  questionCount: number
  status: PracticeStatus | string;
}

export interface PracticeHistoryResponse {
  items: PracticeHistoryItem[]
  total: number
  page: number
  pageSize: number
}

export interface PracticeAnswerRecord extends GradeResult {
  answer: AnswerValue | null;
}

export interface PracticeDetailResponse {
  practiceId: string
  studentId: string
  sessionType: SessionType | string;
  courseId?: string | null;
  courseTitle?: string | null;
  chapterId?: string | null;
  videoIds: string[];
  status: PracticeStatus | string;
  totalScore: number | null;
  fullScore: number;
  questions: Question[];
  answers: PracticeAnswerRecord[];
  difficultyDistribution?: Record<string, number>;
}
