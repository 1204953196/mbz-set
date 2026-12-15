import type { AppNavGroup, AppNavItem, PublicNavItem } from "@/types";

export const publicNavItems: PublicNavItem[] = [
  { key: "home", label: "首页", to: "/", desc: "码帮智" },
  { key: "courses", label: "课程中心", to: "/#courses", desc: "按方向找课" },
  { key: "paths", label: "学习路线", to: "/#capabilities", desc: "从入门到项目实战" },
  { key: "faq", label: "常见问题", to: "/#faq", desc: "上课方式与学习安排" }
];

function page(key: string, label: string, path: string, icon: string, desc: string): AppNavItem {
  return { key, label, icon, desc, path, requiresAuth: true,
    ...(path === "/chat" ? { to: "/chat?tab=teaching", tab: "teaching" } : { to: path }) };
}
export const appNavGroups: AppNavGroup[] = [
  { key: "workspace", label: "学习", items: [
    page("home", "学习首页", "/home", "House", "继续学习"),
    page("teaching", "AI 答疑", "/chat", "ChatDotRound", "带着问题找课件")
  ] },
  { key: "courses", label: "课程", items: [
    page("my-courses", "我的课程", "/my-courses", "Notebook", "已购课程"),
    page("all-courses", "所有课程", "/courses", "Collection", "探索更多课程")
  ] },
  { key: "review", label: "练习与复习", items: [
    page("practice", "自主练习", "/practice", "EditPen", "按已学内容练习"),
    page("exam", "章节考试", "/exam", "Tickets", "检验章节掌握度"),
    page("analytics", "学情报告", "/analytics", "TrendCharts", "找到需要复习的知识点")
  ] }
];
export const appNavItems = appNavGroups.flatMap((group) => group.items);
