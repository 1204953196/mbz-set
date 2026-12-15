import catalog from "./catalog.json";
import { stripHtmlToText, toDurationMinutes, type MbzEduCourseItem } from "@/api/mbzEdu";

// 公开目录与 mbz-back/data/sales_courses.json 逐项对应。展示名和导读供选课使用，咨询时还原平台原名。
export const courses = catalog;
export type PublicCourse = typeof courses[number];
export const categories = [...new Set(courses.map(item => item.category))];

/** 只在编号和原名都匹配时使用同一短标题，避免上游改名后显示过期内容。 */
export function courseTitle(course: { id: string; title: string }): string {
  return courses.find(item => item.id === course.id && item.name === course.title)?.title ?? course.title;
}

/** 实时列表决定课程和顺序，匹配的本地资料只补充分类、导读和短标题。 */
export function publicCourse(item: MbzEduCourseItem): PublicCourse {
  const known = courses.find(course => course.id === item.id && course.name === item.title);
  const minutes = item.duration > 0 ? Math.max(1, Math.round(toDurationMinutes(item.duration))) : null;
  return {
    id: item.id, name: item.title, title: known?.title ?? item.title,
    category: known?.category ?? "其他", direction: known?.direction ?? "",
    level: known?.level ?? (item.lessonNum > 0 ? item.lessonNum + " 节" : "在线课程"),
    summary: stripHtmlToText(item.description) || known?.summary || "课程详情可以向课程顾问咨询。",
    minutes: minutes ?? known?.minutes ?? null
  };
}

export function searchCourses(query: string, category = "", items: PublicCourse[] = courses): PublicCourse[] {
  const normalize = (value: string) => value.toLowerCase().replace(/[\s.]/g, "");
  const keyword = normalize(query);
  const byTitle: PublicCourse[] = [];
  const related: PublicCourse[] = [];
  const matches = (field: string) => normalize(field).includes(keyword);
  for (const course of items) {
    if (category && course.category !== category) continue;
    if (!keyword || matches(course.title) || matches(course.name)) byTitle.push(course);
    else if ([course.category, course.direction, course.level, course.summary].some(matches)) related.push(course);
  }
  return byTitle.concat(related);
}

export function durationText(minutes: number | null): string {
  if (!minutes) return "时长待确认";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? hours + " 小时" : "", rest ? rest + " 分钟" : ""].filter(Boolean).join(" ");
}

export const paths = [
  { label: "前端开发", aim: "从一个静态页面开始，逐步做出能交互的应用。", steps: ["HTML 与 CSS 基础", "JavaScript 与 jQuery", "Vue.js 深度讲解"] },
  { label: "Java 后端", aim: "学会组织代码、操作数据库，再搭建自己的服务。", steps: ["Java SE 编程入门", "MySQL 数据库基础", "Spring Boot 精讲", "Spring Boot 物业管理系统"] },
  { label: "AI 应用", aim: "先理解模型，再学习用知识库和工具解决实际问题。", steps: ["Transformer 热身赛", "杏林知识图谱实战", "LangChain 与 Agent 全栈实战"] }
].map(path => ({ ...path, courses: path.steps.flatMap(title => courses.filter(course => course.title === title)) }));

// 根据学生常见问题和平台现有操作整理。没有明确条款或班期的信息交给顾问确认。
export const faq = [
  {
    question: "课程是直播还是录播？",
    answer: "课程以录播视频为主，可以按自己的时间安排学习，没听懂的部分可以反复看。具体班型的辅导安排可以向课程顾问确认。"
  },
  {
    question: "零基础怎么选第一门课？",
    answer: "喜欢做网页，可以先学 HTML 与 CSS。想做后端，可以从 Java SE 开始。选好方向后，按上面的学习路线查看每一步要学的内容。"
  },
  {
    question: "每天要留出多少时间？",
    answer: "可以先按自己能长期坚持的节奏安排。告诉顾问你每周能学几天、每天有多少空闲时间和想完成的项目，方便一起规划学习顺序。"
  },
  {
    question: "已经买了课，怎么开始练习？",
    answer: "用码帮主学院账号登录，在「我的课程」里点「去练习」，选择同一章节中总时长为 45 到 120 分钟的课件。这是所选课件的时长，和答题用时无关。"
  },
  {
    question: "交卷后还能再看错题吗？",
    answer: "可以。在学习首页的「最近作答」里打开记录，查看作答、参考答案和解析。遇到难题，还可以把题目带给 AI 助教，编辑问题后再发送。"
  }
];
