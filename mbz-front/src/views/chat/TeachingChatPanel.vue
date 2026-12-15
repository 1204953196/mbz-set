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
import { maskContact } from "@/utils/privacy";
import type { TeachingConversationSummary } from "@/api/teaching";

const starters = ["Java 中的接口和抽象类有什么区别？", "用一个例子解释 MySQL 的联合索引", "Transformer 里的注意力机制是怎么工作的？"];
const store = useTeachingStore();
const session = useSessionStore();
const historyOpen = ref(false);
const box = ref<HTMLElement>();
const chat = ref<InstanceType<typeof ChatWindow>>();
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
onMounted(scrollEnd);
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
