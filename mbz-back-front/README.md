# 码帮智 · 后台管理系统（mbz-back-front）

教育智能体平台的后台 SPA，对应 D-18 的后台管理范围。视觉体系与门户/学习端
（`mbz-front`）保持一致：浅色画布、白底卡片、品牌青绿强调、同一套圆角与阴影。

## 已落地页面

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/admin/login` | 管理登录 | 管理员账号密码登录，令牌存 `sessionStorage` |
| `/admin/kb/sales` | 营销助手资料库 | 资料上传、审核发布、索引版本、检索测试、检索配置 |
| `/admin/kb/teaching` | 智能助教资料库 | 同上，上传时可绑定外部课程 / 章节 ID |
| `/admin/conversations` | 会话记录 | 营销 / 助教分表会话的查询、新增、消息追加与删除 |
| `/admin/leads` | 预约列表 | 门户咨询提交的预约，只读；联系方式已在接口层脱敏 |
| `/admin/users` | 账号管理 | 后台账号的创建、编辑、启停、删除与权限分配 |

> 后台仅承载上述资料库管理与运维能力；需求范围内的课程、题目、线索等 CRUD 不在本期实现。

## 技术栈

- Vue 3 + TypeScript（`<script setup>` 组合式 API）
- Element Plus（全量引入，中文语言包）
- Vue Router（history 模式）
- Vite 6（开发服务器 + 构建）
- Axios（统一实例 `src/api/http.ts`）

## 快速开始

```powershell
# 1. 安装依赖
npm install

# 2. 确认代理目标指向后端。默认 http://127.0.0.1:8000，端口不同改 .env
#    VITE_BACKEND_URL=http://127.0.0.1:8000

# 3. 启动开发服务器
npm run dev
```

打开 <http://localhost:5173>，未登录时会进入 `/admin/login`。

```powershell
# 生产构建（含 vue-tsc 类型检查）
npm run build

# 只做类型检查
npm run type-check
```

## 与后端的关系

后端未开启 CORS，因此前端始终使用相对路径请求 `/api/v1`，开发时由 Vite
dev server 代理转发，生产环境由网关做同样的转发：

- `POST /api/v1/admin/auth/login` / `logout` / `GET /me` —— 登录、退出与身份
- `/api/v1/admin/kb/*` —— 资料库、切片、审核、索引版本、检索测试与配置
- `/api/v1/admin/conversations*` —— 营销 / 助教会话与消息
- `/api/v1/admin/leads` —— 预约列表（只读）
- `/api/v1/admin/users*` —— 后台账号

请求头携带 `X-Admin-Token`（会话令牌，保存在 `sessionStorage`）。所有接口返回
统一包裹 `{ code, message, data, traceId }`，由 `src/api/http.ts` 的响应拦截器
解包并统一转成可展示的中文错误信息；页面不重复弹提示。

## 视觉与样式约定

样式与 `mbz-front` 对齐，避免后台看起来像另一套系统：

- **令牌**：`src/styles/tokens.css`，主色 `#087f70`，页面底色 `#f5f8f9`，卡片圆角
  16px、面板 20px；只做浅色主题，不做深色反相。
- **基础层**：`src/styles/base.css`，字体、排版默认值、焦点环与细滚动条。
- **Element Plus 皮肤**：`src/styles/element.css`，实色品牌主按钮、白底细描边输入框、
  浅底表头、小圆角标签、浅薄荷分页选中态。
- **页面骨架**：`src/styles/theme.css`，跨页面复用的 `ui-page` / `ui-panel` /
  `ui-toolbar` / `ui-table-panel` / `ui-pagination` 等类。
- **外壳**：`AdminLayout.vue` + `AdminSidebar.vue`，白底侧栏、分组导航、浅薄荷
  选中态、账号区置底；窄屏（≤900px）收进抽屉。登录页版式参考门户端登录页
  （左侧插画、右侧表单的卡片）。

## 目录结构

```
src/
├── api/                    # 接口封装（统一走 api/http.ts）
│   ├── http.ts             # axios 实例、令牌注入、统一解包与错误提示
│   ├── admin.ts            # 登录、账号与身份
│   ├── kb.ts               # 资料库、切片、索引、检索测试与配置
│   ├── conversation.ts     # 会话与消息
│   └── lead.ts             # 预约列表
├── components/
│   └── AdminSidebar.vue    # 侧栏（宽屏常驻 / 抽屉复用）
├── composables/            # useTableHeight / useMediaQuery / useKbTask
├── constants/              # 权限目录、资料状态与任务阶段映射、默认账号
├── router/index.ts         # 路由表与登录门槛
├── styles/                 # tokens / base / element / theme
├── types/
│   ├── admin.ts            # 与 api/contracts/admin.py 对齐的接口类型
│   └── ui.ts               # 侧栏菜单展示类型
├── utils/
│   ├── adminToken.ts       # 会话令牌、账号名、权限清单
│   └── format.ts           # 时间与文件大小格式化
├── views/
│   ├── AdminLayout.vue     # 后台外壳
│   ├── AdminLoginView.vue  # 登录页
│   ├── kb/                 # 资料库页面与抽屉 / 弹窗
│   ├── conversations/      # 会话记录页面与抽屉 / 弹窗
│   ├── leads/              # 预约列表
│   └── users/              # 账号管理
├── App.vue                 # 路由出口
└── main.ts                 # 入口：装配 Element Plus + Router 并挂载
```

## 鉴权与权限

- 路由守卫只判断「本地有没有令牌」，没有则回到 `/admin/login` 并带 `redirect`。
- 菜单是否可见按 `permissions` 判断；后端返回空权限清单时不过滤（避免没有入口）。
- **真正的权限校验始终在后端**：前端过滤只为不给无效入口，接口仍会返回 403。

## 部署

`Dockerfile` 多阶段构建静态产物并用 `nginx.conf` 托管；nginx 负责 SPA 路由回退与
`/api/` 反向代理（容器网络内服务名 `mbz-back`）。
