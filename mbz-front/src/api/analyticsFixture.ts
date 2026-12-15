/** 学情分组及知识点聚焦回归用例，仅由单元测试引用。 */
import type { AnalyticsBoardResponse, MasteryTrendPoint, WeakPoint } from "@/types";

/** 7 个连续日期的固定数据，便于断言最近练习的课程。 */
const DATES = [
  "2026-12-08",
  "2026-12-09",
  "2026-12-10",
  "2026-12-11",
  "2026-12-12",
  "2026-12-13",
  "2026-12-14"
];

interface MockCourse {
  courseId: string;
  courseTitle: string;
  points: Array<{ id: string; title: string; values: number[] }>;
}

const COURSES: MockCourse[] = [
  {
    courseId: "mock-transformer",
    courseTitle: "Transformer 实战",
    points: [
      { id: "t1", title: "1. seq2seq模型架构", values: [38, 52, 47, 63, 58, 51, 22] },
      { id: "t2", title: "2. Transformer 编码器", values: [24, 41, 55, 48, 66, 52, 47] },
      { id: "t3", title: "3. Transformer 解码器", values: [56, 44, 61, 39, 52, 68, 58] },
      { id: "t4", title: "4. 自注意力机制", values: [33, 47, 36, 58, 44, 61, 72] },
      { id: "t5", title: "5. 位置编码与词嵌入", values: [18, 29, 43, 37, 55, 46, 31] }
    ]
  },
  {
    courseId: "mock-ml",
    courseTitle: "机器学习基础",
    points: [
      { id: "m1", title: "1. 变量与数据类型", values: [61, 55, 68, 52, 74, 63, 57] },
      { id: "m2", title: "2. 线性回归与梯度下降", values: [45, 58, 41, 66, 49, 38, 52] },
      { id: "m3", title: "3. 分类与逻辑回归", values: [52, 38, 62, 44, 71, 58, 64] },
      { id: "m4", title: "4. 模型评估与过拟合", values: [27, 42, 35, 51, 46, 59, 43] }
    ]
  },
  {
    courseId: "mock-se",
    courseTitle: "软件工程实践",
    points: [
      { id: "s1", title: "1. 需求分析与用例", values: [49, 62, 54, 71, 60, 66, 58] },
      { id: "s2", title: "2. 设计模式与重构", values: [35, 48, 39, 44, 57, 41, 63] },
      { id: "s3", title: "3. 单元测试与持续集成", values: [66, 51, 73, 58, 45, 69, 61] }
    ]
  }
];

/** 每个知识点的最近一次作答日（用于默认选中模块：最近练过的排前面）。 */
function buildTrend(): MasteryTrendPoint[] {
  const points: MasteryTrendPoint[] = [];
  COURSES.forEach((course) => {
    course.points.forEach((point) => {
      DATES.forEach((date, index) => {
        points.push({
          chapterId: point.id,
          chapterTitle: `${course.courseTitle} · ${point.title}`,
          courseId: course.courseId,
          courseTitle: course.courseTitle,
          date,
          accuracy: point.values[index] / 100
        });
      });
    });
  });
  return points;
}

/** 模拟课程内按正确率升序选取三个薄弱点。 */
function buildWeakPoints(): WeakPoint[] {
  const candidates: Array<{ accuracy: number; answerCount: number; point: WeakPoint }> = [];
  COURSES.forEach((course) => {
    course.points.forEach((point) => {
      const last = point.values[point.values.length - 1];
      if (last >= 60) return;
      const answerCount = 6;
      const correctCount = Math.round((last / 100) * answerCount);
      candidates.push({
        accuracy: last / 100,
        answerCount,
        point: {
          chapterId: point.id,
          chapterTitle: `${course.courseTitle} · ${point.title}`,
          courseId: course.courseId,
          courseTitle: course.courseTitle,
          accuracy: last / 100,
          answerCount,
          correctCount,
          recentCount: 2,
          recentAccuracy: last / 100,
          reason:
            "多选与论述题混考时概念边界容易混淆，建议先回看本节视频的示例推导，再用两道同类多选题确认掌握。",
          topics: ["概念边界", "示例推导"],
          typeStats: [
            {
              questionType: "multi_choice",
              right: 2,
              total: 3,
              accuracy: 2 / 3,
              averageScore: 0.67
            },
            {
              questionType: "short_answer",
              right: 1,
              total: 3,
              accuracy: 1 / 3,
              averageScore: 0.33
            }
          ]
        }
      });
    });
  });
  candidates.sort((a, b) => a.accuracy - b.accuracy || b.answerCount - a.answerCount);
  return COURSES.flatMap(course => candidates
    .filter(item => item.point.courseId === course.courseId)
    .slice(0, 3)
    .map(item => item.point));
}

export function analyticsFixtureBoard(studentId: string): AnalyticsBoardResponse {
  const trend = buildTrend();
  return {
    profile: {
      studentId,
      courseCount: 3,
      completedVideoCount: 9,
      totalVideoCount: 14,
      overallAccuracy:
        trend.reduce((sum, point) => sum + point.accuracy, 0) / trend.length,
      subjectiveAvgScore: 0.72,
      lastActiveAt: "2026-12-14T16:40:00+08:00"
    },
    sample: {
      totalAnswers: 86,
      correctAnswers: 44,
      practiceAnswers: 58,
      practiceCorrect: 28,
      practiceAccuracy: 28 / 58,
      examAnswers: 28,
      examCorrect: 16,
      examAccuracy: 16 / 28
    },
    trend,
    weakPoints: buildWeakPoints()
  };
}
