<template>
  <main class="analytics-page">
    <header class="analytics-head">
      <div>
        <p class="analytics-kicker">LEARNING INSIGHTS</p>
        <h1>学情看板</h1>
      </div>
      <el-button :loading="busy" aria-label="刷新学情数据" @click="refresh">
        刷新数据
      </el-button>
    </header>

    <el-alert
      v-if="message"
      class="analytics-alert"
      type="error"
      :closable="false"
      show-icon
      :title="message"
    >
      <template #default>
        <el-button link type="primary" @click="refresh">重新加载</el-button>
      </template>
    </el-alert>

    <section v-if="loading && !store.profile" class="analytics-skeleton" aria-busy="true">
      <el-skeleton :rows="7" animated />
    </section>

    <template v-else-if="store.profile">
      <section class="profile-grid" aria-label="学习画像">
        <article class="metric-card">
          <span class="metric-label">已购课程</span>
          <strong class="metric-value">{{ store.profile.courseCount }}</strong>
          <span class="metric-note">门课程</span>
        </article>
        <article class="metric-card">
          <span class="metric-label">视频完成度</span>
          <strong class="metric-value">{{ videoText }}</strong>
          <span class="metric-note">
            {{ store.profile.completedVideoCount }} / {{ store.profile.totalVideoCount }} 个视频
          </span>
        </article>
        <article class="metric-card metric-card--accent">
          <span class="metric-label">整体正确率</span>
          <strong class="metric-value">{{ rateText(store.profile.overallAccuracy) }}</strong>
          <span class="metric-note">已判分作答汇总</span>
        </article>
        <article class="metric-card">
          <span class="metric-label">主观题均分</span>
          <strong class="metric-value">{{ scoreText(store.profile.subjectiveAvgScore) }}</strong>
          <span class="metric-note">论述题与场景题</span>
        </article>
        <article class="metric-card">
          <span class="metric-label">最近活跃</span>
          <strong class="metric-value metric-value--time">{{ activeText }}</strong>
          <span class="metric-note">视频完成或答题时间</span>
        </article>
      </section>

      <section class="sample-strip" aria-label="答题样本概况">
        <div class="sample-item sample-item--total">
          <span>有效作答</span>
          <strong>{{ store.sample.totalAnswers }} 题</strong>
          <small>答对 {{ store.sample.correctAnswers }} 题</small>
        </div>
        <div class="sample-item">
          <span>自主练习</span>
          <strong>{{ store.sample.practiceAnswers }} 题</strong>
          <small>正确率 {{ rateText(store.sample.practiceAccuracy) }}</small>
        </div>
        <div class="sample-item">
          <span>章节考试</span>
          <strong>{{ store.sample.examAnswers }} 题</strong>
          <small>正确率 {{ rateText(store.sample.examAccuracy) }}</small>
        </div>
      </section>

      <section class="dashboard-grid">
        <article class="panel chart-panel">
          <header class="panel-head">
            <div>
              <h2>掌握度趋势</h2>
            </div>
            <el-tag effect="plain" type="info">正确率 %</el-tag>
          </header>
          <div
            v-if="store.trend.length"
            ref="chartEl"
            class="trend-chart"
            role="img"
            aria-label="各章节掌握度趋势折线图"
          />
          <el-empty
            v-else
            :image-size="76"
            description="暂无已判分且有章节归属的作答"
          />
        </article>

        <aside class="panel weak-panel">
          <header class="panel-head">
            <div>
              <h2>薄弱点归因</h2>
            </div>
          </header>

          <div v-if="store.weakPoints.length" class="weak-list">
            <article
              v-for="point in store.weakPoints"
              :key="point.chapterId"
              class="weak-item"
            >
              <div class="weak-title-row">
                <div>
                  <h3>{{ point.chapterTitle }}</h3>
                  <span class="weak-sample">
                    {{ point.correctCount }} / {{ point.answerCount }} 题正确
                  </span>
                </div>
                <strong>{{ rateText(point.accuracy) }}</strong>
              </div>
              <el-progress
                :percentage="percent(point.accuracy)"
                :show-text="false"
                :stroke-width="7"
                :aria-label="point.chapterTitle + '正确率'"
              />
              <div v-if="point.topics.length" class="topic-list" aria-label="错题主题">
                <span v-for="topic in point.topics" :key="topic" class="topic-chip">
                  {{ topic }}
                </span>
              </div>
              <div v-if="point.typeStats.length" class="type-list" aria-label="题型正确率">
                <div v-for="item in point.typeStats" :key="item.questionType" class="type-row">
                  <div class="type-row__head">
                    <span>{{ typeLabel(item.questionType) }}</span>
                    <strong>{{ item.right }} / {{ item.total }} · {{ rateText(item.accuracy) }}</strong>
                  </div>
                  <div class="type-track">
                    <i :style="{ width: percent(item.accuracy) + '%' }" />
                  </div>
                </div>
              </div>
              <details class="weak-reason">
                <summary>完整归因与建议</summary>
                <p>{{ point.reason }}</p>
              </details>
            </article>
          </div>
          <el-empty
            v-else
            :image-size="76"
            description="暂未发现正确率低于 60% 的章节"
          />
        </aside>
      </section>
    </template>

    <el-empty
      v-else-if="!busy && !message"
      class="analytics-empty"
      :image-size="120"
      description="暂无学情数据"
    >
      <el-button type="primary" @click="refresh">重新加载</el-button>
    </el-empty>
  </main>
</template>

<script setup lang="ts">
import { LineChart } from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent
} from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

import { analyticsApi } from "@/api/analytics";
import { useAnalyticsStore } from "@/stores/analytics";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import { useSessionStore } from "@/stores/useSession";
import type { MasteryTrendPoint } from "@/types";

use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  AriaComponent,
  MarkLineComponent,
  MarkAreaComponent,
  CanvasRenderer
]);

const analytics = useAnalyticsStore();
const portal = usePortalStore();
const practice = usePracticeStore();
const session = useSessionStore();

const store = analytics;
const chartEl = ref<HTMLElement | null>(null);
const identityLoading = ref(false);
const identityError = ref("");
let chart: ReturnType<typeof init> | null = null;
let chartObserver: ResizeObserver | null = null;

const busy = computed<boolean>(() => identityLoading.value || store.loading);
const loading = computed<boolean>(() => busy.value);
const message = computed<string>(() => identityError.value || store.error);
const videoText = computed<string>(() => {
  const profile = store.profile;
  if (!profile || profile.totalVideoCount === 0) return "—";
  return rateText(profile.completedVideoCount / profile.totalVideoCount);
});
const activeText = computed<string>(() => {
  const value = store.profile?.lastActiveAt;
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
});

function rateText(value: number | null): string {
  return value === null ? "—" : (value * 100).toFixed(1) + "%";
}

function scoreText(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function percent(value: number): number {
  return Math.min(100, Math.max(0, Number((value * 100).toFixed(1))));
}

function typeLabel(value: string): string {
  return {
    multi_choice: "多选题",
    short_answer: "论述题",
    scenario: "场景题",
    code_fill: "代码填空"
  }[value] ?? value;
}

/**
 * 解析当前学员 ID。
 *
 * 只认**真实登录身份**：练习页已连上课程平台时直接复用它的会员 ID；否则用门户
 * token 重新读取会员 ID。
 *
 * 学情看板的数据是学员自己的学习记录，因此演示模式（`demoMode`）下练习 store 里
 * 的本地桩学员（9300001）不能当身份用，否则会拿桩 ID 去查真实库；同样也不退回
 * useSession 的默认演示学生。
 */
async function resolveStudentId(): Promise<string> {
  if (!practice.demoMode && practice.studentId) return practice.studentId;
  if (!portal.token.trim()) return "";
  return analyticsApi.memberId(portal.token);
}

async function loadBoard(): Promise<void> {
  identityLoading.value = true;
  identityError.value = "";
  try {
    const studentId = await resolveStudentId();
    if (!studentId) {
      throw new Error("未找到当前登录学员，请重新登录课程平台");
    }
    session.setStudentId(studentId);
    await store.load(studentId);
    await nextTick();
    drawChart();
  } catch (reason) {
    identityError.value = reason instanceof Error ? reason.message : "学员身份读取失败";
    store.reset();
  } finally {
    identityLoading.value = false;
  }
}

function refresh(): void {
  void loadBoard();
}

function drawChart(): void {
  if (!chartEl.value || store.trend.length === 0) {
    chart?.dispose();
    chart = null;
    return;
  }
  chart ??= init(chartEl.value, undefined, { renderer: "canvas" });
  if (!chartObserver && typeof ResizeObserver !== "undefined") {
    chartObserver = new ResizeObserver(resizeChart);
    chartObserver.observe(chartEl.value);
  }
  chart.setOption(chartOption(store.trend), true);
}

function chartOption(points: MasteryTrendPoint[]) {
  const dates = Array.from(new Set(points.map((point) => point.date))).sort();
  const chapters = new Map<string, string>();
  points.forEach((point) => chapters.set(point.chapterId, point.chapterTitle));
  const palette = ["#0071e3", "#ff9f0a", "#30d158", "#bf5af2", "#64d2ff"];
  const series = Array.from(chapters.entries()).map(([chapterId, title], index) => ({
    name: title,
    type: "line",
    smooth: 0.25,
    symbol: "circle",
    symbolSize: dates.length === 1 ? 11 : 7,
    connectNulls: false,
    label: {
      show: dates.length === 1,
      position: "top",
      formatter: "{c}%",
      color: "#55555a",
      fontWeight: 500
    },
    data: dates.map((date) => {
      const point = points.find(
        (item) => item.chapterId === chapterId && item.date === date
      );
      return point ? percent(point.accuracy) : null;
    }),
    lineStyle: { width: 3, color: palette[index % palette.length] },
    itemStyle: { color: palette[index % palette.length] },
    areaStyle: { opacity: 0.06 },
    markLine: index === 0
      ? {
          silent: true,
          symbol: "none",
          label: {
            formatter: "60% 薄弱线",
            color: "#c3102b",
            position: "insideEndTop"
          },
          lineStyle: { color: "#ff3b30", type: "dashed", width: 1 },
          data: [{ yAxis: 60 }]
        }
      : undefined,
    markArea: index === 0
      ? {
          silent: true,
          itemStyle: { color: "rgba(255, 59, 48, 0.045)" },
          data: [[{ yAxis: 0 }, { yAxis: 60 }]]
        }
      : undefined
  }));

  return {
    animationDuration: 360,
    color: palette,
    aria: { enabled: true, decal: { show: false } },
    tooltip: {
      trigger: "axis",
      valueFormatter: (value: unknown) =>
        typeof value === "number" ? value.toFixed(1) + "%" : "—"
    },
    legend: {
      bottom: 0,
      type: "scroll",
      textStyle: { color: "#55555a" }
    },
    grid: { left: 44, right: 22, top: 24, bottom: 58 },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: dates,
      axisLine: { lineStyle: { color: "#d2d2d7" } },
      axisLabel: { color: "#6b6b70" }
    },
    yAxis: {
      type: "value",
      min: 0,
      max: 100,
      axisLabel: { formatter: "{value}%", color: "#6b6b70" },
      splitLine: { lineStyle: { color: "#ececf0" } }
    },
    series
  };
}

function resizeChart(): void {
  chart?.resize();
}

onMounted(() => {
  window.addEventListener("resize", resizeChart);
  void loadBoard();
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", resizeChart);
  chartObserver?.disconnect();
  chartObserver = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped>
.analytics-page {
  max-width: 1180px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-5) var(--space-12);
}

.analytics-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-5);
  margin-bottom: var(--space-6);
}

.analytics-kicker {
  margin: 0 0 6px;
  color: var(--blue);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

h1 {
  margin: 0;
  font-size: clamp(28px, 4vw, 42px);
  line-height: 1.08;
  letter-spacing: -0.035em;
}

.analytics-alert {
  margin-bottom: var(--space-5);
}

.analytics-skeleton,
.panel,
.metric-card {
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
}

.analytics-skeleton {
  padding: var(--space-6);
}

.profile-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.metric-card {
  min-height: 128px;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.metric-card--accent {
  border-color: rgba(0, 113, 227, 0.22);
  background: linear-gradient(155deg, #ffffff 25%, #eef5ff 100%);
}

.metric-label {
  color: var(--ink-3);
  font-size: 12px;
}

.metric-value {
  margin-top: 10px;
  color: var(--ink);
  font-size: 28px;
  line-height: 1.1;
  font-weight: 650;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.metric-value--time {
  font-size: 17px;
  line-height: 1.35;
  letter-spacing: -0.01em;
}

.metric-note {
  margin-top: 8px;
  color: var(--ink-3);
  font-size: 11px;
}

.sample-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: var(--space-4);
  overflow: hidden;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
}

.sample-item {
  padding: 15px var(--space-4);
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 12px;
  border-right: 1px solid var(--border-soft);
}

.sample-item:last-child {
  border-right: 0;
}

.sample-item--total {
  background: var(--surface-2);
}

.sample-item span,
.sample-item small {
  color: var(--ink-3);
  font-size: 12px;
}

.sample-item strong {
  color: var(--ink);
  font-size: 18px;
  font-weight: 620;
  font-variant-numeric: tabular-nums;
}

.sample-item small {
  grid-column: 1 / -1;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(380px, 1fr);
  gap: var(--space-4);
  align-items: stretch;
}

.panel {
  padding: var(--space-5);
}

.chart-panel {
  display: flex;
  flex-direction: column;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.panel-head h2 {
  margin: 0;
  font-size: 18px;
  letter-spacing: -0.02em;
}

.trend-chart {
  flex: 1;
  width: 100%;
  min-height: 340px;
}

.weak-list {
  display: grid;
  gap: 10px;
}

.weak-item {
  padding: 14px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--surface-2);
}

.weak-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: 10px;
}

.weak-title-row h3 {
  margin: 0;
  min-width: 0;
  font-size: 14px;
  line-height: 1.4;
}

.weak-sample {
  display: block;
  margin-top: 3px;
  color: var(--ink-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.weak-title-row strong {
  flex-shrink: 0;
  color: var(--red-ink);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}

.topic-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.topic-chip {
  padding: 4px 7px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-tag);
  background: var(--surface);
  color: var(--ink-2);
  font-size: 11px;
  line-height: 1.4;
}

.type-list {
  display: grid;
  gap: 9px;
  margin-top: 14px;
}

.type-row__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 5px;
  color: var(--ink-2);
  font-size: 11px;
}

.type-row__head strong {
  color: var(--ink);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.type-track {
  height: 5px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--surface-3);
}

.type-track i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--blue);
}

.weak-reason {
  margin-top: 13px;
  border-top: 1px solid var(--border-soft);
  padding-top: 10px;
}

.weak-reason summary {
  color: var(--link);
  cursor: pointer;
  font-size: 12px;
  user-select: none;
}

.weak-reason p {
  margin: 10px 0 0;
  color: var(--ink-2);
  font-size: 12px;
  line-height: 1.65;
}

.analytics-empty {
  padding: 64px 0;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
}

@media (max-width: 980px) {
  .profile-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dashboard-grid {
    grid-template-columns: 1fr;
  }

  .sample-strip {
    grid-template-columns: 1fr;
  }

  .sample-item {
    border-right: 0;
    border-bottom: 1px solid var(--border-soft);
  }

  .sample-item:last-child {
    border-bottom: 0;
  }
}

@media (max-width: 640px) {
  .analytics-page {
    padding: var(--space-4) var(--space-3) var(--space-8);
  }

  .analytics-head {
    flex-direction: column;
  }

  .profile-grid {
    grid-template-columns: 1fr;
  }

  .metric-card {
    min-height: 108px;
  }

  .trend-chart {
    min-height: 300px;
  }
}
</style>
