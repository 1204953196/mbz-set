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
          <div class="chat-window__bubble">{{ message.content }}</div>
          <el-collapse v-if="message.sources && message.sources.length > 0" class="chat-window__sources">
            <el-collapse-item :title="`溯源（${message.sources.length}）`" name="sources">
              <ul>
                <li v-for="(source, index) in message.sources" :key="`${source.chapterId}-${index}`">
                  <div class="chat-window__source-title">{{ source.headingPath || source.title }}</div>
                  <div class="chat-window__source-text">{{ source.text }}</div>
                  <div class="chat-window__source-score">相似度 {{ source.score.toFixed(2) }}</div>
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
      <el-input
        v-model="draft"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 5 }"
        :placeholder="placeholder"
        :disabled="disabled || loading"
        @keydown.ctrl.enter.prevent="handleSend"
      />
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
import { computed, ref } from "vue";

import type { ChatMessage } from "@/types";

/**
 * ChatWindow 公共组件（组长维护，props 契约已冻结）。
 * 职责：消息流 + 输入框 + 溯源折叠。
 * 营销（组员2）与答疑（组员3）共用本组件，页面不各写一套。
 * 视觉对齐 https://www.apple.com.cn/ ：白底、圆角气泡、发丝线、蓝色强调。
 */
interface Props {
  messages: ChatMessage[];
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  emptyText?: string;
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

const draft = ref<string>("");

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
  min-height: 320px;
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
  max-width: 80%;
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
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.6;
}

.chat-window__source-score {
  color: var(--ink-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.chat-window__input {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding-top: 14px;
  border-top: 1px solid var(--border-soft);
}

.chat-window__input :deep(.el-textarea) {
  flex: 1;
  min-width: 0;
}

.chat-window__input :deep(.el-textarea__inner) {
  border-radius: var(--radius-control);
  padding: 10px 14px;
  font-family: inherit;
  font-size: 15px;
  line-height: 1.6;
  /* 去掉原生拖拽角标：输入框高度由组件自己伸缩，拖拽会破坏圆角与对齐 */
  resize: none;
}

.chat-window__input :deep(.el-button) {
  flex-shrink: 0;
  height: 40px;
  padding: 0 var(--space-6);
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
