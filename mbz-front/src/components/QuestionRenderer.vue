<template>
  <div class="question-renderer">
    <!-- 场景材料必须在问题之前，先交代背景，再呈现要回答的问题。 -->
    <div v-if="branch === 'scenario'" class="question-renderer__scenario">
      {{ question.scenario ?? "" }}
    </div>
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
        :class="optionClass(index)"
      >
        {{ option.label }}. {{ option.text }}
        <span v-if="review" class="question-renderer__option-mark">
          <template v-if="review.correct.includes(index)">
            <el-icon><CircleCheckFilled /></el-icon>
            <span>{{ review.selected.includes(index) ? "你的选择" : "正确答案" }}</span>
          </template>
          <template v-else-if="review.selected.includes(index)">
            <el-icon><CircleCloseFilled /></el-icon>
            <span>你的选择</span>
          </template>
        </span>
      </el-checkbox>
    </el-checkbox-group>

    <!-- 论述题（short_answer） -->
    <template v-else-if="branch === 'essay'">
      <div v-if="showAnswerBlock" class="question-renderer__answer" :class="{ 'is-empty': !textAnswer.trim() }">
        <span class="question-renderer__answer-label"><el-icon><EditPen /></el-icon>你的作答</span>
        <p>{{ textAnswer.trim() || "未作答" }}</p>
      </div>
      <el-input
        v-else
        :model-value="textAnswer"
        type="textarea"
        :rows="4"
        :disabled="readonly"
        placeholder="请作答"
        @update:model-value="handleTextChange"
      />
    </template>

    <!-- 代码填空（code_fill） -->
    <template v-else-if="branch === 'code'">
      <pre class="question-renderer__code">{{ question.code ?? "" }}</pre>
      <div v-if="showAnswerBlock" class="question-renderer__blank-answers">
        <div v-for="(_, index) in question.blanks ?? []" :key="`blank-${index}`">
          <small>第 {{ index + 1 }} 空</small>
          <code :class="{ 'is-empty': !(blankAnswers[index] ?? '').trim() }">{{ (blankAnswers[index] ?? '').trim() || "未作答" }}</code>
        </div>
      </div>
      <div v-else class="question-renderer__blanks">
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
      <div v-if="showAnswerBlock" class="question-renderer__answer" :class="{ 'is-empty': !textAnswer.trim() }">
        <span class="question-renderer__answer-label"><el-icon><EditPen /></el-icon>你的作答</span>
        <p>{{ textAnswer.trim() || "未作答" }}</p>
      </div>
      <el-input
        v-else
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
import { CircleCheckFilled, CircleCloseFilled, EditPen } from "@element-plus/icons-vue";

import { QUESTION_TYPE_BRANCH } from "@/types";
import type { AnswerValue, Question } from "@/types";

/**
 * QuestionRenderer 公共组件（组长维护，props 契约已冻结）。
 *
 * 铁律（02 文档 §8）：渲染分支一律由 QUESTION_TYPE_BRANCH 决定，
 * 页面禁止自行判断 questionType === "indefinite" 之类的分支名。
 * 接口值只有 multi_choice / short_answer / code_fill / scenario。
 */
interface ReviewState {
  /** 学生选择的选项下标。 */
  selected: number[];
  /** 标准答案的选项下标。 */
  correct: number[];
  /** 学生是否作答。 */
  answered: boolean;
}

interface Props {
  question: Question;
  modelValue?: AnswerValue | null;
  readonly?: boolean;
  showExplanation?: boolean;
  /** 交卷后的逐题回顾：标出正确选项与学生错选项，并把作答改为只读展示块。 */
  review?: ReviewState | null;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  readonly: false,
  showExplanation: false,
  review: null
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

/** 交卷结果里用静态块展示作答，避免把只读 textarea 当成主要信息载体。 */
const showAnswerBlock = computed(() => props.readonly && props.review !== null);

function optionClass(index: number): string[] {
  if (!props.review) return [];
  const selected = props.review.selected.includes(index);
  const classes: string[] = [];
  if (props.review.correct.includes(index)) classes.push("is-answer-correct");
  else if (selected) classes.push("is-answer-wrong");
  if (selected) classes.push("is-answer-selected");
  return classes;
}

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
  font-size: 15px;
  font-weight: 400;
  line-height: 1.75;
  letter-spacing: 0;
  margin-bottom: 14px;
  color: var(--ink);
}

.question-renderer__options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.question-renderer__options :deep(.el-checkbox) {
  height: auto;
  min-height: 46px;
  margin: 0;
  padding: 12px 16px;
  border: 1px solid var(--border-soft);
  border-radius: 8px;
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

/* ---------- 交卷回顾：正确选项绿色、错选红色 ----------
   练习页的答题态样式会命中同一个 Element Plus 节点，回顾态用 !important
   保证判分颜色不被交互态覆盖。 */
.question-renderer__options :deep(.el-checkbox.is-answer-correct) {
  border-color: var(--green-ink) !important;
  background: color-mix(in srgb, var(--green) 10%, white) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-correct .el-checkbox__label) {
  color: var(--green-ink) !important;
}

/* 正确答案但没选：只描绿边，不画勾，避免和「你的选择」混淆 */
.question-renderer__options :deep(.el-checkbox.is-answer-correct:not(.is-answer-selected) .el-checkbox__inner) {
  background: transparent !important;
  border-color: var(--green-ink) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-correct.is-answer-selected .el-checkbox__inner) {
  background: var(--green-ink) !important;
  border-color: var(--green-ink) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-correct.is-answer-selected .el-checkbox__inner::after) {
  content: "";
  position: absolute;
  top: 2px;
  left: 5px;
  width: 3px;
  height: 7px;
  border: 1px solid white;
  border-top: 0;
  border-left: 0;
  transform: rotate(45deg);
}

.question-renderer__options :deep(.el-checkbox.is-answer-wrong) {
  border-color: var(--red-ink) !important;
  background: color-mix(in srgb, var(--red) 8%, white) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-wrong .el-checkbox__label) {
  color: var(--red-ink) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-wrong .el-checkbox__inner) {
  background: var(--red-ink) !important;
  border-color: var(--red-ink) !important;
}

.question-renderer__options :deep(.el-checkbox.is-answer-wrong .el-checkbox__inner::after) {
  content: "✕";
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: auto;
  height: auto;
  border: 0;
  color: white;
  font-size: 9px;
  line-height: 1;
  transform: none;
}

.question-renderer__options :deep(.el-checkbox.is-answer-correct .el-checkbox__label),
.question-renderer__options :deep(.el-checkbox.is-answer-wrong .el-checkbox__label) {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.question-renderer__option-mark {
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 4px;
  margin-left: auto;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.question-renderer__option-mark .el-icon {
  font-size: 16px;
}

.question-renderer__options :deep(.el-checkbox.is-answer-correct .question-renderer__option-mark) {
  color: var(--green-ink);
}

.question-renderer__options :deep(.el-checkbox.is-answer-wrong .question-renderer__option-mark) {
  color: var(--red-ink);
}

/* 选项里的原生复选框是隐藏的，焦点环画在整张选项卡上 */
.question-renderer__options :deep(.el-checkbox:focus-within) {
  border-color: var(--blue);
  box-shadow: var(--focus-ring);
}

.question-renderer__options :deep(.el-checkbox__label) {
  font-size: 14px;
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

/* ---------- 交卷回顾：只读作答块 ---------- */
.question-renderer__answer {
  padding: 14px 16px;
  border: 1px solid var(--border-soft);
  border-radius: 10px;
  background: var(--surface-2);
}

.question-renderer__answer-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--ink-3);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.question-renderer__answer-label .el-icon {
  font-size: 14px;
}

.question-renderer__answer p {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
}

.question-renderer__answer.is-empty p {
  color: var(--ink-3);
}

.question-renderer__blank-answers {
  margin-top: 14px;
  display: grid;
  gap: 8px;
}

.question-renderer__blank-answers > div {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid var(--border-soft);
  border-radius: 8px;
  background: var(--surface-2);
}

.question-renderer__blank-answers small {
  flex: none;
  color: var(--ink-3);
  font-size: 12px;
}

.question-renderer__blank-answers code {
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 13px;
  white-space: pre-wrap;
}

.question-renderer__blank-answers code.is-empty {
  color: var(--ink-3);
  font-family: var(--font-sans);
}

.question-renderer__scenario {
  background: var(--surface-2);
  border-left: 3px solid var(--border);
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 0 8px 8px 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink);
  white-space: pre-wrap;
}

.question-renderer__explanation {
  margin-top: var(--space-4);
  padding-top: 14px;
  border-top: 1px solid var(--border-soft);
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.65;
}

/* ---------- 窄屏 ---------- */
@media (max-width: 640px) {
  .question-renderer__stem {
    font-size: 15px;
  }

  .question-renderer__code {
    font-size: 12px;
  }
}
</style>
