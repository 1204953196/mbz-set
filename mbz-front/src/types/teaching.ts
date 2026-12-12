/**
 * teaching 域类型（组员3 拥有实现，组长维护契约类型）。
 * 字段与 api/contracts/teaching.py 逐项对应。
 */

export interface SourceRef {
  chapterId: string
  title: string
  headingPath: string
  text: string
  score: number
}

export interface TeachingAskRequest {
  conversationId: string
  studentId: string
  message: string
}

export interface TeachingAskResponse {
  answer: string
  sources: SourceRef[];
  answered: boolean;
}
