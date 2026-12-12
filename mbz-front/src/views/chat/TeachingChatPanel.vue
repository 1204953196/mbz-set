<!--
  对话页 · 答疑标签（组员3 拥有实现）。
  页面结构：功能清单 → 对话区（消息流 + 溯源折叠），消息流复用公共组件 ChatWindow。
-->
<template>
  <div class="chat-panel">
    <div class="chat-panel__head">
      <div class="chat-panel__intro">
        <p class="chat-panel__title">答疑助教</p>
        <p class="chat-panel__sub">基于课件检索作答，回答可溯源到章节原文</p>
      </div>
      <el-button
        v-if="messages.length > 0"
        text
        :disabled="store.loading"
        @click="startNew"
      >新对话</el-button>
    </div>

    <ul class="feature-page__list chat-panel__features">
      <li v-for="item in features" :key="item.fr" class="feature-page__item">
        <span class="feature-page__fr">{{ item.fr }}</span>
        <span class="feature-page__body">
          <span class="feature-page__name">{{ item.title }}</span>
          <span class="feature-page__desc">{{ item.desc }}</span>
        </span>
      </li>
    </ul>

    <div v-if="messages.length === 0 && !store.loading" class="chat-panel__starters">
      <el-button
        v-for="question in starterQuestions"
        :key="question"
        size="small"
        plain
        @click="send(question)"
      >{{ question }}</el-button>
    </div>

    <div ref="chatRef" class="chat-panel__chat">
      <ChatWindow
        :messages="messages"
        :loading="store.loading && messages.length === 0"
        :disabled="store.loading"
        placeholder="关于课件，想问什么？Ctrl + Enter 发送"
        empty-text="问问课件里的知识点，回答会附带原文出处"
        @send="send"
      />
    </div>

    <p v-if="store.loading && messages.length > 0" class="chat-panel__note" role="status">
      正在检索课件并生成回答…
    </p>
    <p v-else-if="store.error" class="chat-panel__note chat-panel__note--error" role="alert">
      {{ store.error }}
      <button class="chat-panel__retry" type="button" :disabled="store.loading" @click="retry">
        重试
      </button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";

import ChatWindow from "@/components/ChatWindow.vue";
import { featureDomains } from "@/config/features";
import { useSessionStore } from "@/stores/useSession";
import { useTeachingStore } from "@/stores/teaching";
import type { ChatMessage } from "@/types";

/**
 * 答疑标签（owner：组员3）。
 *
 * 页面结构口径：
 * - 需登录：studentId / conversationId 来自跨域会话 store，路由守卫已拦未登录直达；
 * - 请求走 stores/teaching.ask → api/teaching.sendTeachingAsk → api/http 统一实例；
 * - 消息流复用公共组件 ChatWindow，助手消息携带 SourceRef 溯源（02 文档 §7）；
 * - 检索置信度不足时后端返回固定兜底话术（answered=false），这里原样展示；
 * - 三态齐全：loading / empty / error；错误提示由 axios 拦截器统一弹出，
 *   面板内只保留一条重试入口，不重复弹。
 */
const store = useTeachingStore();
const session = useSessionStore();

/** 本域功能清单（单一数据源：config/features.ts） */
const features = computed(() => featureDomains.find((domain) => domain.key === "teaching")?.items ?? []);

const starterQuestions: readonly string[] = [
  "这一章的核心概念是什么？",
  "能用一个例子解释这个知识点吗？",
  "这个知识点在实际开发中怎么用？"
];

const messages = ref<ChatMessage[]>([]);
/** 发送失败的那条消息文本，用于重试（失败时用户消息仍留在消息流里） */
const failedText = ref<string>("");
const chatRef = ref<HTMLElement | null>(null);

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

/** 换新对话：清空消息流并换一个新的 conversationId */
function startNew(): void {
  messages.value = [];
  failedText.value = "";
  store.reset();
  session.setConversationId(newConversationId());
}

async function send(text: string): Promise<void> {
  const content = text.trim();
  if (content.length === 0 || store.loading) {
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
</script>

<style scoped>
.chat-panel {
  display: flex;
  flex-direction: column;
  min-height: 520px;
}

.chat-panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.chat-panel__intro {
  min-width: 0;
}

.chat-panel__title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.chat-panel__sub {
  margin: 2px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink-3);
}

.chat-panel__features {
  margin-top: var(--space-3);
}

.chat-panel__starters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: var(--space-3) 0 var(--space-2);
}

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

@media (max-width: 640px) {
  .chat-panel {
    min-height: 420px;
  }
}
</style>
