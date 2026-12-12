# 码帮智 · 前端工程（mbz-front）

> **owner：组长**（工程骨架 + 公共组件 + 类型层 + axios 封装 + 布局 + 页面结构）。
> 各领域页面由对应 owner 在自己的目录内实现，**不得修改** `src/components/`、`src/types/`、`src/api/http.ts`、`src/layouts/`、`src/config/`。

## 技术栈

Vue 3 + Vite + TypeScript + Vue Router + Pinia + Element Plus + Axios + ECharts

## 页面结构：两套壳，职责不重合

| 壳 | 承载 | 定位 | 鉴权 |
|---|---|---|---|
| **门户官网壳** `PortalLayout` | `/`（官网首页）、`/login` | 对外获客层：品牌、能力、课程、师资 + 访客客服入口。**不承载任何登录后的学习功能内容** | 公开 |
| **应用壳** `DefaultLayout` | `/home`、`/chat`、`/practice`、`/exam`、`/analytics` | 登录后的功能工作区：左侧分组导航是功能页之间**唯一**的横向跳转通道 | 见路由口径 |

### 路由口径

| 路径 | 页面 | 鉴权 | owner |
|---|---|---|---|
| `/` | 门户官网首页 | 公开 | 组长 |
| `/login` | 登录页 | 公开 | 组长 |
| `/home` | **登录后工作台**（需求功能目录 + 入口中枢） | 需登录 | 组长 |
| `/chat?tab=sales` | 对话页 · 营销客服标签 | **访客可用** | 组长建外壳 / 组员2 填充内容 |
| `/chat?tab=teaching` | 对话页 · 答疑助教标签 | 需登录 | 组长建外壳 / 组员3 填充内容 |
| `/practice` | 自主练习页 | 需登录 | 组员1 |
| `/exam` | 章节考试页 | 需登录 | 组员1 |
| `/analytics` | 学情看板页 | 需登录 | 组员4 |

### 边界划分（首页与功能页不重合）

- **官网首页**只回答「平台是什么、能做什么、怎么开始」：Hero → 平台能力 → 热门课程 → 名师团队 → 行动召唤。
  不放学习进度、资料库、题目、对话、图表 —— 这些分别归 `/home`、`/analytics`、`/practice`、`/chat`。
- **登录后工作台** `/home` 是功能中枢：功能入口、学习闭环流程、需求功能目录（FR 编号 → 页面入口）。
  它只做**目录与入口**，不复制任何功能页的业务内容。
- **功能页**各自只承载本域：页面开头先列本域功能清单（来自 `src/config/features.ts`），再放业务内容。
- **营销客服只有一处实现**：官网右下角客服浮窗是**纯入口**，跳 `/chat?tab=sales`；官网不内嵌第二套对话。

## 目录与归属

| 路径 | 内容 | owner |
|---|---|---|
| `src/types/` | TS 类型（02 文档 §7 / §8 唯一来源） | 组长 |
| `src/api/http.ts` | axios 实例：统一 baseURL、解包、弹错、注入 X-Trace-Id | 组长 |
| `src/api/{sales,teaching,practice,analytics}.ts` | 各域接口封装 | 对应领域 owner |
| `src/components/` | `ChatWindow` / `QuestionRenderer` / `ResultPanel`（props 已冻结） | 组长 |
| `src/layouts/PortalLayout.vue` | 门户官网壳：顶栏 + 多栏页脚 + 访客客服入口 | 组长 |
| `src/layouts/DefaultLayout.vue` | 应用壳：左侧分组导航 + 顶栏（标题/归属说明/当前学生）+ 内容区 | 组长 |
| `src/config/navigation.ts` | 应用壳导航 + 门户公开导航（**页面结构单一数据源**） | 组长 |
| `src/config/features.ts` | 需求功能目录：能力域 → FR 编号 → 功能 → 页面入口 | 组长 |
| `src/stores/useSession.ts` | 跨域共享状态（studentId / conversationId） | 组长 |
| `src/stores/{sales,teaching,practice,analytics}.ts` | 各域 store 骨架 | 对应领域 owner |
| `src/views/portal/` | 门户官网首页 / 登录页 + 静态占位数据 | 组长 |
| `src/views/workspace/` | 登录后工作台（功能中枢） | 组长 |
| `src/views/chat/ChatPage.vue` | 对话页外壳（双标签 + 按标签鉴权） | 组长 |
| `src/views/chat/SalesChatPanel.vue` | 对话页营销标签内容 | 组员2 |
| `src/views/chat/TeachingChatPanel.vue` | 对话页答疑标签内容 | 组员3 |
| `src/views/placeholder/` | 练习 / 考试 / 看板占位页（owner 交付后替换为自己的页面） | 组长 |
| `src/views/practice*` `src/views/exam*` | 自主练习页 / 章节考试页 | 组员1 |
| `src/views/analytics*` | 学情看板页 | 组员4 |

## 公共组件 props 契约（已冻结，D2）

### ChatWindow

```ts
interface Props {
  messages: ChatMessage[]
  loading?: boolean      // 默认 false
  disabled?: boolean     // 默认 false
  placeholder?: string   // 默认 "请输入内容，Ctrl + Enter 发送"
  emptyText?: string     // 默认 "还没有对话记录"
}
// emit: (event: "send", message: string) => void
```

### QuestionRenderer

```ts
interface Props {
  question: Question
  modelValue?: AnswerValue | null   // v-model
  readonly?: boolean
  showExplanation?: boolean
}
// emit: (event: "update:modelValue", value: AnswerValue) => void
```

### ResultPanel

```ts
interface Props {
  results: GradeResult[]
  totalScore?: number | null
  fullScore?: number       // 默认 100
  correctCount?: number
  questionCount?: number
}
```

## 铁律（01 文档 §3.2 / §10，AGENTS.md §9）

- 请求一律走 `src/api/http.ts`，**禁止页面内裸 axios**
- 统一响应 `{code, message, data, traceId}`，成功时 http 层已解包出 `data`
- 错误提示由 axios 拦截器统一弹出，**页面不重复弹**
- 题型渲染统一 `QuestionRenderer`，分支由 `QUESTION_TYPE_BRANCH` 决定
- 页面**禁止**出现 `questionType === "indefinite"` 这类判断（`indefinite` / `essay` 只存在于映射表与渲染分支）
- 外部 ID 一律 string（`courseId` / `chapterId` / `videoId` / `studentId`），发请求前断言 `typeof id === "string"`
- `durationSeconds` 是浮点秒，**不取整**；分钟由 `durationSeconds / 60` 得出
- props 一律显式 TS interface，**禁止 any**
- 所有列表页必须有 loading / empty / error 三态
- **新增功能页**：在 `src/config/navigation.ts` 加一条导航、在 `src/config/features.ts` 加条目，再实现自己的页面 —— 不要改布局与公共组件

## 命令（Windows PowerShell）

```powershell
npm install
npm run dev        # 开发服务器，/api 代理到 127.0.0.1:8000
npm run type-check # vue-tsc 类型检查
npm run build      # 类型检查 + 生产构建，产物在 dist/
npm run test       # Vitest 单测
```

## 后端联调

先在后端仓库启动服务（默认 8000）：

```powershell
cd ..\mbz-back
.\.venv\Scripts\python.exe -m uvicorn api.main:app --reload
```

Vite 已配置 `/api` 代理到 `http://127.0.0.1:8000`，前端无需额外配置。
