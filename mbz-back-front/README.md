# Healthcare-front

素.问 · 智能问答助手前端。面向企业内部**咨询人员**：以多轮对话的方式提问，
回答逐字返回并附可核对依据，直接呈现给用户。

> 定位为信息咨询工具，回答仅供参考，不构成诊断或处方。

## 技术栈

- Vue 3 + TypeScript（`<script setup>` 组合式 API）
- Element Plus（组件全量引入）
- Vue Router（智能助手单页应用）
- Vite 6（开发服务器 + 构建）
- Axios（REST）+ `fetch` + `ReadableStream`（SSE 流式）

## 快速开始

```powershell
# 1. 安装依赖
npm install

# 2. 确认代理目标指向后端。默认 http://127.0.0.1:8000，端口不同改 .env
#    VITE_BACKEND_URL=http://127.0.0.1:8000

# 3. 启动开发服务器
npm run dev
```

打开 <http://localhost:5173>。

```powershell
# 生产构建（含 vue-tsc 类型检查）
npm run build

# 只做类型检查
npm run type-check
```

## 与后端的关系

后端未开启 CORS，因此前端代码里**始终用相对路径**请求：

- `POST /v1/conversations` —— 新建会话
- `GET  /v1/conversations` —— 会话列表（按条数、发起人过滤）
- `GET  /v1/conversations/{id}` —— 会话详情（含全部轮次、依据、引用）
- `PATCH/DELETE /v1/conversations/{id}` —— 重命名 / 删除
- `POST /v1/conversations/{id}/messages` —— **SSE 流式问答**
- `GET  /health` —— 服务健康检查（页面顶部状态徽标）

开发时由 Vite dev server 代理转发到 `VITE_BACKEND_URL`（见 `vite.config.ts`），
生产环境交给网关做同样的转发。前端因此不需要知道后端主机名，也不涉及跨域。

> 改造前的单轮接口 `/v1/qa/ask` 仍保留在后端，前端已不再调用。

## SSE 事件协议

```
start   {answer_id, conversation_id, turn_index, question}   // 立刻回执
meta    {answer_id, evidence[], retrieval, reliability}      // 依据先上屏
delta   {text}                                               // 逐字追加
done    {turn, conversation}                                 // 收尾替换为正式记录
error   {code, message}                                      // 响应开始后的唯一错误通道
```

## 目录结构

```
src/
├── api/
│   ├── types.ts        # 后端契约的类型定义，逐字段对齐 schemas.py
│   ├── http.ts         # axios 实例 + 错误归一化（RequestError）
│   ├── chat.ts         # 会话 REST + SSE 解析（fetch + ReadableStream）
│   └── qa.ts           # checkHealth（服务状态徽标仍用它）
├── router/index.ts     # 路由：/consult 智能助手（单页）
├── components/
│   ├── ConversationSidebar.vue # 会话列表：新建 / 切换 / 改名 / 删除
│   ├── ChatTurn.vue           # 一轮对话：用户气泡 + 助手气泡（正文/依据/核对细节）
│   ├── ChatComposer.vue       # 输入区：Enter 发送、Shift+Enter 换行、停止生成
│   ├── AnswerBody.vue         # 正文渲染：把 [n] 引用转成可悬浮查看出处的角标
│   ├── EvidenceList.vue       # 依据逐条展示（含已核验 / 页码 / 相关性）
│   ├── VerificationDetails.vue# 折叠的检索/接地/来源，供自查
│   └── ServiceStatus.vue      # 服务健康状态徽标
├── views/
│   └── ChatView.vue           # 主页面：会话侧栏 + 对话流 + 流式状态机
├── constants/labels.ts        # answer_status / reliability 等枚举的中文与颜色映射
├── utils/
│   ├── format.ts              # 时间格式化
│   ├── citations.ts           # 依据 → 引用编号（流式阶段现推 [n] 映射）
│   └── name.ts                # 本机记忆咨询人姓名（localStorage）
├── styles/base.css
├── App.vue                    # 页面骨架（头部导航 / 主体路由出口 / 页脚）
└── main.ts                    # 入口：装配 Element Plus + Router 并挂载
```

> 2026-12-05 精简：原 `legacy/`（被替代的旧实现：单轮问答表单、回答卡片、单条审核弹窗、
> records 接口，不参与构建）已移除，完整备份见上级目录 `_cleanup_backup_20261205.zip`。

## 交互约定

1. **依据先于正文**：`meta` 一到就把依据摆出来，等生成的那几秒不是空白。
2. **停止不等于丢弃**：中断后后端把已生成内容落库，前端立刻重拉详情，
   屏幕上会变成一条带「生成中断」标记的正式记录。
3. **输入法友好**：Enter 发送会判断 `isComposing`，选词的回车不会误发。

## 字段取值（与后端一致）

| 字段 | 取值 |
| --- | --- |
| `answer_status` | `answered` / `insufficient` / `degraded` / `failed` |
| `reliability` | `supported` / `partial` / `insufficient` |
| `answer_source` | `template` / `model` |
| `grounding.verdict` | `grounded` / `weak` / `ungrounded` |
| `retrieval.mode` | `hybrid`（dense 向量 + BM25 稀疏双路）/ `dense`（单路，旧索引自动回退） |
| `retrieval.fusion` | `weighted`（两路归一化加权）/ `rrf`（倒数排名融合，当前未启用）/ `none`（单路） |
| `retrieval.sparse_reserved` | 本轮用掉的「BM25 独有命中」保底名额（0 或 1） |

## 两类来源与混合检索的展示

后端每次回答都会把 `retrieval` 里的 `mode / dense_weight / sparse_weight /
fusion / sparse_reserved / graph_count / literature_count` 一并返回：前者说明 PDF 文献
走的是哪种检索与融合方式，后两个数说明**图谱与 PDF 文献各贡献了几条依据**。
`fusion` 与 `sparse_reserved` 是 recall@k 标定后新增的 optional 字段，已在
`src/api/types.ts` 对齐后端契约；历史记录没有这些字段也能正常渲染
（字段含义见后端 README「检索参数标定」）。

- `ChatTurn.vue`：两者都大于 0 时，助手气泡标出「图谱 + PDF 文献」；`hybrid` 时标出「混合检索」。
- `VerificationDetails.vue`：展开后能看到检索方式、双路权重与「图谱 N 条 + PDF 文献 M 条」，
  两类都命中时额外标「图谱 + 文献综合」。

`src/api/types.ts` 中这些字段为可选，兼容改造前落库的历史记录（后端会补默认值）。
前端不直接调用检索接口，所有过程信息都随问答响应 / SSE `meta` 事件返回。

## 范围说明

提问人不做登录体系（需求明确不含注册登录），仅用 `localStorage` 在本机记忆一个名字，
随请求带给后端做展示与追溯，不代表身份已认证。因此会话列表暂不按登录用户隔离。

管理后台另有账号密码登录：管理人员在 `/admin/login` 输入后端创建的账号，
令牌保存在 `sessionStorage`；系统不提供静态令牌登录入口。
