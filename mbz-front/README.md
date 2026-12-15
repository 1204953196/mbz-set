# 码帮智 · 学习平台前端

工程使用 Vue 3、Vite、TypeScript、Vue Router、Pinia、Element Plus、Axios 和 ECharts。

## 本地开发

在 `mbz-front` 下执行以下命令。首次安装依赖后可直接启动开发服务器。实际预览地址以 Vite 输出为准。

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run type-check
npm.cmd run test -- --maxWorkers=3 --minWorkers=1
npm.cmd run build
```

Vite 默认使用 5173 端口。`npm.cmd run build` 包含类型检查，结果写入 `dist/`。

联调时请将 `/api/v1` 转发到完整后端 `api.main:app`。课程咨询专用入口 `scripts.sales_assistant` 只注册健康检查与销售接口。若健康检查正常但练习返回 `40400 Not Found`，可在代理目标的 `/openapi.json` 中检查是否有 `/api/v1/practice/available-videos`。

## 访问路径

| 页面 | 路径 | 使用方式 |
| --- | --- | --- |
| 官网 | `/` | 按方向、课程名、岗位或关键词找课，切换学习路线，查看常见问题 |
| 全部公开课 | `/?all=1#courses` | 浏览公开目录，点开课程可带着原始课名咨询 |
| 登录 | `/login` | 码帮主学院账号登录。仅允许跳回已注册的站内学习页，保留课程或回顾参数 |
| 学习首页 | `/home` | 优先续答未交卷的任务，其次是复习建议、已购课程和首次选课。最近作答按提交时间混排 |
| 我的课程 | `/my-courses` | 从已购课程进入练习、章节考试和助教答疑 |
| 所有课程 | `/courses` | 翻阅上游课程列表，查看详情或发起选课咨询 |
| AI 答疑 | `/chat?tab=teaching` | 输入问题和代码、查看课件出处、打开历史会话续聊、返回原来的试卷或学情报告 |
| 自主练习 | `/practice` | 在一个章节选择总时长 45 至 120 分钟的可用课件，支持草稿、提交和回顾 |
| 章节考试 | `/exam` | 选择课程与章节，系统根据非空课件摘要确定范围 |
| 学情报告 | `/analytics` | 查看有效作答、趋势和薄弱章节，带着具体知识点去问助教 |

官网在 `PortalLayout` 内提供访客咨询。收起后可以继续对话，结束或新建会话会清空旧内容并更换会话编号。预约表单需要有效手机号和明确勾选同意。历史地址 `/portal` 和 `/portal/login` 仍会跳回相应公开页面。`/chat` 和旧的 `/chat?tab=sales` 均由助教页接管，未登录时提示登录。

登录后使用 `DefaultLayout`。练习和考试支持 `?course=<课程编号>`、`?resume=1`、`?history=1` 和 `?review=<试卷编号>`，从答疑返回时可加 `&item=<题号>` 自动展开对应题目。只有已购课程可以预选。进入答疑只会预填问题，点击发送后才会发起请求。题面和对话草稿只保留在内存里。作答草稿使用当前标签页的 `sessionStorage`，按学员、任务类型和试卷区分，12 小时后失效。

## 数据与联调

- 首页精选和所有课程共用 `fetchFrontCourseList`，首页按接口顺序展示前 5 门。搜索和方向筛选读取完整公开列表。课程卡不展示价格。`src/views/portal/catalog.json` 对应 `../mbz-back/data/sales_courses.json` 的 38 条记录，用于补充分类、导读和短标题。接口失败时首页会标明正在使用本地目录，接口正常返回空列表时则显示暂无课程。
- 登录与课程列表通过 `src/api/mbzEdu.ts` 连接码帮主学院，默认站点为 `https://www.mbz-edu.cn`，可用 `VITE_MBZ_EDU_BASE` 覆盖。使用 `token` 请求头。学员标识从会员资料读取，缺少身份时不发出答疑请求。退出或切换登录账号会清除答疑、学情和练习状态。
- 练习读取课程、章节和视频时使用 `/practice-upstream`，Vite 开发代理去除前缀后转发到学院。其他业务请求由 `src/api/http.ts` 处理，Vite 将 `/api/v1` 转发到 `http://127.0.0.1:8000`。服务器部署需要相应的反向代理、应用路由回退和可用的后端服务。出题与判分还依赖后端任务处理进程和可用的模型。
- 学情接口返回 `courseId` 和 `courseTitle` 时，可按课程筛选趋势和薄弱点，再点选单个知识点。旧接口缺少归属字段时保留全部数据，不根据课程名猜测归属。
- 列表、学情与答疑有各自的加载和错误处理，接口失败时可分别重试。外部编号使用字符串，长整型在 JSON 解析前保护精度。课程富文本转为纯文本，助教代码块按文本展示。
- `src/config/navigation.ts` 管理公开及学习导航。`src/config/features.ts` 用于检查需求覆盖范围。页面按实际操作组织，研发分工和需求编号只保留在开发资料与测试中。
- 学情报告使用真实登录身份，查询时透传课程平台凭证。练习默认加载第一门已购课程，来自课程页的有效链接优先指定课程。出卷需要学员主动确认。插图、大小和生成提示词见 [图片来源清单](./IMAGE_SOURCES.md)。

## 工程分工与约定

原项目由组长维护工程骨架、公共组件、类型、请求封装、导航与布局。领域开发遵循原分工，公共层变更由公共层维护者统筹。

| 领域 | 对应实现 | 归属 |
| --- | --- | --- |
| 门户、学习首页和课程 | `src/views/portal`、`src/views/workspace`、`src/views/courses`、`src/layouts` | 组长 |
| 自主练习和章节考试 | `src/views/practice`、`src/api/practice.ts`、`src/stores/practice.ts` | 组员 1 |
| 选课与咨询 | `src/components/portal` 及对应营销接口 | 组员 2 与公共层 |
| 答疑助教 | `src/views/chat/TeachingChatPanel.vue`、`src/api/teaching.ts`、`src/stores/teaching.ts` | 组员 3 |
| 学情分析 | `src/views/analytics`、`src/api/analytics.ts`、`src/stores/analytics.ts` | 组员 4 |

页面通过对应的 API 文件发请求，统一业务响应 `{code, message, data, traceId}` 由 HTTP 层解包。学院接口有单独的成功码和响应结构。外部编号保持字符串，课件时长保留浮点秒参与校验，只在显示时进行换算。新增页面需同步维护导航、路由、需求覆盖测试和界面状态。组件参数和事件保持显式 TypeScript 类型，公共题型分支沿用原统一映射。

## 公共组件

| 组件 | 用途 |
| --- | --- |
| `ChatWindow.vue` | 消息、反馈、课件出处与输入框。支持 `prefill`、`v-model:draft`、`send` 和插槽 |
| `ChatReply.vue` | 识别强调、行内代码和围栏代码，使用文本节点渲染，可复制代码 |
| `QuestionRenderer.vue` | 题型渲染、作答与只读回顾。题型映射由 `QUESTION_TYPE_BRANCH` 维护 |
| `ResultPanel.vue` | 总分、答对数量和单题结果 |
| `CourseArt.vue` | 首页、课程列表和学习首页共用的课程封面 |

## 联调检查

1. 以访客身份搜索 Vue.js，打开课程详情并进入咨询，确认未点击发送时不会发起咨询请求。
2. 使用测试账号进入学习首页，检查已购课程、未交卷任务、最近作答与学情概况。
3. 在测试环境打开一份未交卷练习，输入答案后刷新并继续作答。提交后筛选未满分题，带题去问助教，再返回对应试卷。
4. 查看学情趋势和薄弱章节。退出后切换账号，确认旧对话、旧回复和未发出的草稿不会出现在新会话里。
5. 手机宽度下检查顶部导航、搜索、课程咨询、答题卡、提交按钮和图表边界。
