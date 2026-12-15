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
  /** 模块（课程）归属，用于趋势卡上方的模块切换按钮分组；可能为空串。 */
  courseId?: string
  courseTitle?: string
}

export interface AnalyticsSample {
  totalAnswers: number
  correctAnswers: number
  practiceAnswers: number
  practiceCorrect: number
  practiceAccuracy: number | null
  examAnswers: number
  examCorrect: number
  examAccuracy: number | null
}

export interface TypeStat {
  questionType: string
  right: number
  total: number
  accuracy: number
  averageScore: number
}

export interface WeakPoint {
  chapterId: string
  chapterTitle: string
  accuracy: number
  reason: string
  /** 模块（课程）归属：薄弱点卡片跟随模块切换一起过滤。 */
  courseId?: string
  courseTitle?: string
  answerCount: number
  correctCount: number
  recentAccuracy: number | null
  recentCount: number
  topics: string[]
  typeStats: TypeStat[]
}

export interface AnalyticsBoardResponse {
  profile: StudentProfile
  sample: AnalyticsSample
  trend: MasteryTrendPoint[]
  weakPoints: WeakPoint[]
}
