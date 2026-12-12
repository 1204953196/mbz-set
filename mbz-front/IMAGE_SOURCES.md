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
