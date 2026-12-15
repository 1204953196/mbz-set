<template>
  <main>
    <header class="section-heading">
      <div class="heading">
        <h1 class="page-heading">AI 答疑助教</h1>
        <router-link v-if="store.source" :to="store.source.to" class="text-link"><Back />{{ store.source.label }}</router-link>
      </div>
      <div class="conversation-actions">
        <button class="text-link" :disabled="store.loading || store.restoring" @click="openHistory">
          <Clock /> 历史记录
        </button>
        <button class="action action--light action--small" @click="newChat"><Plus /> 新对话</button>
      </div>
    </header>
    <div ref="box" class="sheet discussion">
      <ChatWindow ref="chat" :messages="store.messages" :disabled="store.loading || store.restoring" v-model:draft="store.draft"
        placeholder="输入学习问题，或贴一段看不懂的代码…" @send="store.ask">
        <template #empty>
          <div class="welcome">
            <img src="/mark.svg" width="72" height="72" alt="" />
            <h2>今天遇到了什么问题？</h2>
            <p>试试写上课程名和具体知识点，我会结合课件帮你解答。</p>
            <div class="starters">
              <button v-for="q in starters" :key="q" @click="store.ask(q)"><ChatDotRound />{{ q }}<Right /></button>
            </div>
          </div>
        </template>
        <template #status>
          <p v-if="store.loading" role="status"><el-icon class="is-loading"><Loading /></el-icon> 正在查找相关课件…</p>
          <p v-else-if="store.error" role="alert">{{ store.error }} <button class="text-link" @click="store.retry">重试</button></p>
        </template>
      </ChatWindow>
      <p class="note">回答由 AI 生成，重要知识点请核对课件原文。</p>
    </div>
    <el-drawer v-model="historyOpen" title="历史记录" size="min(92vw, 360px)" @close="store.cancelHistory">
      <el-skeleton v-if="store.conversationsLoading && !store.conversations.length" :rows="4" animated />
      <p
        v-else-if="store.conversationsError"
        class="history-note history-note--error"
        role="alert"
      >
        {{ store.conversationsError }}
        <button class="chat-panel__retry" type="button" @click="store.loadConversations()">刷新记录</button>
      </p>
      <el-empty v-else-if="store.conversations.length === 0" description="还没有历史会话" />
      <ul v-if="store.conversations.length" class="history-list" :aria-busy="store.restoring || store.conversationsLoading">
        <li v-for="item in store.conversations" :key="item.conversationId">
          <button
            class="history-item"
            :class="{ 'history-item--active': item.conversationId === session.conversationId }"
            type="button"
            :disabled="store.restoring || store.conversationsLoading"
            @click="selectConversation(item)"
          >
            <span class="history-item__title">{{ conversationTitle(item) }}</span>
            <span class="history-item__meta">
              {{ item.messageCount }} 条消息<template v-if="formatTime(item.lastMessageAt)">
                · {{ formatTime(item.lastMessageAt) }}
              </template>
            </span>
          </button>
        </li>
      </ul>
      <button v-if="store.hasMoreConversations" type="button" class="history-more text-link"
        :disabled="store.restoring || store.conversationsLoading" @click="store.loadConversations(true)">
        {{ store.conversationsLoading ? "正在加载…" : "加载更早的会话" }}
      </button>
    </el-drawer>
  </main>
</template>
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Back, ChatDotRound, Plus, Right, Loading, Clock } from "@element-plus/icons-vue";
import ChatWindow from "@/components/ChatWindow.vue";
import { useTeachingStore } from "@/stores/teaching";
import { useSessionStore } from "@/stores/useSession";
import { usePortalStore } from "@/stores/portal";
import { maskContact } from "@/utils/privacy";
import { COURSE_PAGE_SIZE, fetchMyCourseList, type MbzEduCourseItem } from "@/api/mbzEdu";
import type { TeachingConversationSummary } from "@/api/teaching";

/** 未购课或课程读取失败时的通用问题；有课程时优先展示课程知识点问题 */
const FALLBACK_STARTERS = [
  "Java 中的接口和抽象类有什么区别？",
  "用一个例子解释 MySQL 的联合索引",
  "Transformer 里的注意力机制是怎么工作的？"
];

/**
 * 课程 ID → 该课程的知识点提问（外部 ID 全程按字符串，与 portal/catalog.json 对齐）。
 * 纯查表，不调用 LLM，结果稳定可测；新课程用课程名兜底生成问题。
 */
const COURSE_STARTERS: Readonly<Record<string, readonly string[]>> = {
  "1947866074820304898": ["Transformer 的注意力机制是怎么工作的？", "位置编码在 Transformer 里起什么作用？"],
  "1473766052560158722": ["Java 里的变量和数组怎么用？", "条件语句和循环语句有什么区别？"],
  "1486870786752380930": ["Vue 的响应式数据是怎么更新的？", "Vue 组件之间怎么通信？"],
  "1928275357156421633": ["MySQL 的联合索引怎么用才有效？", "多表关联查询该怎么写？"],
  "2033792899345473538": ["知识库检索在 LangChain 里是怎么串起来的？", "Agent 的工具调用流程是怎样的？"],
  "1592816960908980226": ["Spring Boot 的自动配置是怎么生效的？", "Spring Boot 里怎么管理依赖？"],
  "1517831806391955457": ["JavaScript 怎么处理页面点击事件？", "用 jQuery 怎么选择并修改页面元素？"],
  "1473767671121092610": ["Redis 常用数据类型分别适合什么场景？", "Redis 的缓存过期策略怎么设置？"],
  "2014626224582877186": ["GPU 和 NPU 在推理部署上有什么区别？", "怎么估算大模型推理需要的显存？"],
  "2033791137406443522": ["用 Neo4j 怎么表示实体和关系？", "知识图谱怎么用到问答项目里？"],
  "2047312790451048449": ["LoRA 微调的基本原理是什么？", "微调后的模型怎么用 FastAPI 发布成服务？"],
  "2082005650240622594": ["检索增强（RAG）在智能问答里怎么落地？", "从微调到推理部署要经历哪些步骤？"],
  "1563481814751252481": ["前后端分离项目里接口是怎么设计的？", "页面和后端数据是怎么联调的？"],
  "1534780243352064002": ["队列结构怎么用在银行叫号场景？", "叫号调度算法该怎么设计？"],
  "1568473345446907906": ["零基础学 AI 应用开发该按什么顺序学？", "怎么把学到的模型能力做成应用？"],
  "1571788819375067138": ["MyBatis-Plus 的条件构造器怎么用？", "怎么用 MyBatis-Plus 做增删改查？"],
  "1578993769381367809": ["停车业务的开发流程是怎样的？", "项目里怎么连接前端页面和后端服务？"],
  "1585545070953107457": ["商城项目里订单流程怎么设计？", "页面、后端业务逻辑和 MySQL 是怎么配合的？"],
  "1594643464903094273": ["Git 提交、分支和合并的基本流程是什么？", "多人协作时怎么解决代码冲突？"],
  "1599714081352347650": ["Elasticsearch 的索引是怎么组织的？", "用查询接口怎么做全文检索？"],
  "1623874467156619265": ["在线教育平台为什么要拆分业务服务？", "分布式服务之间怎么调用？"],
  "1634784102478721025": ["Spring 的控制反转（IOC）是什么意思？", "Spring MVC 是怎么处理请求的？"],
  "1653295704915972097": ["Linux 里怎么管理文件和进程？", "常用开发环境命令有哪些？"],
  "1473766052782456834": ["Java 里类和对象是什么关系？", "封装和构造方法该怎么写？"],
  "1473766052836982786": ["Java 中接口和抽象类有什么区别？", "多态在代码里怎么用？"],
  "1473766052883120130": ["ArrayList 和 LinkedList 有什么区别？", "Java 里怎么做文件读写？"],
  "1473766052925063170": ["单例模式怎么写，要注意什么？", "模板方法模式适合什么场景？"],
  "1473766052967006210": ["数组和链表各自适合什么场景？", "怎么根据业务选择合适的数据结构？"],
  "1473767670588416001": ["JDBC 连接数据库的基本步骤是什么？", "怎么防止 SQL 注入？"],
  "1473767670710050817": ["ECharts 图表怎么在页面里接入？", "日期组件该怎么用？"],
  "1473767670965903362": ["物业管理需求怎么转成接口和数据模型？", "后台项目里怎么处理业务校验？"],
  "1473767671007846402": ["Spring Security 怎么做身份认证？", "怎么给用户配置不同的访问权限？"],
  "1473767671158841346": ["服务注册与发现是怎么工作的？", "微服务之间怎么互相调用？"],
  "1486876139040800770": ["RabbitMQ 的队列怎么传递消息？", "怎么用消息队列做应用解耦？"],
  "1486879150530101250": ["怎么构建一个 Docker 镜像？", "容器和镜像有什么区别？"],
  "1507211985778499586": ["这道作业题的思路该怎么拆解？", "复习时怎么独立分析编程问题？"],
  "1516829606630928386": ["CSS 盒模型是怎么计算的？", "常见页面布局有哪些实现方式？"],
  "1528585827788623874": ["Servlet 怎么处理请求和响应？", "JSP 页面和 Servlet 是怎么配合的？"]
};

/** 未收录课程：沿用学习首页「问助教」的同一口径生成问题 */
function courseTitleQuestion(title: string): string {
  return `请用一个具体的例子讲讲「${title.trim()}」的核心知识点。`;
}

/** 我的课程 → 最多 3 条知识点问题；无课程时回退通用问题（纯函数） */
function buildStarters(courses: MbzEduCourseItem[]): string[] {
  const result: string[] = [];
  const add = (question: string) => {
    const value = question.trim();
    if (value && !result.includes(value)) result.push(value);
  };
  for (const course of courses) {
    for (const question of COURSE_STARTERS[course.id] ?? []) add(question);
    if (result.length >= 3) break;
  }
  if (result.length < 3) {
    for (const course of courses) {
      if (course.title?.trim()) add(courseTitleQuestion(course.title));
      if (result.length >= 3) break;
    }
  }
  return result.length > 0 ? result.slice(0, 3) : [...FALLBACK_STARTERS];
}

const starters = ref<string[]>([...FALLBACK_STARTERS]);
const store = useTeachingStore();
const session = useSessionStore();
const portal = usePortalStore();
const historyOpen = ref(false);
const box = ref<HTMLElement>();
const chat = ref<InstanceType<typeof ChatWindow>>();
let startersRevision = 0;

/** 拉取我的课程生成常用问题；读取失败保留通用问题，不打断答疑 */
async function loadStarters(): Promise<void> {
  if (!portal.token) return;
  const current = ++startersRevision;
  try {
    const page = await fetchMyCourseList(1, COURSE_PAGE_SIZE, portal.token);
    if (current === startersRevision) starters.value = buildStarters(page.items);
  } catch {
    // 课程列表不可用时保持通用问题
  }
}
watch([() => portal.account, () => portal.token], () => {
  starters.value = [...FALLBACK_STARTERS];
  void loadStarters();
});
/** 历史列表标题：首条提问；为空时给占位文案 */
function conversationTitle(item: TeachingConversationSummary): string {
  const question = item.firstQuestion?.trim() ?? "";
  return question.length > 0 ? maskContact(question) : "未命名会话";
}

/** 后端时间是 naive UTC（无时区后缀），补 Z 后再按本地时区展示 */
function formatTime(value: string | null): string {
  if (!value) {
    return "";
  }
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const time = new Date(normalized);
  if (Number.isNaN(time.getTime())) {
    return "";
  }
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${time.getMonth() + 1}月${time.getDate()}日 ${pad(time.getHours())}:${pad(time.getMinutes())}`;
}

function openHistory() {
  historyOpen.value = true;
  void store.loadConversations();
}
async function selectConversation(item: TeachingConversationSummary) {
  if (!await store.loadMessages(item.conversationId)) return;
  historyOpen.value = false;
  await scrollEnd();
}
function newChat() {
  store.reset();
  chat.value?.resetDraft();
  box.value?.querySelector("textarea")?.focus();
}
async function scrollEnd() {
  await nextTick();
  const body = box.value?.querySelector(".chat-window__body");
  if (body) body.scrollTop = body.scrollHeight;
}
watch([() => store.messages.length, () => store.loading], scrollEnd);
onBeforeUnmount(store.cancelHistory);
onMounted(() => {
  scrollEnd();
  void loadStarters();
});
</script>
<style scoped>
.section-heading { flex-wrap: wrap; gap: 12px; }
.conversation-actions { display: flex; align-items: center; gap: 16px; }
.conversation-actions .text-link { font-size: 14px; }
.conversation-actions button:disabled, .history-item:disabled { opacity: .6; cursor: wait; }
.history-list { display: grid; gap: 6px; list-style: none; padding: 0; }
.history-more { display: flex; margin: 16px auto; font-size: 14px; }
.history-item { display: grid; width: 100%; gap: 6px; padding: 14px; border-radius: 12px; text-align: left; }
.history-item:hover { background: var(--surface-2); }
.history-item--active { color: var(--brand-dark); background: var(--tint); }
.history-item__title { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.history-item__meta { color: var(--ink-3); font-size: 13px; }
.chat-panel__retry { color: var(--brand-dark); margin-left: 8px; }
.heading { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 21px; }
.discussion { margin-top: 22px; height: max(450px, calc(100dvh - 134px)); display: flex; flex-direction: column; padding: 16px clamp(18px, 5vw, 78px); }
.discussion :deep(.chat-window) { width: min(100%, 850px); margin: auto; }
.discussion :deep(.chat-window__body) { padding: 12px 8px; }
.discussion :deep(.chat-window__item--assistant) { padding-left: 48px; background: url('/mark.svg') left top / 36px no-repeat; }
.discussion :deep(.chat-window__item--assistant .chat-window__bubble) { background: transparent; padding: 6px 0; line-height: 1.9; }
.welcome { width: min(100%, 486px); text-align: center; padding-block: 22px; }
.welcome h2 { margin: 15px 0 8px; font-size: clamp(21px, 2vw, 26px); }
p { color: var(--ink-3); font-size: 14px; }
.starters { margin-top: 28px; display: grid; gap: 10px; }
.starters button { padding: 14px 18px; text-align: left; font-size: 14px; color: var(--ink-2); border-radius: 12px; background: var(--surface-2); display: flex; align-items: center; gap: 10px; }
.starters button:hover { background: var(--tint); color: var(--link); }
.starters svg { width: 18px; flex-shrink: 0; color: var(--brand); }
.starters svg:last-child { margin-left: auto; }
.note { font-size: 12px; margin-top: 12px; text-align: center; }
@media (max-width: 900px) {
  .discussion { height: max(410px, calc(100dvh - 230px)); padding: 12px; margin-top: 16px; }
  .discussion :deep(.chat-window__item--assistant) { padding-left: 0; background: none; }
  .welcome { padding: 6px 0; }
  .welcome img { width: 54px; height: 54px; }
  .starters { margin-top: 16px; }
  .starters button { padding: 11px; }
}
</style>
