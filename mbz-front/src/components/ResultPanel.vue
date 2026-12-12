<template>
  <div class="result-panel">
    <div class="result-panel__summary">
      <div class="result-panel__stat">
        <span class="result-panel__stat-label">总分</span>
        <span class="result-panel__stat-value">{{ formattedTotalScore }}<em>分</em></span>
      </div>
      <div class="result-panel__stat">
        <span class="result-panel__stat-label">满分</span>
        <span class="result-panel__stat-value">{{ props.fullScore }}<em>分</em></span>
      </div>
      <div class="result-panel__stat">
        <span class="result-panel__stat-label">答对题数</span>
        <span class="result-panel__stat-value">{{ props.correctCount }}</span>
      </div>
      <div class="result-panel__stat">
        <span class="result-panel__stat-label">题目总数</span>
        <span class="result-panel__stat-value">{{ props.questionCount }}</span>
      </div>
    </div>
    <el-empty v-if="props.results.length === 0" description="暂无判分结果" />
    <el-collapse v-else v-model="activeNames">
      <el-collapse-item
        v-for="(result, index) in props.results"
        :key="result.questionId"
        :name="result.questionId"
      >
        <template #title>
          <span class="result-panel__title">
            第 {{ index + 1 }} 题
            <el-tag :type="result.isCorrect ? 'success' : 'danger'" size="small" effect="light">
              {{ result.isCorrect ? "正确" : "错误" }}
            </el-tag>
            <span class="result-panel__score">{{ result.score }} 分</span>
          </span>
        </template>
        <div class="result-panel__feedback">{{ result.feedback }}</div>
        <div v-if="result.reference" class="result-panel__reference">参考答案：{{ result.reference }}</div>
        <div v-if="result.explanation" class="result-panel__explanation">解析：{{ result.explanation }}</div>
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

import type { GradeResult } from "@/types";

/**
 * ResultPanel 公共组件（组长维护，props 契约已冻结）。
 * 判分结果展示统一走本组件，练习页与考试页不各写一套。
 * 视觉对齐 https://www.apple.com.cn/ ：大号数字统计块 + 发丝线列表。
 */
interface Props {
  results: GradeResult[];
  totalScore?: number | null;
  fullScore?: number;
  correctCount?: number;
  questionCount?: number;
}

const props = withDefaults(defineProps<Props>(), {
  totalScore: null,
  fullScore: 100,
  correctCount: 0,
  questionCount: 0
});

const activeNames = ref<string[]>([]);

/** 总分固定 1 位小数（百分制口径：rawTotal / 题数 × 100，1 位小数） */
const formattedTotalScore = computed<string>(() =>
  (props.totalScore ?? 0).toFixed(1)
);
</script>

<style scoped>
.result-panel__summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-6);
}

.result-panel__stat {
  padding: 18px var(--space-5);
  background: var(--surface-2);
  border-radius: var(--radius-card);
}

.result-panel__stat-label {
  display: block;
  margin-bottom: 6px;
  color: var(--ink-3);
  font-size: 13px;
}

.result-panel__stat-value {
  display: block;
  color: var(--ink);
  font-size: clamp(26px, 4vw, 32px);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.result-panel__stat-value em {
  margin-left: 3px;
  font-size: 15px;
  font-style: normal;
  font-weight: 400;
  color: var(--ink-2);
}

.result-panel__title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
}

.result-panel__score {
  color: var(--ink-3);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.result-panel__feedback {
  margin-bottom: 6px;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink);
}

.result-panel__reference,
.result-panel__explanation {
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.6;
}

/* ---------- 窄屏 ---------- */
@media (max-width: 640px) {
  .result-panel__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .result-panel__stat {
    padding: var(--space-4);
  }
}
</style>
