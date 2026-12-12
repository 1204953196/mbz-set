<template>
  <div class="question-renderer">
    <div class="question-renderer__stem">{{ question.stem }}</div>

    <!-- 不定项选择（multi_choice） -->
    <el-checkbox-group
      v-if="branch === 'indefinite'"
      :model-value="choiceIndexes"
      :disabled="readonly"
      class="question-renderer__options"
      @update:model-value="handleChoiceChange"
    >
      <el-checkbox
        v-for="(option, index) in question.options ?? []"
        :key="option.label + index"
        :value="index"
      >
        {{ option.label }}. {{ option.text }}
      </el-checkbox>
    </el-checkbox-group>

    <!-- 论述题（short_answer） -->
    <el-input
      v-else-if="branch === 'essay'"
      :model-value="textAnswer"
      type="textarea"
      :rows="4"
      :disabled="readonly"
      placeholder="请作答"
      @update:model-value="handleTextChange"
    />

    <!-- 代码填空（code_fill） -->
    <template v-else-if="branch === 'code'">
      <pre class="question-renderer__code">{{ question.code ?? "" }}</pre>
      <div class="question-renderer__blanks">
        <el-input
          v-for="(_, index) in question.blanks ?? []"
          :key="`blank-${index}`"
          :model-value="blankAnswers[index] ?? ''"
          :disabled="readonly"
          :placeholder="`第 ${index + 1} 空`"
          @update:model-value="(value: string) => handleBlankChange(index, value)"
        />
      </div>
    </template>

    <!-- 场景题（scenario） -->
    <template v-else-if="branch === 'scenario'">
      <div class="question-renderer__scenario">{{ question.scenario ?? "" }}</div>
      <el-input
        :model-value="textAnswer"
        type="textarea"
        :rows="4"
        :disabled="readonly"
        placeholder="请作答"
        @update:model-value="handleTextChange"
      />
    </template>

    <div v-if="showExplanation && question.explanation" class="question-renderer__explanation">
      解析：{{ question.explanation }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { QUESTION_TYPE_BRANCH } from "@/types";
import type { AnswerValue, Question } from "@/types";

/**
 * QuestionRenderer 公共组件（组长维护，props 契约已冻结）。
 *
 * 铁律（02 文档 §8）：渲染分支一律由 QUESTION_TYPE_BRANCH 决定，
 * 页面禁止自行判断 questionType === "indefinite" 之类的分支名。
 * 接口值只有 multi_choice / short_answer / code_fill / scenario。
 */
interface Props {
  question: Question;
  modelValue?: AnswerValue | null;
  readonly?: boolean;
  showExplanation?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  readonly: false,
  showExplanation: false
});

const emit = defineEmits<{
  (event: "update:modelValue", value: AnswerValue): void;
}>();

const branch = computed(() => QUESTION_TYPE_BRANCH[props.question.questionType]);

const choiceIndexes = computed<number[]>(() => {
  const value = props.modelValue;
  return Array.isArray(value) && value.every((item) => typeof item === "number") ? value : [];
});

const textAnswer = computed<string>(() => {
  const value = props.modelValue;
  return typeof value === "string" ? value : "";
});

const blankAnswers = computed<string[]>(() => {
  const value = props.modelValue;
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : [];
});

function handleChoiceChange(indexes: number[]): void {
  emit("update:modelValue", [...indexes].sort((a, b) => a - b));
}

function handleTextChange(value: string): void {
  emit("update:modelValue", value);
}

function handleBlankChange(index: number, value: string): void {
  const next = [...blankAnswers.value];
  next[index] = value;
  emit("update:modelValue", next);
}
</script>

<style scoped>
.question-renderer__stem {
  font-size: 17px;
  font-weight: 500;
  line-height: 1.6;
  letter-spacing: -0.01em;
  margin-bottom: 16px;
  color: var(--ink);
}

.question-renderer__options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.question-renderer__options :deep(.el-checkbox) {
  height: auto;
  min-height: 44px;
  margin: 0;
  padding: 10px 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-control);
  background: var(--surface);
  align-items: flex-start;
  transition: border-color var(--duration-base) ease,
    background-color var(--duration-base) ease, box-shadow var(--duration-base) ease;
}

@media (hover: hover) {
  .question-renderer__options :deep(.el-checkbox:hover) {
    border-color: var(--ink-3);
  }
}

.question-renderer__options :deep(.el-checkbox.is-checked) {
  border-color: var(--blue);
  background: var(--el-color-primary-light-9);
}

/* 选项里的原生复选框是隐藏的，焦点环画在整张选项卡上 */
.question-renderer__options :deep(.el-checkbox:focus-within) {
  border-color: var(--blue);
  box-shadow: var(--focus-ring);
}

.question-renderer__options :deep(.el-checkbox__label) {
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink);
  white-space: normal;
  padding-left: 8px;
}

.question-renderer__code {
  margin: 0;
  padding: var(--space-4);
  border-radius: var(--radius-control);
  background: var(--dark);
  color: var(--ink-invert);
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.6;
  tab-size: 2;
}

.question-renderer__blanks {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.question-renderer__scenario {
  background: var(--surface-2);
  border-left: 3px solid var(--border);
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 0 var(--radius-control) var(--radius-control) 0;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink);
  white-space: pre-wrap;
}

.question-renderer__explanation {
  margin-top: var(--space-4);
  padding-top: 14px;
  border-top: 1px solid var(--border-soft);
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.6;
}

/* ---------- 窄屏 ---------- */
@media (max-width: 640px) {
  .question-renderer__stem {
    font-size: 16px;
  }

  .question-renderer__code {
    font-size: 12px;
  }
}
</style>
