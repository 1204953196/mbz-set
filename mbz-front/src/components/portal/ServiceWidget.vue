<!--
  门户官网右下角营销助手（组长维护）。
  入口按钮 + 原地展开的对话窗口：
  - 消息流复用公共组件 ChatWindow（不另写一套对话渲染）；
  - 回复来自 POST /api/v1/sales/chat（组员2 已交付的后端实现）；
  - 窗口只做「问一句、答一句」的售前咨询，课程卡片与留资表单仍归对话页营销标签（组员2）。
-->
<template>
  <div class="service-widget">
    <section
      v-show="open"
      id="service-panel"
      ref="panelRef"
      class="service-panel"
      role="dialog"
      aria-label="课程咨询"
    >
      <header class="service-panel__head">
        <span class="service-panel__mark" aria-hidden="true">码</span>
        <div class="service-panel__who">
          <p class="service-panel__title">课程顾问</p>
          <p class="service-panel__sub">选方向、挑课程、问报名</p>
        </div>
        <button
          v-if="messages.length > 0"
          class="service-panel__link"
          type="button"
          @click="startNew"
        >
          新对话
        </button>
        <button class="service-panel__close" type="button" aria-label="关闭咨询窗口" @click="close">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div ref="chatRef" class="service-panel__chat">
        <ChatWindow
          :messages="messages"
          :disabled="sending"
          placeholder="想了解什么？Ctrl + Enter 发送"
          @send="send"
        >
          <!-- 空态：欢迎语 + 开场问题居中成一组，不再是「顶部一排问题 + 一张大插画」 -->
          <template #empty>
            <div class="service-welcome">
              <span class="service-welcome__mark" aria-hidden="true">码</span>
              <p class="service-welcome__title">你好，我是课程顾问</p>
              <p class="service-welcome__sub">选方向、挑课程、问报名，直接问我就行</p>
              <div class="service-panel__starters">
                <button
                  v-for="question in starterQuestions"
                  :key="question"
                  class="service-panel__starter"
                  type="button"
                  :disabled="sending"
                  @click="send(question)"
                >
                  {{ question }}
                </button>
              </div>
            </div>
          </template>
          <!-- 状态跟消息流走：正在回复 / 发送失败重试都紧跟在最后一条消息后面 -->
          <template #status>
            <p v-if="sending" class="service-panel__note" role="status">正在回复…</p>
            <p
              v-else-if="failedText"
              class="service-panel__note service-panel__note--error"
              role="alert"
            >
              这条没发出去
              <button class="service-panel__link" type="button" @click="retry">重试</button>
            </p>
          </template>
        </ChatWindow>
      </div>
    </section>

    <button
      class="service-entry"
      type="button"
      :aria-expanded="open"
      aria-controls="service-panel"
      :aria-label="open ? '收起咨询窗口' : '在线咨询'"
      @click="toggle"
    >
      <svg
        v-if="!open"
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      >
        <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
        <rect x="2.6" y="13.4" width="4" height="6" rx="1.6" />
        <rect x="17.4" y="13.4" width="4" height="6" rx="1.6" />
        <path d="M20 19.5c-.8 1.4-2.2 2-4 2h-2" />
      </svg>
      <svg
        v-else
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
      <span class="service-entry__text">{{ open ? "收起" : "咨询" }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

import ChatWindow from "@/components/ChatWindow.vue";
import {
  closeConsultPanel,
  consultPanelOpen,
  toggleConsultPanel
} from "@/components/portal/consultPanel";
import {
  newConversationId,
  newMessageId,
  sendSalesMessage
} from "@/components/portal/salesConsult";
import type { ChatMessage, SalesChatRequest, SalesChatResponse } from "@/types";

/**
 * 门户官网营销助手（组长维护）。
 *
 * 页面结构口径：
 * - 入口按钮常驻右下角，点击后**原地展开**对话窗口，不再跳到 /chat；
 * - 面板开关来自 consultPanel.ts：首页的咨询入口调用 openConsultPanel()
 *   展开同一个窗口，访客在官网点「咨询」不会被带进登录后的应用壳；
 * - 消息流统一走公共组件 ChatWindow，这里只负责会话状态与请求编排；
 * - 访客可直接咨询（FR-006 允许游客 userId 为空），因此不传 userId：
 *   门户登录态是码帮主学院账号（昵称或手机号 + token），不是本项目后端的学员 ID，不能当 userId 用；
 * - 关闭窗口保留当前对话，误关不丢上下文；需要重新开始时点「新对话」；
 * - 错误提示由 axios 拦截器统一弹出，这里只在窗口内给出重试入口，不重复弹。
 */
const starterQuestions: readonly string[] = ["零基础能学吗", "我想学后端，怎么选课", "报名流程是怎样的"];

/** 面板开关：单一数据源在 consultPanel.ts，本组件只读并负责渲染 */
const open = consultPanelOpen;
const messages = ref<ChatMessage[]>([]);
const sending = ref<boolean>(false);
/** 发送失败的那条消息文本，用于重试（失败时用户消息仍留在消息流里） */
const failedText = ref<string>("");
const panelRef = ref<HTMLElement | null>(null);
const chatRef = ref<HTMLElement | null>(null);

let conversationId = "";
/** 消息区是否贴在底部（输入框长高、窗口缩放时据此决定要不要跟着滚） */
let pinnedToBottom = true;
let bodyObserver: ResizeObserver | null = null;

function toggle(): void {
  toggleConsultPanel();
}

function close(): void {
  closeConsultPanel();
}

/** 首次用到会话时才生成 conversationId（点入口展开不产生会话） */
function ensureConversation(): void {
  if (conversationId.length === 0) {
    conversationId = newConversationId();
  }
}

/** 换新对话：清空消息流并换一个新的 conversationId */
function startNew(): void {
  messages.value = [];
  failedText.value = "";
  conversationId = newConversationId();
}

async function send(text: string): Promise<void> {
  const content = text.trim();
  if (content.length === 0 || sending.value) {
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
  if (content.length === 0 || sending.value) {
    return;
  }
  failedText.value = "";
  await request(content);
}

async function request(content: string): Promise<void> {
  sending.value = true;
  const payload: SalesChatRequest = { conversationId, message: content, context: {} };
  try {
    const reply = (await sendSalesMessage(payload)) as SalesChatResponse | null;
    const text = reply?.reply?.trim() ?? "";
    messages.value = [
      ...messages.value,
      {
        id: newMessageId(),
        role: "assistant",
        content: text.length > 0 ? text : "这次没收到回复，换个说法再问一次。",
        createdAt: new Date().toISOString()
      }
    ];
  } catch {
    // 错误提示已由 src/api/http.ts 拦截器统一弹出，这里只留重试入口
    failedText.value = content;
  } finally {
    sending.value = false;
  }
}

function messageBody(): HTMLElement | null {
  return chatRef.value?.querySelector<HTMLElement>(".chat-window__body") ?? null;
}

/** 新消息到达后把消息区滚到底（ChatWindow 只负责渲染，滚动由使用方驱动） */
function scrollToBottom(): void {
  const body = messageBody();
  if (body) {
    body.scrollTop = body.scrollHeight;
    pinnedToBottom = true;
  }
}

/** 用户手动上翻后不再自动贴底；滚回底部后恢复贴底 */
function onBodyScroll(): void {
  const body = messageBody();
  if (body) {
    pinnedToBottom = body.scrollHeight - body.clientHeight - body.scrollTop <= 4;
  }
}

/**
 * 输入框自动增高会把消息区压矮（窗口高度固定），贴底时必须跟着滚到底，
 * 否则最后一条消息会被输入框遮住半截。消息区高度变化即覆盖这一场景。
 */
function onBodyResize(): void {
  if (pinnedToBottom) {
    scrollToBottom();
  }
}

/** 展开后把光标放进输入框；触屏设备不自动聚焦，避免弹出键盘挡住窗口 */
function focusComposer(): void {
  const finePointer =
    typeof window.matchMedia === "function" ? window.matchMedia("(pointer: fine)").matches : true;
  if (!finePointer) {
    return;
  }
  panelRef.value?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && open.value) {
    close();
  }
}

watch([messages, open, sending, failedText], async () => {
  await nextTick();
  scrollToBottom();
});

/** 展开时把光标放进输入框（右下角入口与各处「咨询」入口共用） */
watch(open, async (isOpen) => {
  if (!isOpen) {
    return;
  }
  ensureConversation();
  await nextTick();
  focusComposer();
});

onMounted(() => {
  document.addEventListener("keydown", onKeydown);
  const body = messageBody();
  if (!body) {
    return;
  }
  body.addEventListener("scroll", onBodyScroll, { passive: true });
  if (typeof ResizeObserver === "function") {
    bodyObserver = new ResizeObserver(onBodyResize);
    bodyObserver.observe(body);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown);
  bodyObserver?.disconnect();
  bodyObserver = null;
  messageBody()?.removeEventListener("scroll", onBodyScroll);
});
</script>

<style scoped>
.service-panel {
  position: fixed;
  right: 24px;
  bottom: 100px;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  width: 380px;
  max-width: calc(100vw - 32px);
  height: min(560px, calc(100vh - 132px));
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-float);
  transform-origin: bottom right;
  animation: service-panel-in var(--duration-base) var(--ease-out);
}

/* ---------- 窗口头 ---------- */
.service-panel__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 12px 12px 16px;
  border-bottom: 1px solid var(--border-soft);
}

.service-panel__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--ink);
  color: var(--on-accent);
  font-size: 14px;
  font-weight: 600;
}

.service-panel__who {
  flex: 1;
  min-width: 0;
}

.service-panel__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--ink);
}

.service-panel__sub {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 1.3;
  color: var(--ink-3);
}

.service-panel__link {
  padding: 4px 6px;
  border: none;
  border-radius: var(--radius-control);
  background: none;
  color: var(--link);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.service-panel__link:hover {
  color: var(--blue-hover);
}

.service-panel__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
}

.service-panel__close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

/* ---------- 空态欢迎语 ---------- */
.service-welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 8px 0 12px;
  text-align: center;
}

.service-welcome__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: var(--ink);
  color: var(--on-accent);
  font-size: 18px;
  font-weight: 600;
}

.service-welcome__title {
  margin: 14px 0 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--ink);
}

.service-welcome__sub {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink-3);
}

/* ---------- 开场问题 ---------- */
.service-panel__starters {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 18px;
}

.service-panel__starter {
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--ink);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color var(--duration-base) ease,
    border-color var(--duration-base) ease;
}

.service-panel__starter:hover:not(:disabled) {
  background: var(--surface-2);
  border-color: var(--ink-3);
}

.service-panel__starter:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ---------- 消息流 ---------- */
.service-panel__chat {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 16px 12px;
}

.service-panel__chat :deep(.chat-window) {
  min-height: 0;
}

/* ---------- 消息流内的状态（正在回复 / 发送失败） ---------- */
.service-panel__note {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 4px;
  margin: 0 0 18px;
  padding: 8px 12px;
  border-radius: var(--radius-card);
  border-bottom-left-radius: var(--radius-tag);
  background: var(--surface-2);
  color: var(--ink-3);
  font-size: 13px;
  line-height: 1.4;
}

.service-panel__note--error {
  color: var(--red-ink);
}

/* ---------- 入口按钮 ---------- */
.service-entry {
  position: fixed;
  right: 24px;
  bottom: 28px;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 58px;
  height: 58px;
  border: none;
  border-radius: 50%;
  background: var(--dark);
  color: var(--on-accent);
  font-family: inherit;
  cursor: pointer;
  box-shadow: var(--shadow-entry);
  transition: transform var(--duration-base) var(--ease-out),
    background-color var(--duration-base) ease;
}

@media (hover: hover) {
  .service-entry:hover {
    transform: translateY(-2px);
    background: var(--dark-2);
  }
}

.service-entry:focus-visible {
  outline: var(--focus-outline);
  outline-offset: 3px;
}

.service-entry__text {
  font-size: 11px;
  line-height: 1;
}

@keyframes service-panel-in {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.97);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 640px) {
  .service-panel {
    right: 12px;
    left: 12px;
    bottom: 92px;
    width: auto;
    max-width: none;
    height: min(70vh, 520px);
  }

  .service-entry {
    right: 16px;
    bottom: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .service-panel {
    animation: none;
  }

  .service-entry {
    transition: none;
  }
}
</style>
