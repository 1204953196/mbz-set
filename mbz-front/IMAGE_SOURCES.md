# 图片来源清单

本目录（`public/images/`）下的图片全部来自百度图片（https://imgdata.baidu.com/）的检索结果，
下载后**本地化存放**，页面不热链外部地址。

## 筛选口径

- 丢弃百度标注 `isCopyright != 0` 的结果；
- 丢弃替换地址指向 `copyright.bdstatic.com`（视觉中国等版权图库）的结果；
- 丢弃来源域名属于图库 / 素材站的结果（vcg.com、veer.com、699pic.com、588ku.com、tukuppt.com 等）；
- 丢弃 `adType != 0` 的广告位结果。

**重要**：以上只是自动过滤，**不等于授权**。这些图片的著作权仍属于原始权利人，
来源页见下表。用于对外正式发布前，请逐条确认授权，或换成自有 / 明确可商用的素材。

## 清单

| 文件 | 用途 | 尺寸 | 原始来源站 | 来源页标题 | 百度图片地址 |
|---|---|---|---|---|---|
| `public/images/hero-brand.jpg` | 门户首页 Hero 第 1 屏 · 品牌主张 | 1574×800 | baijiahao.baidu.com | 那个在唐山师范学院学了四年教育技术学(信息技术教育)的女生,毕业十 | https://img2.baidu.com/it/u=562474074,3888209615&fm=253&fmt=auto&app=120&f=JPEG?w=1574&h=800 |
| `public/images/hero-grading.jpg` | 门户首页 Hero 第 2 屏 · AI 批改 | 1422×800 | m.bilibili.com | 【原声】小学语文教师批改作文日常 | https://img2.baidu.com/it/u=19619395,3956227926&fm=253&fmt=auto&app=120&f=JPEG?w=1422&h=800 |
| `public/images/hero-analytics.jpg` | 门户首页 Hero 第 3 屏 · 学情可视化 | 1625×800 | blog.csdn.net | 数据大屏交互设计案例详解 \| 基于smardaten实现智慧交通监测大屏 | https://img2.baidu.com/it/u=4142694249,791392367&fm=253&fmt=auto&app=120&f=JPEG?w=1625&h=800 |
| `public/images/course-go.jpg` | 课程封面 · Go 后端开发实战 | 889×500 | www.bilibili.com | 【go语言】cloudwego | https://img2.baidu.com/it/u=3190748817,4210524397&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500 |
| `public/images/course-frontend.jpg` | 课程封面 · 前端工程化入门 | 896×500 | www.kufanyun.com | web前端开发技术如何影响和设计现代网页体验? - 酷番云知识库 | https://img2.baidu.com/it/u=2669034864,469825069&fm=253&fmt=auto&app=138&f=JPEG?w=896&h=500 |
| `public/images/course-database.jpg` | 课程封面 · 数据库与数据建模 | 1201×800 | blog.csdn.net | 一文了解 gpu 服务器及其在数据中心中的角色 | https://img2.baidu.com/it/u=2850636473,3781437395&fm=253&fmt=auto&app=120&f=JPEG?w=1201&h=800 |
| `public/images/course-interview.jpg` | 课程封面 · 面试冲刺集训营 | 750×500 | www.sohu.com | 猎头内推vs员工内推:留学生如何选择最快拿到面试机会的直通路径? | https://img0.baidu.com/it/u=1858365558,977808371&fm=253&fmt=auto&app=120&f=JPEG?w=750&h=500 |
| `public/images/teacher-chen.jpg` | 名师头像 · 陈老师 | 500×500 | mbd.baidu.com | 教师卡通头像👩‍🏫🎨太可爱啦! | https://img1.baidu.com/it/u=3971627806,1838260837&fm=253&fmt=auto&app=138&f=JPEG?w=500&h=500 |
| `public/images/teacher-lin.jpg` | 名师头像 · 林老师 | 800×800 | mbd.baidu.com | 老师头像卡通版👩‍🏫🎨,你喜欢吗? | https://img2.baidu.com/it/u=3521727046,3712191939&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800 |
| `public/images/teacher-wang.jpg` | 名师头像 · 王老师 | 500×500 | mbd.baidu.com | 老师卡通头像来啦!👩‍🏫🎨 | https://img1.baidu.com/it/u=2350241962,3795821712&fm=253&fmt=auto&app=138&f=JPEG?w=500&h=500 |
| `public/images/teacher-zhao.jpg` | 名师头像 · 赵老师 | 800×800 | mbd.baidu.com | 老师讲课卡通头像🎓来啦! | https://img1.baidu.com/it/u=3094570781,3624587217&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800 |
| `public/images/login-bg.jpg` | 登录页背景 | 1422×800 | mbd.baidu.com | 雅室桌面小盆栽壁纸🌿,一抹绿意盎然🍃 | https://img1.baidu.com/it/u=3237869252,1561607992&fm=253&fmt=auto&app=120&f=JPEG?w=1422&h=800 |
| `public/images/workspace-hero.jpg` | 工作台欢迎条背景 | 1422×800 | baijiahao.baidu.com | 在西南财经大学学了四年金融学,同寝4人毕业4年现 | https://img2.baidu.com/it/u=2738363778,2369504573&fm=253&fmt=auto&app=120&f=JPEG?w=1422&h=800 |
| `public/images/empty-chat.jpg` | 答疑助教 / 营销客服空态插画 | 800×800 | mbd.baidu.com | 这十九个沟通技巧,如果你都学会了,就算你的嘴巴再笨,也能悄悄变蛇牛. | https://img0.baidu.com/it/u=288286343,1034776234&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800 |
| `public/images/empty-practice.jpg` | 自主练习空态插画 | 500×500 | www.zhihu.com | 临近考证,怎么样才能以平常的心态去面对切呢? - 知乎 | https://img1.baidu.com/it/u=1838011239,2510260860&fm=253&fmt=auto&app=138&f=JPEG?w=500&h=500 |
| `public/images/empty-exam.jpg` | 章节考试空态插画 | 667×500 | baijiahao.baidu.com | 全国中高级导游等级考试是什么考试? | https://img1.baidu.com/it/u=299292071,797337921&fm=253&fmt=auto&app=138&f=JPEG?w=667&h=500 |
| `public/images/empty-analytics.jpg` | 学情看板空态插画 | 800×800 | www.sohu.com | 全面揭秘这个职业的真实工作内容 数据分析师是干嘛的? | https://img2.baidu.com/it/u=4069519733,2550882619&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800 |

## 备注

- `course-go.jpg` 是 Go 语言吉祥物（Go gopher），其形象由 Renee French 设计并以 CC BY 3.0 发布，
  对外使用时请保留署名。
- 名师头像统一采用**插画形象**而非真人照片，避免肖像权问题；
  若后续换成真人照片，需另行取得被拍摄者授权。
- 重新挑选时保持同样的筛选口径；删除某张图后记得同步改 `src/views/portal/data.ts` 或对应页面。

## 第二批：码帮主学院官网（www.mbz-edu.cn）

2026-12-12 按需求从 https://www.mbz-edu.cn/ 首页抓取真实课程封面与讲师照片，
压缩后存放于 `public/images/mbz/`，门户首页已改用这批图。

抓取说明：图片托管在阿里云 OSS，有 Referer 防盗链，下载时必须带
`Referer: https://www.mbz-edu.cn/` 与常见浏览器 UA，否则返回 403。

| 文件 | 用途 | 尺寸 | 原始 URL |
|---|---|---|---|
| `public/images/mbz/hero-1.jpg` | 门户 Hero 第 1 屏 | 1600×375 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/mbz/banners/banner-1.png` |
| `public/images/mbz/hero-2.jpg` | 门户 Hero 第 2 屏 | 1600×375 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/mbz/banners/banner-2.png` |
| `public/images/mbz/course-transformer.jpg` | 课程封面 · Transformer 热身赛 | 1000×551 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/2da3e8cfcb8f42fbb8f55cc4131eb1f8.jpg` |
| `public/images/mbz/course-llm-arch.jpg` | 课程封面 · 国产大模型算力架构设计 | 1000×563 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/44fc1db572d5460f9971ab579e6d4039.jpg` |
| `public/images/mbz/course-xinglin.jpg` | 课程封面 · 杏林知识图谱实战 | 1000×562 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/eadfe045eabc4b2995798ed8310ff8dd.jpg` |
| `public/images/mbz/course-langchain.jpg` | 课程封面 · LangChain 与 Agent 全栈实战 | 1000×558 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/05466ce64b0d41e5a0efc301de2398c2.jpg` |
| `public/images/mbz/course-llm-engine.jpg` | 门户 Hero 第 3 屏（学情可视化） | 1000×551 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/c912166a3a0c4633919face46e238ef1.jpg` |
| `public/images/mbz/course-finetune.jpg` | 备用课程封面（未使用） | 1000×562 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/338f2705901b4bb8a6a277f968ce7182.jpg` |
| `public/images/mbz/course-javase-1.png` | 备用课程封面（未使用） | 960×600 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/imgs/e9b43d3fc3ab4677a6959048e9bf37f4.png` |
| `public/images/mbz/course-javase-2.png` | 备用课程封面（未使用） | 960×600 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/imgs/23ad81b6f4c44a369a2b5650e14e2eab.png` |
| `public/images/mbz/teacher-fengchu.jpg` | 名师头像 · 凤雏老师 | 400×400 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/mbz/images/teachers/gj-ls.jpg` |
| `public/images/mbz/teacher-nana.jpg` | 名师头像 · 娜娜老师 | 400×400 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/mbz/images/teachers/xz-ls.jpg` |
| `public/images/mbz/teacher-wang.jpg` | 名师头像 · 王老师 | 400×400 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/mbz/images/teachers/w-ls.jpg` |
| `public/images/mbz/teacher-bruce.jpg` | 名师头像 · Bruce 老师 | 300×300 | `https://gjblog.oss-cn-shenzhen.aliyuncs.com/online/avatar/2022/01/20/a076f044a43f4545af1df22594ea3abb.png` |
| `public/images/mbz/logo.png` | 码帮主学院 Logo（未使用） | 630×180 | `https://bst-xyq.oss-cn-chengdu.aliyuncs.com/logo.png` |

**注意**：讲师头像为真人照片，对外使用前需取得肖像授权；课程封面含第三方品牌标识，同样需确认授权。
第一批百度图片中的 hero / course / teacher 图已不被 `data.ts` 引用，保留仅为回滚方便。

## 第三批：课程封面本地化（替换失效的 OSS 防盗链链接）

2026-12-14：课程列表接口（`src/api/mbzEdu.ts` 的 `fetchFrontCourseList` / `fetchMyCourseList`）返回的
`cover` 是阿里云 OSS 绝对地址（`gjblog.oss-cn-shenzhen.aliyuncs.com`），带 **Referer 防盗链**：
浏览器从本站直连返回 **403**，导致工作台推荐课程、所有课程、我的课程三处 `CourseCard` 封面全部加载失败。
按需求从**百度图片**检索与课程主题相符的横版图，本地化到 `public/images/covers/`，
由 `resolveLocalCourseCover()`（`src/api/mbzEdu.ts`）按课程标题关键词映射到本地封面，
卡片不再请求失效的 OSS 链接。共 26 张，覆盖平台上全部 38 门课程（JavaSE 六部分轮换 3 张）。

筛选口径同第一批：丢弃 `isCopyright != 0`、`adType != 0`、竖版（宽高比 < 1.25）、图库站来源；
下载时带 `Referer: https://image.baidu.com/`；下载后本地化，页面不热链百度地址（避免二次失效）。

| 文件 | 用途 | 尺寸 | 百度图片地址 |
|---|---|---|---|
| `public/images/covers/docker.jpg` | 课程封面 · Docker实战分析 | 5184×3232 | https://img2.baidu.com/it/u=1819096109,3034804200&fm=253&fmt=auto&app=138&f=JPEG?w=802&h=500 |
| `public/images/covers/elasticsearch.jpg` | 课程封面 · Elasticsearch技术 | 3840×2160 | https://img2.baidu.com/it/u=3208855259,1643644183&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500 |
| `public/images/covers/git.jpg` | 课程封面 · Git版本控制工具 | 748×431 | https://img2.baidu.com/it/u=1032027404,2586313427&fm=253&fmt=auto&app=120&f=JPEG?w=710&h=409 |
| `public/images/covers/homework.jpg` | 课程封面 · 每章作业详解 | 2048×1366 | https://img1.baidu.com/it/u=1548588459,2335065314&fm=253&fmt=auto&app=138&f=JPEG?w=750&h=500 |
| `public/images/covers/htmlcss.jpg` | 课程封面 · HTML +CSS基础 | 3543×2365 | https://img0.baidu.com/it/u=2972414428,4218576031&fm=253&fmt=auto&app=138&f=JPEG?w=749&h=500 |
| `public/images/covers/javascript.jpg` | 课程封面 · JavaScript / jQuery | 2880×1800 | https://img1.baidu.com/it/u=4254503424,3150137308&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=500 |
| `public/images/covers/javase-1.jpg` | 课程封面 · JavaSE 第一/四部分 | 800×534 | https://img0.baidu.com/it/u=3659841216,1117303946&fm=253&fmt=auto&app=138&f=JPEG?w=749&h=500 |
| `public/images/covers/javase-2.jpg` | 课程封面 · JavaSE 第二/五部分 | 2134×1585 | https://img0.baidu.com/it/u=2240805498,4222066155&fm=253&fmt=auto&app=120&f=JPEG?w=673&h=500 |
| `public/images/covers/javase-3.jpg` | 课程封面 · JavaSE 第三/六部分 | 4796×3200 | https://img0.baidu.com/it/u=1719797511,2662194831&fm=253&fmt=auto&app=120&f=JPEG?w=749&h=500 |
| `public/images/covers/jdbc.jpg` | 课程封面 · JDBC技术精讲 | 1529×804 | https://img0.baidu.com/it/u=3564733000,2815464670&fm=253&fmt=auto&app=138&f=JPEG?w=951&h=500 |
| `public/images/covers/jspservlet.jpg` | 课程封面 · JSP+Servlet 技术 | 1783×840 | https://img1.baidu.com/it/u=3020891624,1330495602&fm=253&fmt=auto&app=138&f=JPEG?w=1061&h=500 |
| `public/images/covers/knowledge-graph.jpg` | 课程封面 · 杏林知识图谱 | 1920×1080 | https://img1.baidu.com/it/u=432922944,4085444819&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500 |
| `public/images/covers/langchain.jpg` | 课程封面 · LangChain与Agent | 3840×2160 | https://img1.baidu.com/it/u=4267177543,517382258&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500 |
| `public/images/covers/linux.jpg` | 课程封面 · Linux实操精讲 | 2364×1670 | https://img0.baidu.com/it/u=397213298,2482470835&fm=253&fmt=auto&app=120&f=JPEG?w=1132&h=800 |
| `public/images/covers/llm-arch.jpg` | 课程封面 · 国产大模型算力架构设计 | 2730×1430 | https://img0.baidu.com/it/u=667249309,3184063591&fm=253&fmt=auto&app=120&f=JPEG?w=955&h=500 |
| `public/images/covers/llm-engineering.jpg` | 课程封面 · 大模型工程化落地算法引擎 | 4032×2688 | https://img1.baidu.com/it/u=2392767133,1896085703&fm=253&fmt=auto&app=120&f=JPEG?w=750&h=500 |
| `public/images/covers/llm-finetune.jpg` | 课程封面 · 大模型微调技术 | 5280×3168 | https://img2.baidu.com/it/u=4291126254,4193313957&fm=253&fmt=auto&app=138&f=JPEG?w=833&h=500 |
| `public/images/covers/microservices.jpg` | 课程封面 · 分布式微服务 / SpringCloud | 2316×1280 | https://img2.baidu.com/it/u=2444632801,1656261929&fm=253&fmt=auto&app=120&f=JPEG?w=1448&h=800 |
| `public/images/covers/mysql.jpg` | 课程封面 · MYSQL技术 | 5376×3584 | https://img0.baidu.com/it/u=1587681326,786588017&fm=253&fmt=auto&app=120&f=JPEG?w=750&h=500 |
| `public/images/covers/rabbitmq.jpg` | 课程封面 · RabbitMQ消息中间件 | 5379×2367 | https://img1.baidu.com/it/u=1570084777,2857019217&fm=253&fmt=auto&app=138&f=JPEG?w=1136&h=500 |
| `public/images/covers/redis.jpg` | 课程封面 · Redis技术精讲 | 8084×3416 | https://img1.baidu.com/it/u=3779107210,1533800950&fm=253&fmt=auto&app=138&f=JPEG?w=1183&h=500 |
| `public/images/covers/spring.jpg` | 课程封面 · Spring+SpringMVC+SSM | 1024×678 | https://img0.baidu.com/it/u=4212578851,2575480776&fm=253&fmt=auto&app=138&f=JPEG?w=755&h=500 |
| `public/images/covers/springboot.jpg` | 课程封面 · SpringBoot精讲 / 实战 | 2876×1742 | https://img0.baidu.com/it/u=2352433730,4262330061&fm=253&fmt=auto&app=138&f=JPEG?w=825&h=500 |
| `public/images/covers/springsecurity.jpg` | 课程封面 · SpringSecurity框架 | 1027×732 | https://img0.baidu.com/it/u=3700773181,2622774271&fm=253&fmt=auto&app=120&f=JPEG?w=975&h=695 |
| `public/images/covers/transformer.jpg` | 课程封面 · Transformer热身赛 | 1024×768 | https://img1.baidu.com/it/u=1541578013,2809391358&fm=253&fmt=auto&app=138&f=JPEG?w=667&h=500 |
| `public/images/covers/vue.jpg` | 课程封面 · VueJS深度讲解 | 2160×1406 | https://img0.baidu.com/it/u=240070681,2440930308&fm=253&fmt=auto&app=120&f=JPEG?w=768&h=500 |

**对应关系**：工作台「推荐课程」、所有课程页、我的课程页共用 `CourseCard`，
渲染时调用 `resolveLocalCourseCover(title)` 取本地封面；未命中主题才回退原 `cover`（并保留首字占位兜底）。
新增课程若需专属封面，按同一口径补图并在 `COURSE_COVER_RULES` 增加一条关键词规则。
