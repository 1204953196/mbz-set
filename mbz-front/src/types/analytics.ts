/**
 * analytics 域类型（组员4 拥有实现，组长维护契约类型）。
 * 字段与 api/contracts/analytics.py 逐项对应。
 */

export interface StudentProfile {
  studentId: string
  courseCount: number
  completedVideoCount: number
  totalVideoCount: number
  overallAccuracy: number | null;
  subjectiveAvgScore: number | null;
  lastActiveAt: string | null;
}

export interface MasteryTrendPoint {
  chapterId: string
  chapterTitle: string
  date: string
  accuracy: number
}

export interface WeakPoint {
  chapterId: string
  chapterTitle: string
  accuracy: number
  reason: string
}

export interface AnalyticsBoardResponse {
  profile: StudentProfile
  trend: MasteryTrendPoint[]
  weakPoints: WeakPoint[]
}
