<template>
  <main class="analytics-page">
    <header class="analytics-head">
      <div>
        <h1 class="page-heading">学情报告</h1>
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
        <el-button v-if="identityExpired || store.expired" link type="primary" @click="loginAgain">重新登录</el-button>
        <el-button v-else link type="primary" :disabled="busy" @click="refresh">重新加载</el-button>
      </template>
    </el-alert>

    <section v-if="loading && (firstLoad || !store.profile)" class="analytics-skeleton" aria-busy="true">
      <el-skeleton :rows="7" animated />
    </section>

    <template v-else-if="store.profile">
      <div v-if="!store.sample.totalAnswers" class="next-step">
        <span>还没有作答记录，完成练习或考试后就能查看分析。</span>
        <button v-if="store.profile.courseCount" class="action action--small" @click="router?.push('/practice')">开始练习</button>
        <button v-else class="action action--small" @click="router?.push('/courses')">浏览课程</button>
      </div>
      <section class="profile-grid" aria-label="学习画像">
        <article class="metric-card">
          <span class="metric-label">已购课程</span>
          <strong class="metric-value">{{ store.profile.courseCount }}</strong>
          <span class="metric-note">门课程</span>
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
          <span class="metric-note">上次学习或交卷时间</span>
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
          <!--
            模块切换：一门已购课程就是一个模块。买了多门课时在卡片顶部排一排
            按钮，一次只看一个模块的知识点趋势，避免几十条线挤在一张图上。
            只有一个模块时不渲染这一排，保持原来的单图样式。
          -->
          <nav
            v-if="moduleTabs.length > 1"
            class="module-tabs"
            aria-label="切换课程模块"
          >
            <button
              v-for="tab in moduleTabs"
              :key="tab.id"
              type="button"
              class="module-tab"
              :class="{ active: tab.id === activeModuleId }"
              :aria-pressed="tab.id === activeModuleId"
              :title="`${tab.title}：${tab.pointCount} 个知识点，最低 ${(tab.worst * 100).toFixed(0)}%`"
              @click="selectModule(tab.id)"
            >
              <span class="module-tab-name">{{ tab.title }}</span>
              <span class="module-tab-meta">
                {{ tab.pointCount }} 个知识点 · 最低 {{ (tab.worst * 100).toFixed(0) }}%
              </span>
            </button>
          </nav>
          <p v-if="moduleHint" class="module-hint">{{ moduleHint }}</p>
          <!--
            聚焦状态条：知识点一多，光靠自己记「现在看的是哪条」容易迷路，
            所以图上方明确写出当前聚焦的知识点，并给一个一键回到全部的出口。
          -->
          <div v-if="focusItem" class="focus-bar">
            <span class="focus-bar__tag">正在看</span>
            <span class="focus-bar__name" :title="focusItem.title">{{ focusItem.title }}</span>
            <span class="focus-bar__dot" :style="{ background: focusItem.color }" />
            <button type="button" class="focus-bar__clear" @click="clearFocus">
              查看全部 {{ trendLegend.length }} 个知识点
            </button>
          </div>
          <div
            v-if="visibleTrend.length"
            ref="chartEl"
            class="trend-chart"
            role="img"
            :aria-label="trendAriaLabel"
          />
          <el-empty
            v-else
            :image-size="76"
            description="暂无已判分且有知识点归属的作答"
          />
          <!-- 图例放在画布外：知识点一多时 ECharts 内置图例会换行压住横轴。 -->
          <ul v-if="visibleTrend.length && !trendIsSnapshot" class="trend-legend">
            <li v-for="item in trendLegend" :key="item.chapterId">
              <button
                type="button"
                class="trend-legend-item"
                :class="{
                  'is-active': item.chapterId === focusedSeries,
                  'is-dim': focusedSeries !== '' && item.chapterId !== focusedSeries
                }"
                :aria-pressed="item.chapterId === focusedSeries"
                :title="
                  item.chapterId === focusedSeries
                    ? item.title + '（再次点击回到全部）'
                    : item.title + '（点击只看这个知识点的趋势）'
                "
                @click="toggleFocus(item.chapterId)"
              >
                <span class="trend-legend-dot" :style="{ background: item.color }" />
                <span class="trend-legend-label">{{ item.title }}</span>
                <span v-if="item.score !== null" class="trend-legend-score">{{ item.score }}%</span>
              </button>
            </li>
          </ul>
        </article>

        <aside class="panel weak-panel">
          <header class="panel-head">
            <div>
              <h2>优先复习</h2>
            </div>
          </header>

          <div v-if="visibleWeakPoints.length" class="weak-list">
            <article
              v-for="point in visibleWeakPoints"
              :key="point.chapterId"
              class="weak-item"
              :class="{
                'is-clickable': trendFocusable,
                'is-focused': trendFocusable && point.chapterId === focusedSeries
              }"
              :role="trendFocusable ? 'button' : undefined"
              :tabindex="trendFocusable ? 0 : undefined"
              :title="
                trendFocusable
                  ? '点击在左侧趋势图里只看「' + point.chapterTitle + '」的走势'
                  : undefined
              "
              @click="focusFromWeak(point.chapterId)"
              @keydown.enter.self.prevent="focusFromWeak(point.chapterId)"
              @keydown.space.self.prevent="focusFromWeak(point.chapterId)"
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
              <!-- 展开归因是读文字，不该顺带把左侧趋势图切走，这里阻断冒泡。 -->
              <details class="weak-reason" @click.stop>
                <summary>完整归因与建议</summary>
                <p>{{ point.reason }}</p>
              </details>
              <button class="text-link ask" @click.stop="explain(point.topics[0] || point.chapterTitle)">请助教讲解这一点 →</button>
            </article>
          </div>
          <!--
            薄弱点为空要分两种：当前模块有作答但都达标（值得表扬），
            以及完全没有作答数据（不能夸，只能说暂无）。
          -->
          <div v-else-if="visibleTrend.length" class="weak-empty">
            <span class="weak-empty-emoji" role="img" aria-label="点赞">👍</span>
            <strong>这个模块没有薄弱知识点</strong>
            <span>所有知识点正确率都在 60% 以上，状态不错，继续保持这个节奏。</span>
          </div>
          <el-empty
            v-else
            :image-size="76"
            :description="weakEmptyMessage"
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
import { BarChart, LineChart } from "echarts/charts";
import {
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent
} from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { routerKey } from "vue-router";
import { useTeachingStore } from "@/stores/teaching";
import { analyticsApi } from "@/api/analytics";
import { isLearningSessionExpired, useAnalyticsStore } from "@/stores/analytics";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import { useSessionStore } from "@/stores/useSession";
import type { MasteryTrendPoint } from "@/types";

use([
  LineChart,
  // 单日数据画的是按知识点横排的掌握度条形图，必须注册 BarChart。
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  AriaComponent,
  MarkLineComponent,
  MarkAreaComponent,
  // 知识点超过一屏时用纵向滚动条在图内翻看，避免整页被拉得很长。
  DataZoomComponent,
  CanvasRenderer
]);

const router = inject(routerKey, null);
const teaching = useTeachingStore();
function explain(topic: string) {
  teaching.prepare("我想复习「" + topic + "」，请用一个例子讲讲容易出错的地方。", "返回学情报告", "/analytics");
  void router?.push("/chat?tab=teaching");
}
const store = useAnalyticsStore();
const portal = usePortalStore();
const practice = usePracticeStore();
const session = useSessionStore();

const chartEl = ref<HTMLElement | null>(null);

/** 后端把标题拼成「课程 · 课件」，这里用同一分隔符做模块名兜底。 */
const MODULE_SEPARATOR = " · ";

/**
 * 一个模块（课程）的名称。
 *
 * 优先用接口给的 `courseTitle`；旧数据没有该字段时从标题前缀解析；两者都
 * 缺失才落到「未归属模块」，保证按钮不会出现空白标签。
 */
function moduleName(point: MasteryTrendPoint): string {
  if (point.courseTitle) return point.courseTitle;
  const [course, ...rest] = point.chapterTitle.split(MODULE_SEPARATOR);
  return rest.length > 0 ? course : "";
}

/**
 * 当前聚焦的知识点（chapterId），空串表示看全部。
 *
 * 知识点一多，十几条线叠在一起根本读不出走势，所以图例的点击语义是**聚焦**
 * 而不是隐藏：点一条就只画这一条，再点一次回到全部。
 */
const focusedSeries = ref<string>("");

interface ModuleTab {
  id: string;
  title: string;
  /** 该模块下出现过的知识点数，决定图型（超过一屏改用条形滚动）。 */
  pointCount: number;
  /** 该模块最弱知识点的正确率，显示在按钮上帮助判断先看哪个模块。 */
  worst: number;
  /** 该模块最近一次作答日期，用于默认选中「最近练过」的模块。 */
  lastDate: string;
}

/** 把趋势点按模块（课程）分组，生成切换按钮。 */
const moduleTabs = computed<ModuleTab[]>(() => {
  const map = new Map<
    string,
    { title: string; chapters: Set<string>; worst: number; lastDate: string }
  >();
  store.trend.forEach((point) => {
    const id = point.courseId ?? "";
    const title = moduleName(point);
    const entry = map.get(id);
    if (!entry) {
      map.set(id, {
        title,
        chapters: new Set([point.chapterId]),
        worst: point.accuracy,
        lastDate: point.date
      });
      return;
    }
    entry.chapters.add(point.chapterId);
    entry.worst = Math.min(entry.worst, point.accuracy);
    if (point.date > entry.lastDate) entry.lastDate = point.date;
    if (!entry.title && title) entry.title = title;
  });
  return Array.from(map.entries())
    .map(([id, entry]) => ({
      id,
      title: entry.title || "未归属模块",
      pointCount: entry.chapters.size,
      worst: entry.worst,
      lastDate: entry.lastDate
    }))
    // 最近练过的模块排最前；同一天时知识点多的排前（数据更完整，更可能
    // 是当前正在学的那门课），再按名称保证顺序稳定。
    .sort(
      (left, right) =>
        right.lastDate.localeCompare(left.lastDate) ||
        right.pointCount - left.pointCount ||
        left.title.localeCompare(right.title, "zh-CN")
    );
});

const activeModuleId = ref<string | null>(null);

/** 已购课程数与有作答记录的模块数不一致时，提示还有哪些课程没有数据。 */
const moduleHint = computed(() => {
  const total = store.profile?.courseCount ?? 0;
  // 旧接口没有课程归属，无法据此推断还有几门课未练习。
  if (moduleTabs.value.some(tab => !tab.id)) return "";
  const covered = moduleTabs.value.length;
  if (total > covered && covered > 0) {
    return `已购 ${total} 门课程，其中 ${covered} 门有作答记录。其余课程暂无练习或考试数据可分析。`;
  }
  return "";
});

/** 默认选中最近练过的模块：排序后第一个就是它。 */
function pickDefaultModule(tabs: ModuleTab[]): string | null {
  return tabs[0]?.id ?? null;
}

watch(
  moduleTabs,
  (tabs) => {
    if (!tabs.some((tab) => tab.id === activeModuleId.value)) {
      activeModuleId.value = pickDefaultModule(tabs);
      // 换模块后上一模块里被聚焦的知识点不应影响新模块的默认显示。
      focusedSeries.value = "";
    }
  },
  { immediate: true }
);

/** 当前模块的趋势点：图只画当前模块，按钮负责切换，不并列几十条线。 */
const visibleTrend = computed<MasteryTrendPoint[]>(() => {
  if (store.trend.length === 0) return [];
  return store.trend.filter((point) => (point.courseId ?? "") === activeModuleId.value);
});

/** 薄弱点跟随当前模块过滤，避免出现「图上是 A 课、卡片是 B 课」的错位。 */
const visibleWeakPoints = computed(() => {
  if (store.trend.length === 0) return store.weakPoints;
  return store.weakPoints.filter((point) => (point.courseId ?? "") === activeModuleId.value);
});

/** 当前模块内出现过的日期数：1 天代表没有走势可画。 */
const trendDates = computed(() => new Set(visibleTrend.value.map((point) => point.date)));

/** 当前模块内出现了几个知识点。 */
const knowledgeCount = computed(
  () => new Set(visibleTrend.value.map((point) => point.chapterId)).size
);

/** 条形快照的门槛：与「一屏 8 条」保持一致。 */
const SNAPSHOT_MIN_KNOWLEDGE_POINTS = 8;

/**
 * 单日 + 知识点超过一屏时才换成条形快照。
 *
 * 一屏是 8 个：8 个点竖排在一根日期刻度上是用户确认过的原始样式，不改；
 * 超过 8 个再竖排就挤成一团标签，改用按知识点横排 + 图内滚动。
 */
const trendIsSnapshot = computed(
  () =>
    visibleTrend.value.length > 0 &&
    trendDates.value.size === 1 &&
    knowledgeCount.value > SNAPSHOT_MIN_KNOWLEDGE_POINTS
);

const trendAriaLabel = computed(() => {
  if (focusItem.value) {
    return `知识点「${focusItem.value.title}」掌握度趋势折线图`;
  }
  return trendIsSnapshot.value ? "各知识点掌握度条形图" : "各知识点掌握度趋势折线图";
});

const identityLoading = ref(false);
// 交卷后重进时，Pinia 里可能仍是上次成绩。仅手动刷新时保留当前图表。
const firstLoad = ref(true);
const identityError = ref("");
const identityExpired = ref(false);
let chart: ReturnType<typeof init> | null = null;
let chartObserver: ResizeObserver | null = null;

const busy = computed<boolean>(() => identityLoading.value || store.loading);
const loading = computed<boolean>(() => busy.value);
const message = computed<string>(() => identityError.value || store.error);
const weakEmptyMessage = computed(() => {
  return store.sample.totalAnswers ? "作答暂未关联章节，无法生成复习建议" : "暂无已判分的作答数据";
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

/** 复用已认证的身份，演示学员不得用于查询真实学情。 */
async function resolveStudentId(): Promise<string> {
  if (!portal.token.trim()) return "";
  if (session.studentId) return session.studentId;
  if (practice.studentId && !practice.demoMode) return practice.studentId;
  return analyticsApi.memberId(portal.token);
}

let revision = 0;
async function loadBoard(): Promise<void> {
  const current = ++revision;
  const token = portal.token;
  identityLoading.value = true;
  identityError.value = "";
  identityExpired.value = false;
  try {
    const studentId = await resolveStudentId();
    if (current !== revision || token !== portal.token) return;
    if (!studentId) {
      identityExpired.value = true;
      identityError.value = "未找到当前登录学员，请重新登录课程平台";
      store.reset();
      return;
    }
    session.setStudentId(studentId);
    // 课程平台会话透传给后端：已购课程与课件数必须读真实接口，不能读空缓存表。
    await store.load(studentId, token);
  } catch (reason) {
    if (current !== revision || token !== portal.token) return;
    identityExpired.value = isLearningSessionExpired(reason);
    identityError.value = reason instanceof Error ? reason.message : "学员身份读取失败";
    store.reset();
  } finally {
    if (current === revision) {
      identityLoading.value = false;
      firstLoad.value = false;
    }
  }
}

function loginAgain() {
  portal.logout();
  void router?.replace({ path: "/login", query: { redirect: "/analytics" } });
}

function refresh(): void {
  void loadBoard();
}

function drawChart(): void {
  if (!chartEl.value || visibleTrend.value.length === 0) {
    chartObserver?.disconnect();
    chartObserver = null;
    chart?.dispose();
    chart = null;
    return;
  }
  chart ??= init(chartEl.value, undefined, { renderer: "canvas" });
  if (!chartObserver && typeof ResizeObserver !== "undefined") {
    chartObserver = new ResizeObserver(resizeChart);
    chartObserver.observe(chartEl.value);
  }
  chart.setOption(chartOption(visibleTrend.value), true);
}

/**
 * 后端把章节标题拼成「课程 · 课件」（见 event_source 的 _answers），这里按同一
 * 分隔符识别课程。
 */
const COURSE_SEPARATOR = " · ";

/** 超长名称截断，避免纵轴或图例被撑开。 */
function shorten(text: string, limit: number): string {
  return text.length > limit ? text.slice(0, limit - 1) + "…" : text;
}

/**
 * 把「课程 · 课件」拆成两行富文本，纵轴才看得清是哪门课的哪个知识点。
 * 没有课程前缀的旧数据直接返回单行截断后的标题。
 */
function twoLineTitle(value: string): string {
  const [course, ...rest] = value.split(COURSE_SEPARATOR);
  const lesson = rest.join(COURSE_SEPARATOR);
  if (!lesson) {
    return shorten(value, 24);
  }
  return `{course|${shorten(course, 12)}}\n{lesson|${shorten(lesson, 18)}}`;
}

/** 折线配色：知识点可能一次出现十几个，备足 12 色以减少重色。 */
const SERIES_PALETTE = [
  "#087f70", "#de8e23", "#5583db", "#9056b0", "#bc5c75", "#ff375f",
  "#5e5ce6", "#ffd60a", "#00c7be", "#ac8e68", "#ff6482", "#8e8e93"
];

/**
 * 当前模块内知识点去重后的图例项（颜色与折线一致）。
 *
 * 图例不能交给 ECharts 画在画布底部：知识点一多就会换行占掉半张图，
 * 把横轴日期和折线一起盖住。这里改成图表下方的 HTML 列表，
 * 高度固定、可滚动、可点击聚焦单条曲线。
 */
const trendLegend = computed(() => {
  const seen = new Map<string, MasteryTrendPoint>();
  visibleTrend.value.forEach((point) => {
    if (!seen.has(point.chapterId)) {
      seen.set(point.chapterId, point);
    }
  });
  return Array.from(seen.entries()).map(([chapterId, point], index) => ({
    chapterId,
    title: point.chapterTitle,
    score: trendDates.value.size === 1 ? percent(point.accuracy) : null,
    color: SERIES_PALETTE[index % SERIES_PALETTE.length]
  }));
});

/** 当前聚焦到的图例项：颜色与标题都要跟图里的那条线一致。 */
const focusItem = computed(() =>
  trendLegend.value.find((item) => item.chapterId === focusedSeries.value)
);

/**
 * 薄弱点卡片是否可点着去聚焦趋势图。
 *
 * 只有折线（多天、至少两条线）时才有意义：单日条形图已经每个知识点一根，
 * 单击没有任何额外信息，不给卡片加可点样式，避免点了没反应。
 */
const trendFocusable = computed(
  () => visibleTrend.value.length > 0 && !trendIsSnapshot.value && trendLegend.value.length > 1
);

/** 数据刷新或换模块后，聚焦的那条可能已经不在图里，自动回到全部。 */
watch(trendLegend, (list) => {
  if (trendIsSnapshot.value || !list.some((item) => item.chapterId === focusedSeries.value)) {
    focusedSeries.value = "";
  }
});

/** 切换模块：图与薄弱点一起换成该模块的数据，聚焦状态重置。 */
function selectModule(id: string): void {
  if (id === activeModuleId.value) return;
  activeModuleId.value = id;
  focusedSeries.value = "";
}

/** 点一次聚焦这条线，再点一次回到全部。 */
function toggleFocus(chapterId: string): void {
  focusedSeries.value = focusedSeries.value === chapterId ? "" : chapterId;
}

function clearFocus(): void {
  if (!focusedSeries.value) return;
  focusedSeries.value = "";
}

/** 点右侧薄弱点卡片：把左侧趋势图聚焦到同一个知识点，两边对得上。 */
function focusFromWeak(chapterId: string): void {
  if (!trendFocusable.value) return;
  if (!trendLegend.value.some((item) => item.chapterId === chapterId)) return;
  toggleFocus(chapterId);
}

function chartOption(points: MasteryTrendPoint[]) {
  const dates = Array.from(new Set(points.map((point) => point.date))).sort();
  // 单日且知识点超过一屏（8 个）时，竖排点会挤成一团标签，改用按知识点
  // 横排的掌握度快照；8 个以内保持原来的竖排点样式。
  const knowledgePoints = new Set(points.map((point) => point.chapterId)).size;
  if (dates.length === 1 && knowledgePoints > SNAPSHOT_MIN_KNOWLEDGE_POINTS) {
    return snapshotOption(points);
  }
  const chapters = new Map<string, string>();
  points.forEach((point) => chapters.set(point.chapterId, point.chapterTitle));
  const all = Array.from(chapters.entries()).map(([chapterId, title], index) => ({
    chapterId,
    title,
    index
  }));
  // 聚焦只画一条；聚焦的那条若不在当前模块（刚换模块/刚刷新），按全部处理。
  const focused = all.some((item) => item.chapterId === focusedSeries.value)
    ? focusedSeries.value
    : "";
  const visible = focused ? all.filter((item) => item.chapterId === focused) : all;
  const single = visible.length === 1;
  // 同日同分的点围绕日期刻度横向排开，保留各自的颜色和真实纵坐标。
  const groups = new Map<number, string[]>();
  if (dates.length === 1 && !single) {
    for (const point of points) {
      const score = percent(point.accuracy);
      const group = groups.get(score) ?? [];
      group.push(point.chapterId);
      groups.set(score, group);
    }
  }
  // 线多了要细、要去掉面积，否则互相盖住；聚焦时反过来，把这一条加粗加重。
  const crowded = all.length > 6 && !single;
  const series = visible.map(({ chapterId, title, index }, position) => ({
    name: title,
    type: "line",
    smooth: 0.25,
    symbol: "circle",
    // 单日单课程走折线分支时没有走势，用大一点的点加百分比标签保持原样。
    symbolSize: dates.length === 1 ? 11 : single ? 9 : 7,
    connectNulls: false,
    // 鼠标悬停高亮当前知识点、淡化其余，十几条线时才分得清。
    emphasis: { focus: "series" },
    label: {
      // 单日要看每个点的数值；聚焦时只有一个知识点，标出每个点更好读。
      show: dates.length === 1 || single,
      // 单日所有点落在同一根竖线上，标签放上方会上下挤在一起；
      // 改放右侧，同分时只让最右侧的点显示数值。
      position: dates.length === 1 ? "right" : "top",
      formatter: "{c}%",
      color: "#55555a",
      fontWeight: 500
    },
    data: dates.map((date, index) => {
      const point = points.find(
        (item) => item.chapterId === chapterId && item.date === date
      );
      if (!point) return null;
      const value = percent(point.accuracy);
      const group = groups.get(value);
      if (group && group.length > 1) {
        const slot = group.indexOf(chapterId);
        return {
          value,
          symbolOffset: [(slot - (group.length - 1) / 2) * 14, 0],
          label: { show: slot === group.length - 1 }
        };
      }
      // 首尾点贴着画布边，标签默认居中会被裁掉半个数字。
      // 首点朝右上方摆；末点放到点的右侧空白里，避免压在下降的折线上。
      if (dates.length > 1 && (index === 0 || index === dates.length - 1)) {
        const first = index === 0;
        return {
          value,
          label: first
            ? { position: "top", align: "left", offset: [3, -2] }
            : { position: "right", offset: [8, 0] }
        };
      }
      return value;
    }),
    lineStyle: {
      width: crowded ? 2 : 3,
      color: SERIES_PALETTE[index % SERIES_PALETTE.length]
    },
    itemStyle: { color: SERIES_PALETTE[index % SERIES_PALETTE.length] },
    // 只有少量曲线时用淡色面积衬托走势；线一多面积会互相叠加成灰块。
    areaStyle: crowded ? undefined : { opacity: single ? 0.12 : 0.06 },
    // 薄弱线挂在第一条可见曲线上，避免隐藏首条后整条参考线消失。
    markLine: position === 0
      ? {
          silent: true,
          symbol: "none",
          label: {
            formatter: "60% 薄弱线",
            color: "#c3102b",
            // 放在左端上方：右端常被密集曲线和数值标签占满。
            position: "insideStartTop",
            // 线密时标签会压在曲线上，加浅色底衬保证文字可读。
            backgroundColor: "rgba(255, 255, 255, 0.86)",
            padding: [2, 4],
            borderRadius: 3
          },
          lineStyle: { color: "#ff3b30", type: "dashed", width: 1 },
          data: [{ yAxis: 60 }]
        }
      : undefined,
    markArea: position === 0
      ? {
          silent: true,
          itemStyle: { color: "rgba(255, 59, 48, 0.045)" },
          data: [[{ yAxis: 0 }, { yAxis: 60 }]]
        }
      : undefined
  }));

  return {
    animationDuration: 360,
    color: SERIES_PALETTE,
    aria: { enabled: true, decal: { show: false } },
    tooltip: {
      trigger: "axis",
      confine: true,
      valueFormatter: (value: unknown) =>
        typeof value === "number" ? value.toFixed(1) + "%" : "—"
    },
    // 图例由页面用 HTML 渲染在图表下方，画布内不再占位。
    // 右边留 54px：末点标签摆在点的右侧，太窄会被画布裁掉。
    grid: { left: 44, right: 54, top: 24, bottom: 30 },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: dates,
      axisLine: { lineStyle: { color: "#d2d2d7" } },
      // 日期跨度大时抽稀标签，避免横轴糊成一片。
      axisLabel: { color: "#6b6b70", hideOverlap: true }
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

function snapshotOption(points: MasteryTrendPoint[]) {
  // 快照按正确率升序，配合纵轴 inverse，最弱的知识点排在最上面。
  const ordered = [...points].sort((a, b) => a.accuracy - b.accuracy);
  // 超过 6 条就启用图内纵向滚动：每条知识点要占两行标签（课程名 + 课件名），
  // 一屏塞 8 条会把标签压扁甚至顶出画布。
  const scrollable = ordered.length > 6;
  return {
    animationDuration: 360,
    aria: { enabled: true, decal: { show: false } },
    tooltip: {
      trigger: "item",
      confine: true,
      valueFormatter: (value: unknown) =>
        typeof value === "number" ? value.toFixed(1) + "%" : "—"
    },
    grid: {
      left: 12,
      right: scrollable ? 86 : 64,
      top: 20,
      bottom: 26,
      containLabel: true
    },
    dataZoom: scrollable
      ? [
          {
            type: "inside",
            yAxisIndex: 0,
            startValue: 0,
            endValue: 5,
            zoomOnMouseWheel: false,
            moveOnMouseWheel: true,
            moveOnMouseMove: true
          },
          {
            type: "slider",
            yAxisIndex: 0,
            orient: "vertical",
            right: 6,
            width: 10,
            startValue: 0,
            endValue: 5,
            showDetail: false,
            brushSelect: false,
            fillerColor: "rgba(0, 113, 227, 0.14)",
            borderColor: "#d2d2d7",
            handleSize: 12,
            handleStyle: { color: "#ffffff", borderColor: "#b8b8bd" }
          }
        ]
      : undefined,
    xAxis: {
      type: "value",
      min: 0,
      max: 100,
      axisLabel: { formatter: "{value}%", color: "#6b6b70" },
      splitLine: { lineStyle: { color: "#ececf0" } }
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: ordered.map((point) => point.chapterTitle),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#d2d2d7" } },
      // 课程名一行小字、课件名一行正文；完整标题仍在 tooltip 里。
      axisLabel: {
        margin: 10,
        formatter: (value: string) => twoLineTitle(value),
        rich: {
          course: { color: "#8e8e93", fontSize: 10, lineHeight: 14 },
          lesson: { color: "#3f3f46", fontSize: 11, lineHeight: 16 }
        }
      }
    },
    series: [
      {
        name: "掌握度",
        type: "bar",
        barMaxWidth: 16,
        // 0% 的知识点原本什么也画不出来，加一条浅色底槽表示“有这个知识点”。
        showBackground: true,
        backgroundStyle: { color: "rgba(0, 0, 0, 0.035)", borderRadius: 4 },
        data: ordered.map((point) => {
          const value = percent(point.accuracy);
          // 低于薄弱线用红色，其余用主色，颜色本身就能读出强弱。
          return {
            value,
            itemStyle: { color: value < 60 ? "#ff3b30" : "#0071e3" }
          };
        }),
        label: {
          show: true,
          position: "right",
          formatter: "{c}%",
          color: "#55555a",
          fontWeight: 500
        },
        markLine: {
          silent: true,
          symbol: "none",
          // 竖直薄弱线：标签放在顶端，别压在横轴刻度上。
          label: { formatter: "60% 薄弱线", color: "#c3102b", position: "start" },
          lineStyle: { color: "#ff3b30", type: "dashed", width: 1 },
          data: [{ xAxis: 60 }]
        }
      }
    ]
  };
}

function resizeChart(): void {
  chart?.resize();
}

watch([() => portal.account, () => portal.token], loadBoard, { immediate: true });
// 学习首页也会更新这份数据，应在当前图表容器挂载后绘制最新结果。
watch([chartEl, visibleTrend, focusedSeries], drawChart, { flush: "post" });
onMounted(() => window.addEventListener("resize", resizeChart));

onBeforeUnmount(() => {
  revision++;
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
  padding-bottom: 22px;
}

.analytics-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-5);
  margin-bottom: var(--space-6);
}

.next-step { padding: 16px; background: var(--tint); display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; border-radius: 16px; font-size: 14px; }
.ask { font-size: 13px; margin-top: 12px; }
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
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
  border-color: #9bddcd;
  background: linear-gradient(155deg, #ffffff 25%, var(--tint) 100%);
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
  min-width: 0;
  overflow-wrap: anywhere;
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

.module-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 2px 0 10px;
}

.module-tab {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
  max-width: 240px;
  padding: 7px 12px;
  border: 1px solid #d2d2d7;
  border-radius: 10px;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.module-tab:hover {
  border-color: #b8b8bd;
}

.module-tab.active {
  border-color: var(--brand-dark);
  background: var(--tint);
}

.module-tab-name {
  overflow: hidden;
  max-width: 100%;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.module-tab.active .module-tab-name {
  color: var(--brand-dark);
}

.module-tab-meta {
  color: var(--ink-3);
  font-size: 11px;
}

.module-hint {
  margin: 0 0 8px;
  color: var(--ink-3);
  font-size: 12px;
}

.trend-legend {
  display: grid;
  /* 「课程 · 课件」要完整可读，150px 一栏会把标题截成半句话，一栏放宽到 200px。 */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
  gap: 3px 10px;
  max-height: 200px;
  margin: 0;
  padding: 6px 2px 0;
  overflow-y: auto;
  list-style: none;
}

.trend-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink-2);
  font-size: 11px;
  line-height: 16px;
  text-align: left;
  cursor: pointer;
}

.trend-legend-item.is-active {
  color: var(--brand-dark);
  font-weight: 600;
}

.trend-legend-item.is-active .trend-legend-label {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.trend-legend-item.is-dim {
  opacity: 0.38;
}

.trend-legend-item.is-dim:hover {
  opacity: 0.72;
}

.trend-legend-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.trend-legend-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.weak-list {
  display: grid;
  gap: 10px;
}

.weak-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 220px;
  padding: 16px 12px;
  text-align: center;
}

.weak-empty-emoji {
  font-size: 54px;
  line-height: 1.1;
}

.weak-empty strong {
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}

.weak-empty span:last-child {
  max-width: 240px;
  color: var(--ink-3);
  font-size: 12px;
  line-height: 18px;
}

.weak-item {
  padding: 14px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--surface-2);
}

/* 折线可聚焦时卡片才可点：点一下把左侧趋势图切到同一个知识点。 */
.weak-item.is-clickable {
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.weak-item.is-clickable:hover {
  border-color: var(--brand);
}

.weak-item.is-clickable:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}

.weak-item.is-focused {
  border-color: var(--brand-dark);
  background: var(--tint);
}

.focus-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--tint);
  font-size: 11px;
  line-height: 18px;
}

.focus-bar__tag {
  flex: none;
  color: var(--brand-dark);
  font-weight: 600;
}

.focus-bar__name {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.focus-bar__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.focus-bar__clear {
  flex: none;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--brand-dark);
  font-size: 11px;
  cursor: pointer;
}

.focus-bar__clear:hover {
  text-decoration: underline;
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

@media (max-width: 1090px) {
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
  .next-step { align-items: flex-start; flex-direction: column; }

  .metric-card {
    min-height: 97px;
  }

  .trend-chart {
    min-height: 300px;
  }
}
</style>
