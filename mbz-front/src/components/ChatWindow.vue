<template>
  <div class="chat-window">
    <div class="chat-window__body" role="log" aria-live="polite" aria-relevant="additions">
      <div v-if="loading" class="chat-window__state">
        <el-skeleton :rows="3" animated />
      </div>
      <div v-else-if="messages.length === 0" class="chat-window__empty">
        <!-- 空态：使用方可传 #empty 槽放自己的欢迎语；不传时退回内置的紧凑空态 -->
        <slot name="empty">
          <el-empty :image-size="96" :description="emptyText" />
        </slot>
      </div>
      <ul v-else class="chat-window__list">
        <li
          v-for="message in messages"
          :key="message.id"
          class="chat-window__item"
          :class="`chat-window__item--${message.role}`"
        >
          <div class="chat-window__bubble">
            <ChatReply v-if="message.role === 'assistant'" :content="maskMobile(message.content)" />
            <template v-else>{{ maskMobile(message.content) }}</template>
          </div>
          <slot name="after-message" :message="message" />
          <el-collapse v-if="message.sources && message.sources.length > 0" class="chat-window__sources">
            <el-collapse-item :title="`课件出处（${message.sources.length}）`" name="sources">
              <ul>
                <li v-for="(source, index) in message.sources" :key="`${source.chapterId}-${index}`">
                  <div class="chat-window__source-title">{{ source.headingPath || source.title }}</div>
                  <div class="chat-window__source-text">{{ source.text }}</div>
                </li>
              </ul>
            </el-collapse-item>
          </el-collapse>
        </li>
      </ul>
      <!-- 消息流末尾的状态位：使用方放「正在回复 / 发送失败重试」等，ChatWindow 不关心内容 -->
      <slot name="status" />
    </div>
    <div class="chat-window__input">
      <textarea v-model="draft" rows="2" :placeholder="placeholder" aria-label="输入消息"
        :disabled="disabled || loading" @keydown="onKey"></textarea>
      <el-button
        type="primary"
        :loading="loading"
        :disabled="!canSend"
        @click="handleSend"
      >发送</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";

import ChatReply from "./ChatReply.vue";
import { maskMobile } from "@/utils/privacy";
import type { ChatMessage } from "@/types";

/**
 * ChatWindow 公共组件（组长维护，props 契约已冻结）。
 * 职责：消息流 + 输入框 + 溯源折叠。
 * 营销（组员2）与答疑（组员3）共用本组件，页面不各写一套。
 */
interface Props {
  messages: ChatMessage[];
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  emptyText?: string;
  prefill?: string;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  disabled: false,
  placeholder: "请输入内容，Ctrl + Enter 发送",
  emptyText: "还没有对话记录"
});

const emit = defineEmits<{
  (event: "send", message: string): void;
}>();

const draft = defineModel<string>("draft", { default: "" });
watch(() => props.prefill, text => {
  if (text) draft.value = text;
}, { immediate: true });
function resetDraft() { draft.value = ""; }
defineExpose({ resetDraft });
function onKey(event: KeyboardEvent) {
  if (!event.isComposing && event.key === "Enter" && !event.shiftKey
    && (event.ctrlKey || event.metaKey || window.matchMedia?.("(pointer: fine)").matches)) {
    event.preventDefault();
    handleSend();
  }
}

const canSend = computed(() => !props.disabled && !props.loading && draft.value.trim().length > 0);

function handleSend(): void {
  const text = draft.value.trim();
  if (!canSend.value || text.length === 0) {
    return;
  }
  emit("send", text);
  draft.value = "";
}
</script>

<style scoped>
.chat-window {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.chat-window__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 4px;
}

/* 空态与加载态：垂直居中，内容再长也不压缩（超出则滚动） */
.chat-window__state,
.chat-window__empty {
  display: flex;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
}

.chat-window__state {
  align-items: flex-start;
}

.chat-window__empty :deep(.el-empty) {
  padding: 8px 0;
}

/* 消息流按内容撑开，不参与压缩，避免长对话被压扁 */
.chat-window__list {
  flex: 0 0 auto;
  list-style: none;
  margin: 0;
  padding: 0;
}

.chat-window__item {
  margin-bottom: 18px;
}

.chat-window__item--user {
  text-align: right;
}

.chat-window__bubble {
  display: inline-block;
  max-width: 92%;
  padding: 11px var(--space-4);
  border-radius: var(--radius-card);
  border-bottom-left-radius: var(--radius-tag);
  background: var(--surface-2);
  color: var(--ink);
  font-size: 15px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  text-align: left;
}

.chat-window__item--user .chat-window__bubble {
  border-bottom-left-radius: var(--radius-card);
  border-bottom-right-radius: var(--radius-tag);
  background: var(--blue);
  color: var(--on-accent);
}

.chat-window__sources {
  margin-top: 10px;
  text-align: left;
  background: transparent;
  border: none;
}

.chat-window__sources :deep(.el-collapse-item__header) {
  background: transparent;
  height: 32px;
  line-height: 32px;
  font-size: 13px;
  color: var(--ink-3);
}

.chat-window__sources ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.chat-window__sources li {
  padding: 10px 0;
  border-top: 1px solid var(--border-soft);
}

.chat-window__sources li:first-child {
  border-top: none;
  padding-top: 2px;
}

.chat-window__source-title {
  font-weight: 500;
  color: var(--ink);
  font-size: 14px;
}

.chat-window__source-text {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.6;
}

.chat-window__input {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding: 8px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: white;
}
.chat-window__input:focus-within { border-color: var(--brand); box-shadow: var(--focus-ring); }
.chat-window__input textarea {
  flex: 1;
  min-width: 0;
  min-height: 56px;
  field-sizing: content;
  max-height: 136px;
  outline: none;
  border: none;
  padding: 5px 7px;
  font-size: 15px;
  background: transparent;
  line-height: 1.55;
  resize: none;
}

.chat-window__input :deep(.el-button) {
  flex-shrink: 0;
  height: 38px;
  padding: 0 17px;
  font-size: 15px;
}

/* ---------- 窄屏 ---------- */
@media (max-width: 640px) {
  .chat-window__bubble {
    max-width: 88%;
  }

  .chat-window__input {
    gap: var(--space-2);
  }

  .chat-window__input :deep(.el-button) {
    padding: 0 var(--space-4);
  }
}
</style>
