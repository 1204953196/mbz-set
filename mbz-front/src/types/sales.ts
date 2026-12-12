/**
 * sales 域类型（组员2 拥有实现，组长维护契约类型）。
 * 字段与 api/contracts/sales.py 逐项对应。
 */

import type { SalesIntent } from "./enums";

export interface SalesContext {
  subjectId?: string | null;
  subSubjectId?: string | null;
}

export interface SalesSubject {
  subjectId?: string | null;
  subjectName?: string | null;
  subSubjectId?: string | null;
  subSubjectName?: string | null;
}

export interface SalesCourse {
  courseId: string
  courseName: string
  durationMinutes?: number | null;
  coverUrl?: string | null;
  intro?: string | null;
}

export interface SalesChatRequest {
  conversationId: string
  userId?: string | null;
  message: string
  context: SalesContext;
}

export interface SalesChatResponse {
  reply: string
  intent: SalesIntent | string;
  subject?: SalesSubject | null;
  subSubject?: SalesSubject | null;
  courses: SalesCourse[];
  leadCaptured: boolean;
  leadId?: string | null;
  sessionId?: string | null;
}
