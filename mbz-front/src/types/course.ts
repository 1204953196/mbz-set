/**
 * 课程展示类型（组长维护）
 * ------------------------------------------------------------------
 * 「所有课程 / 我的课程 / 工作台推荐课程」三个入口共用同一套展示结构，
 * 数据来自码帮主学院线上接口（见 api/mbzEdu.ts）。
 *
 * 边界：这里只描述展示用的 props，课程字段本身以 MbzEduCourseItem 为准；
 * 课程 ID 一律 string（D-14），duration 是浮点秒且不取整（D-15）。
 */

import type { MbzEduCourseItem } from "@/api/mbzEdu";

/** 课程列表范围：all = 所有课程（公开列表），mine = 我的课程（需登录凭证） */
export type CourseScope = "all" | "mine";

/** 课程卡片 props */
export interface CourseCardProps {
  course: MbzEduCourseItem;
  scope?: CourseScope;
}

/** 课程列表面板 props */
export interface CourseListPanelProps {
  scope: CourseScope;
}
