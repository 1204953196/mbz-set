/**
 * 枚举唯一来源（02 文档 §3、§7、§8）。
 * 注意：接口与 TS 类型中不存在 indefinite / essay，
 * 它们只作为 QUESTION_TYPE_BRANCH 的渲染分支名存在（D-04）。
 */

export type QuestionType = "multi_choice" | "short_answer" | "code_fill" | "scenario";

export type SessionType = "practice" | "chapter_exam";

export type PracticeStatus = "in_progress" | "submitted";

export type ConversationRole = "user" | "assistant";

export type SalesIntent =
  | "direction_guide"
  | "course_intro"
  | "enrollment_faq"
  | "study_faq"
  | "lead_capture";

export type LeadStatus = "new" | "following" | "converted" | "invalid";

export type LeadChannel = "web" | "wechat" | "phone" | "referral" | "other";

/**
 * 前端题型映射（02 文档 §8，唯一转换点）。
 * QuestionRenderer 按此表选择渲染分支；页面禁止自行判断 type === "indefinite"。
 */
export const QUESTION_TYPE_BRANCH: Record<QuestionType, "indefinite" | "essay" | "code" | "scenario"> = {
  multi_choice: "indefinite",
  short_answer: "essay",
  code_fill: "code",
  scenario: "scenario"
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  multi_choice: "不定项选择",
  short_answer: "论述题",
  code_fill: "代码填空",
  scenario: "场景题"
};
