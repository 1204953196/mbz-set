<!--
  对话页 · 答疑标签（组员3 拥有实现）。
  页面结构：渐变横幅（标题 + 入口 + 手势插画）→ 对话区（消息流 + 溯源折叠）。
  历史会话：右侧抽屉列出该学生历史提问，点开后恢复消息流并沿用同一 conversationId 续聊。
-->
<template>
  <div class="chat-panel">
    <section class="chat-hero">
      <div class="chat-hero__text">
        <p class="chat-hero__eyebrow">AI 答疑助教</p>
        <h2 class="chat-hero__title">不懂就问，答案可溯源</h2>
        <p class="chat-hero__sub">基于课件检索作答，回答会附带章节路径与原文出处</p>
        <div class="chat-hero__actions">
          <el-button type="primary" round @click="focusComposer">开始提问</el-button>
          <el-button
            type="primary"
            plain
            round
            :disabled="store.loading || restoring"
            @click="startNew"
          >+ 新对话</el-button>
          <el-button round :disabled="restoring" @click="openHistory">历史记录</el-button>
        </div>
      </div>

      <div class="chat-hero__art" aria-hidden="true">
        <img
          class="chat-hero__mascot"
          src="/images/teaching/einstein-bust.png"
          alt=""
          width="132"
          height="167"
        />
      </div>
    </section>

    <div v-if="messages.length === 0 && !store.loading" class="chat-panel__starters">
      <el-button
        v-for="question in starterQuestions"
        :key="question"
        size="small"
        round
        plain
        @click="send(question)"
      >{{ question }}</el-button>
    </div>

    <div ref="chatRef" class="chat-panel__chat">
      <ChatWindow
        :messages="messages"
        :loading="store.loading && messages.length === 0"
        :disabled="store.loading || restoring"
        placeholder="关于课件，想问什么？Ctrl + Enter 发送"
        empty-text="问问课件里的知识点，回答会附带原文出处"
        @send="send"
      />
    </div>

    <p v-if="store.loading && messages.length > 0" class="chat-panel__note" role="status">
      正在检索课件并生成回答…
    </p>
    <p v-else-if="restoring" class="chat-panel__note" role="status">
      正在加载历史会话…
    </p>
    <p v-else-if="store.error" class="chat-panel__note chat-panel__note--error" role="alert">
      {{ store.error }}
      <button class="chat-panel__retry" type="button" :disabled="store.loading" @click="retry">
        重试
      </button>
    </p>

    <el-drawer v-model="historyOpen" title="历史记录" size="340px">
      <el-skeleton v-if="store.conversationsLoading" :rows="4" animated />
      <p
        v-else-if="store.conversationsError"
        class="history-note history-note--error"
        role="alert"
      >
        {{ store.conversationsError }}
        <button class="chat-panel__retry" type="button" @click="refreshConversations">重试</button>
      </p>
      <el-empty v-else-if="store.conversations.length === 0" description="还没有历史会话" />
      <ul v-else class="history-list">
        <li v-for="item in store.conversations" :key="item.conversationId">
          <button
            class="history-item"
            :class="{ 'history-item--active': item.conversationId === session.conversationId }"
            type="button"
            :disabled="restoring"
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
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";

import { fetchMemberInfo } from "@/api/mbzEdu";
import type { TeachingConversationSummary, TeachingHistoryMessage } from "@/api/teaching";
import ChatWindow from "@/components/ChatWindow.vue";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import { useTeachingStore } from "@/stores/teaching";
import type { ChatMessage } from "@/types";

/**
 * 答疑标签（owner：组员3）。
 *
 * 页面结构口径：
 * - 需登录：studentId / conversationId 来自跨域会话 store，路由守卫已拦未登录直达；
 * - 请求走 stores/teaching.ask → api/teaching.sendTeachingAsk → api/http 统一实例；
 * - 历史会话走 api/teaching.listTeachingConversations / listTeachingMessages（只读）；
 * - 选中历史会话后只切换 conversationId，续聊仍用现有 POST /teaching/ask
 *   （后端按 conversationId 取最近消息作为多轮上下文）；
 * - 消息流复用公共组件 ChatWindow，助手消息携带 SourceRef 溯源（02 文档 §7）；
 * - 检索置信度不足时后端返回固定兜底话术（answered=false），这里原样展示；
 * - 主界面不展示 FR 编号清单，功能说明只在页面文案里说明。
 */
const store = useTeachingStore();
const session = useSessionStore();
const portal = usePortalStore();

/**
 * 预设问题：按资料库里的真实课程 PDF 主题预设（知识图谱 / LangGraph / MCP / Agent）。
 * 这些词能在课件原文里检索到，避免点了预设却命中兜底话术。
 */
const starterQuestions: readonly string[] = [
  "LangGraph 的核心概念是什么？",
  "MCP 和 Agent 是什么关系？",
  "知识图谱是怎么构建的？"
];

const messages = ref<ChatMessage[]>([]);
/** 发送失败的那条消息文本，用于重试（失败时用户消息仍留在消息流里） */
const failedText = ref<string>("");
const chatRef = ref<HTMLElement | null>(null);
/** 历史抽屉开关 */
const historyOpen = ref<boolean>(false);
/** 正在恢复某次历史会话的消息 */
const restoring = ref<boolean>(false);

/** 生成 length 位十六进制随机串（ID 形状：{前缀}_{12 位 hex}） */
function randomHex(length: number): string {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, length);
}

function newConversationId(): string {
  return `conv_${randomHex(12)}`;
}

function newMessageId(): string {
  return `msg_${randomHex(12)}`;
}

/** 首次发送前才生成会话 ID（打开页面不产生空会话） */
function ensureConversation(): void {
  if (session.conversationId.length === 0) {
    session.setConversationId(newConversationId());
  }
}

/**
 * 确保跨域会话里有当前学员 ID。
 *
 * 正常登录流程已写入；这里兜底"登录时有 token 但没拿到会员资料"或旧版本
 * 登录会话（sessionStorage 里只有 token / 账号名），否则请求会带空
 * studentId，被后端按游客拒绝（400）。补取失败返回 false，由调用方提示重新登录。
 */
async function ensureStudentId(): Promise<boolean> {
  if (session.studentId.trim().length > 0) {
    return true;
  }
  if (portal.token.trim().length === 0) {
    return false;
  }
  const profile = await fetchMemberInfo(portal.token);
  const studentId = profile?.id ?? "";
  if (studentId.length === 0) {
    return false;
  }
  session.setStudentId(studentId);
  return true;
}

/** 历史列表标题：首条提问；为空时给占位文案 */
function conversationTitle(item: TeachingConversationSummary): string {
  const question = item.firstQuestion?.trim() ?? "";
  return question.length > 0 ? question : "未命名会话";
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

function toChatMessage(record: TeachingHistoryMessage): ChatMessage {
  return {
    id: record.messageId,
    role: record.role,
    content: record.message,
    sources: record.sources ?? undefined,
    createdAt: record.createdAt ?? undefined
  };
}

function refreshConversations(): void {
  void store.loadConversations(session.studentId);
}

function openHistory(): void {
  historyOpen.value = true;
  refreshConversations();
}

/** 「开始提问」把光标放进输入框（消息区滚动由 ChatWindow 自己维护） */
function focusComposer(): void {
  chatRef.value?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
}

/** 用后端返回的消息恢复消息流；失败时返回 false 并保留当前会话 */
async function restoreMessages(conversationId: string): Promise<boolean> {
  restoring.value = true;
  try {
    const items = await store.loadMessages(conversationId, session.studentId);
    if (items === null) {
      return false;
    }
    messages.value = items.map(toChatMessage);
    return true;
  } finally {
    restoring.value = false;
  }
}

async function selectConversation(item: TeachingConversationSummary): Promise<void> {
  if (restoring.value || store.loading) {
    return;
  }
  if (item.conversationId === session.conversationId) {
    historyOpen.value = false;
    return;
  }
  const restored = await restoreMessages(item.conversationId);
  if (!restored) {
    return;
  }
  session.setConversationId(item.conversationId);
  failedText.value = "";
  store.reset();
  historyOpen.value = false;
  await nextTick();
  scrollToBottom();
}

/** 换新对话：清空消息流、换新的 conversationId，并把光标放回输入框 */
function startNew(): void {
  messages.value = [];
  failedText.value = "";
  store.reset();
  session.setConversationId(newConversationId());
  focusComposer();
}

async function send(text: string): Promise<void> {
  const content = text.trim();
  if (content.length === 0 || store.loading || restoring.value) {
    return;
  }
  ensureConversation();
  messages.value = [
    ...messages.value,
    { id: newMessageId(), role: "user", content, createdAt: new Date().toISOString() }
  ];
  failedText.value = "";
  await request(content);
}

/** 重试：用户消息已在消息流里，这里只重发请求，不再追加一条 */
async function retry(): Promise<void> {
  const content = failedText.value;
  if (content.length === 0 || store.loading) {
    return;
  }
  failedText.value = "";
  await request(content);
}

async function request(content: string): Promise<void> {
  if (!(await ensureStudentId())) {
    ElMessage.error("登录身份缺失或已失效，请重新登录");
    failedText.value = content;
    return;
  }
  const response = await store.ask(content);
  if (response === null) {
    // 错误提示已由 http 拦截器统一弹出，这里只留重试入口
    failedText.value = content;
    return;
  }
  const answer = response.answer?.trim() ?? "";
  messages.value = [
    ...messages.value,
    {
      id: newMessageId(),
      role: "assistant",
      content: answer.length > 0 ? answer : "这次没收到回答，换个问法再试一次。",
      sources: response.sources ?? [],
      createdAt: new Date().toISOString()
    }
  ];
  // 首轮问答后会话才落库，这里刷新列表让新会话/时间戳同步
  refreshConversations();
}

/** 新消息到达后把消息区滚到底（ChatWindow 只负责渲染，滚动由使用方驱动） */
function scrollToBottom(): void {
  const body = chatRef.value?.querySelector<HTMLElement>(".chat-window__body");
  if (body) {
    body.scrollTop = body.scrollHeight;
  }
}

watch(messages, async () => {
  await nextTick();
  scrollToBottom();
});

onMounted(async () => {
  // 学员 ID 未就绪时先补取，再拉历史会话（否则查询参数 studentId 为空）
  if (!(await ensureStudentId())) {
    return;
  }
  await store.loadConversations(session.studentId);
  // 刷新页面后沿用当前 conversationId，把已存在的消息流恢复出来
  if (session.conversationId.length > 0) {
    await restoreMessages(session.conversationId);
  }
});
</script>

<style scoped>
.chat-panel {
  display: flex;
  flex-direction: column;
  min-height: 520px;
}

/* ---------- 顶部横幅 ---------- */
.chat-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: 22px 26px;
  overflow: hidden;
  background: linear-gradient(115deg, #e8f2ff 0%, #f7fbff 58%, #e6f4ff 100%);
  border: 1px solid #d8eafe;
  border-radius: var(--radius-card);
}

.chat-hero::after {
  content: "";
  position: absolute;
  top: -90px;
  right: -60px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(59, 130, 246, 0.16) 0%, transparent 70%);
  pointer-events: none;
}

.chat-hero__text {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.chat-hero__eyebrow {
  margin: 0;
  color: var(--link);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
}

.chat-hero__title {
  margin: 6px 0 0;
  color: var(--ink);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.chat-hero__sub {
  margin: 6px 0 0;
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.5;
}

.chat-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.chat-hero__art {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 156px;
  flex-shrink: 0;
}

/* 白色柔光垫在吉祥物背后，让它从渐变底色上“浮”起来 */
.chat-hero__art::before {
  content: "";
  position: absolute;
  inset: 12px -8px -12px -8px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0) 68%
  );
  pointer-events: none;
}

.chat-hero__mascot {
  position: relative;
  z-index: 1;
  display: block;
  width: 132px;
  height: auto;
  filter: drop-shadow(0 10px 20px rgba(37, 99, 235, 0.16));
  /* 底部渐隐，避免半身像出现生硬裁切线 */
  -webkit-mask-image: linear-gradient(to bottom, #000 84%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 84%, transparent 100%);
}

/* ---------- 开场问题 ---------- */
.chat-panel__starters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: var(--space-3) 0 var(--space-2);
}

/* ---------- 对话区 ---------- */
.chat-panel__chat {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding-top: var(--space-2);
}

.chat-panel__chat :deep(.chat-window) {
  min-height: 0;
}

.chat-panel__note {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding-top: var(--space-2);
  font-size: 12px;
  line-height: 1.4;
  color: var(--ink-3);
}

.chat-panel__note--error {
  color: var(--red-ink);
}

.chat-panel__retry {
  padding: 2px 4px;
  border: none;
  border-radius: var(--radius-control);
  background: none;
  color: var(--link);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.chat-panel__retry:hover:not(:disabled) {
  color: var(--blue-hover);
}

.chat-panel__retry:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ---------- 历史记录抽屉 ---------- */
.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.history-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--surface);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--duration-base) ease,
    border-color var(--duration-base) ease;
}

.history-item:hover:not(:disabled) {
  background: var(--surface-2);
}

.history-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.history-item--active {
  border-color: var(--blue);
  background: var(--surface-2);
}

.history-item__title {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-item__meta {
  color: var(--ink-3);
  font-size: 12px;
  line-height: 1.4;
}

.history-note {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ink-3);
}

.history-note--error {
  color: var(--red-ink);
}

@media (max-width: 720px) {
  .chat-hero {
    padding: 18px 18px;
  }

  .chat-hero__art {
    display: none;
  }

  .chat-hero__title {
    font-size: 18px;
  }

  .chat-panel {
    min-height: 420px;
  }
}
</style>
