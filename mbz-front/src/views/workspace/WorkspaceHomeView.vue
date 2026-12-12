<!--
  登录后工作台（组长维护）：/home —— 登录后的功能中枢。
  职责：把「需求里列出的所有功能」以目录形式完整呈现，并给出入口；
  **不复制各功能页的内容**（不渲染题目、不渲染对话、不画图表）。
-->
<template>
  <div class="workspace">
    <!-- 欢迎条 -->
    <header class="workspace__hero">
      <div class="workspace__hero-text">
        <h1 class="workspace__greeting">{{ greeting }}</h1>
        <p class="workspace__lead">
          当前开放的功能都在下面，按能力域展开即可看到每一条需求对应哪个页面。
        </p>
      </div>
    </header>

    <!-- 推荐课程：来自码帮主学院线上课程列表，只展示不跳转 -->
    <section class="workspace__section">
      <div class="workspace__section-head">
        <h2 class="workspace__section-title">推荐课程</h2>
        <p class="workspace__section-sub">来自码帮主学院在售课程</p>
      </div>

      <div v-if="recommendLoading" class="workspace__courses" aria-busy="true">
        <div v-for="n in RECOMMEND_SKELETON" :key="n" class="workspace__course-skeleton"></div>
      </div>
      <p v-else-if="recommendError.length > 0" class="workspace__notice">
        {{ recommendError }}
        <router-link class="workspace__notice-link" to="/courses">前往所有课程 →</router-link>
      </p>
      <p v-else-if="recommended.length === 0" class="workspace__notice">暂无课程</p>
      <div v-else class="workspace__courses">
        <CourseCard v-for="course in recommended" :key="course.id" :course="course" />
      </div>

      <router-link class="workspace__more" to="/courses">查看全部课程 →</router-link>
    </section>

    <!-- 快捷入口：功能页之间的主通道 -->
    <section class="workspace__section">
      <div class="workspace__section-head">
        <h2 class="workspace__section-title">功能入口</h2>
        <p class="workspace__section-sub">页面之间的跳转统一走应用壳左侧导航，这里是快捷方式</p>
      </div>
      <div class="workspace__entries">
        <button
          v-for="entry in quickEntries"
          :key="entry.key"
          class="workspace-entry"
          type="button"
          @click="go(entry.to)"
        >
          <span class="workspace-entry__icon">
            <el-icon><component :is="entry.icon" /></el-icon>
          </span>
          <span class="workspace-entry__body">
            <span class="workspace-entry__title">{{ entry.label }}</span>
            <span class="workspace-entry__desc">{{ entry.desc }}</span>
          </span>
          <span class="workspace-entry__arrow" aria-hidden="true">›</span>
        </button>
      </div>
    </section>

    <!-- 学习闭环：流程说明，不是功能页内容 -->
    <section class="workspace__section">
      <div class="workspace__section-head">
        <h2 class="workspace__section-title">学习闭环</h2>
        <p class="workspace__section-sub">从选课到学情，每一步都有对应页面承接</p>
      </div>
      <ol class="workspace__flow">
        <li v-for="(step, index) in flowSteps" :key="step.key" class="workspace-flow-step">
          <span class="workspace-flow-step__index">{{ index + 1 }}</span>
          <span class="workspace-flow-step__label">{{ step.label }}</span>
          <span class="workspace-flow-step__page">{{ step.page }}</span>
        </li>
      </ol>
    </section>

    <!-- 需求功能目录：本期全部功能一览（FR 编号 → 页面入口） -->
    <section class="workspace__section">
      <div class="workspace__section-head">
        <h2 class="workspace__section-title">功能目录</h2>
        <p class="workspace__section-sub">
          共 {{ coveredFeatureRefs.length }} 条需求功能，按能力域展开，点击条目直达对应页面
        </p>
      </div>

      <el-collapse v-model="activeDomains" class="workspace__domains">
        <el-collapse-item v-for="domain in featureDomains" :key="domain.key" :name="domain.key">
          <template #title>
            <div class="workspace-domain__title">
              <span class="workspace-domain__name">{{ domain.title }}</span>
              <el-tag size="small" effect="plain" class="workspace-domain__owner">{{ domain.owner }}</el-tag>
              <span class="workspace-domain__count">{{ domain.items.length }} 项功能</span>
            </div>
          </template>

          <p class="workspace-domain__summary">{{ domain.summary }}</p>

          <ul class="workspace-features">
            <li v-for="item in domain.items" :key="item.fr" class="workspace-feature">
              <span class="workspace-feature__fr">{{ item.fr }}</span>
              <span class="workspace-feature__body">
                <span class="workspace-feature__title">{{ item.title }}</span>
                <span class="workspace-feature__desc">{{ item.desc }}</span>
              </span>
              <router-link class="workspace-feature__link" :to="item.to">前往</router-link>
            </li>
          </ul>

          <router-link class="workspace-domain__entry" :to="domain.to">
            进入{{ domain.title }} →
          </router-link>
        </el-collapse-item>
      </el-collapse>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, type Component } from "vue";
import { useRouter } from "vue-router";
import { Collection, EditPen, Notebook, Reading, Tickets, TrendCharts } from "@element-plus/icons-vue";

import CourseCard from "@/components/courses/CourseCard.vue";
import { fetchFrontCourseList, type MbzEduCourseItem } from "@/api/mbzEdu";
import { coveredFeatureRefs, featureDomains } from "@/config/features";
import { usePortalStore } from "@/stores/portal";

/**
 * 登录后工作台（组长维护，路由 /home）。
 *
 * 页面结构口径：
 * - 定位 = 登录后的**功能中枢**，回答「我能用哪些功能、每条需求在哪个页面」；
 * - 展示顺序：欢迎条 → 功能入口 → 学习闭环 → 功能目录；
 * - 工作台不保留营销客服：快捷入口、功能目录与左侧导航都不含该域，
 *   访客售前咨询只在门户官网右下角浮窗；
 * - 目录来自 config/features.ts（单一数据源），条目带 FR 编号，展示范围内不重不漏；
 * - 边界：这里**只做目录与入口**，不渲染题目、不渲染对话、不画趋势图 ——
 *   这些内容分别归属 /practice、/exam、/chat、/analytics，页面之间不重复。
 * - 横向跳转统一走应用壳左侧导航（config/navigation.ts），本页快捷入口与之同源。
 */
const router = useRouter();
const portal = usePortalStore();

const greeting = computed(() =>
  portal.account.length > 0 ? `${portal.account}，欢迎回来` : "欢迎回来"
);

interface WorkspaceEntry {
  key: string;
  label: string;
  desc: string;
  to: string;
  icon: Component;
}

const quickEntries: WorkspaceEntry[] = [
  {
    key: "all-courses",
    label: "所有课程",
    desc: "平台在售课程",
    to: "/courses",
    icon: Collection
  },
  {
    key: "my-courses",
    label: "我的课程",
    desc: "已购课程",
    to: "/my-courses",
    icon: Notebook
  },
  {
    key: "teaching",
    label: "答疑助教",
    desc: "课件检索问答，回答可溯源",
    to: "/chat?tab=teaching",
    icon: Reading
  },
  {
    key: "practice",
    label: "自主练习",
    desc: "选课选视频，出题答题与判分",
    to: "/practice",
    icon: EditPen
  },
  {
    key: "exam",
    label: "章节考试",
    desc: "固定题量出卷与考试记录",
    to: "/exam",
    icon: Tickets
  },
  {
    key: "analytics",
    label: "学情看板",
    desc: "画像、掌握度趋势与薄弱点",
    to: "/analytics",
    icon: TrendCharts
  }
];

interface FlowStep {
  key: string;
  label: string;
  page: string;
}

const flowSteps: FlowStep[] = [
  { key: "course", label: "选课程与视频", page: "自主练习" },
  { key: "duration", label: "时长校验 45~120 分钟", page: "自主练习" },
  { key: "generate", label: "即时出题", page: "自主练习" },
  { key: "answer", label: "自然作答", page: "自主练习" },
  { key: "grade", label: "自动判分", page: "自主练习" },
  { key: "review", label: "逐题回顾", page: "自主练习" },
  { key: "analytics", label: "学情聚合", page: "学情看板" }
];

/** 默认展开第一个能力域，其余收起，保证首屏层次清晰 */
const activeDomains = ref<string[]>([featureDomains[0].key]);

/** 推荐课程：取线上课程列表第一页前 6 门 */
const RECOMMEND_SIZE = 6;

/** 推荐课程加载中的骨架卡片数量 */
const RECOMMEND_SKELETON = 3;

const recommended = ref<MbzEduCourseItem[]>([]);
const recommendLoading = ref<boolean>(true);
const recommendError = ref<string>("");

/**
 * 拉取推荐课程。首页只做「展示 + 入口」，接口失败不阻断工作台：
 * 退化成一行提示 + 「前往所有课程」入口。
 */
async function loadRecommended(): Promise<void> {
  recommendLoading.value = true;
  recommendError.value = "";
  try {
    const result = await fetchFrontCourseList(1, RECOMMEND_SIZE);
    recommended.value = result.items;
  } catch {
    recommended.value = [];
    recommendError.value = "推荐课程加载失败";
  } finally {
    recommendLoading.value = false;
  }
}

onMounted(() => {
  void loadRecommended();
});

function go(to: string): void {
  void router.push(to);
}
</script>

<style scoped>
.workspace {
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-5) var(--space-12);
}

/* ---------- 欢迎条 ---------- */
.workspace__hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-6);
  min-height: 168px;
  padding: var(--space-8) var(--space-8) var(--space-8) 36px;
  margin-bottom: var(--space-8);
  background-color: var(--surface);
  background-image: var(--scrim-hero), url("/images/workspace-hero.jpg");
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-card);
}

.workspace__hero-text {
  min-width: 0;
}

.workspace__greeting {
  margin: 0 0 var(--space-3);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.workspace__lead {
  margin: 0;
  max-width: 560px;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink-2);
}

/* ---------- 区块 ---------- */
.workspace__section {
  margin-bottom: var(--space-10);
}

.workspace__section:last-child {
  margin-bottom: 0;
}

.workspace__section-head {
  margin-bottom: var(--space-4);
}

.workspace__section-title {
  margin: 0 0 var(--space-1);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.012em;
  color: var(--ink);
}

.workspace__section-sub {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink-3);
}

/* ---------- 功能入口 ---------- */
.workspace__entries {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.workspace-entry {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 76px;
  padding: var(--space-4) 18px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-base) ease,
    box-shadow var(--duration-base) ease, transform var(--duration-base) var(--ease-out);
}

.workspace-entry:hover {
  border-color: var(--border);
  box-shadow: var(--shadow-card);
}

@media (hover: hover) {
  .workspace-entry:hover {
    transform: translateY(-2px);
  }
}

.workspace-entry:active {
  transform: translateY(0);
}

.workspace-entry:focus-visible {
  outline: var(--focus-outline);
  outline-offset: 2px;
}

.workspace-entry__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-control);
  background: var(--surface-2);
  color: var(--ink-2);
  font-size: 18px;
  transition: background-color var(--duration-base) ease, color var(--duration-base) ease;
}

.workspace-entry:hover .workspace-entry__icon {
  background: var(--blue-soft);
  color: var(--link);
}

.workspace-entry__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.workspace-entry__title {
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
}

.workspace-entry__desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-3);
}

.workspace-entry__arrow {
  flex-shrink: 0;
  color: var(--ink-3);
  font-size: 18px;
  line-height: 1;
  transition: color var(--duration-base) ease, transform var(--duration-base) var(--ease-out);
}

.workspace-entry:hover .workspace-entry__arrow {
  color: var(--link);
  transform: translateX(2px);
}

/* ---------- 推荐课程 ---------- */
.workspace__courses {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-5);
}

.workspace__course-skeleton {
  height: 280px;
  border-radius: var(--radius-card);
  background: var(--surface-3);
}

.workspace__notice {
  margin: 0;
  padding: var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink-2);
}

.workspace__notice-link {
  margin-left: var(--space-2);
  color: var(--link);
}

.workspace__more {
  display: inline-flex;
  align-items: center;
  margin-top: var(--space-4);
  padding: 6px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  font-size: 14px;
  color: var(--link);
  transition: border-color var(--duration-fast) ease, background-color var(--duration-fast) ease;
}

.workspace__more:hover {
  border-color: var(--blue);
  background: var(--blue-soft);
  color: var(--blue-hover);
}

/* ---------- 学习闭环 ---------- */
.workspace__flow {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.workspace-flow-step {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 7px 14px 7px 7px;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--surface);
  font-size: 13px;
  color: var(--ink);
}

.workspace-flow-step__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--blue-soft);
  color: var(--link);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.workspace-flow-step__label {
  white-space: nowrap;
}

.workspace-flow-step__page {
  padding-left: var(--space-2);
  border-left: 1px solid var(--border-soft);
  font-size: 12px;
  color: var(--ink-3);
  white-space: nowrap;
}

/* ---------- 功能目录 ---------- */
.workspace__domains {
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}

.workspace__domains :deep(.el-collapse-item__header) {
  height: 58px;
  padding: 0 var(--space-5);
  font-size: 15px;
  line-height: 1.4;
}

.workspace__domains :deep(.el-collapse-item__header:hover) {
  background: var(--surface-2);
}

.workspace__domains :deep(.el-collapse-item__wrap) {
  padding: 0 var(--space-5) var(--space-5);
}

.workspace__domains :deep(.el-collapse-item:last-child .el-collapse-item__header),
.workspace__domains :deep(.el-collapse-item:last-child .el-collapse-item__wrap) {
  border-bottom: none;
}

.workspace-domain__title {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 0;
  padding-right: var(--space-2);
}

.workspace-domain__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

.workspace-domain__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-3);
  white-space: nowrap;
}

.workspace-domain__summary {
  margin: 0 0 var(--space-3);
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-2);
}

.workspace-features {
  margin: 0 0 var(--space-3);
  padding: 0;
  list-style: none;
}

.workspace-feature {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 11px var(--space-2);
  margin: 0 calc(var(--space-2) * -1);
  border-bottom: 1px solid var(--border-soft);
  border-radius: var(--radius-control);
  transition: background-color var(--duration-fast) ease;
}

.workspace-feature:hover {
  background: var(--surface-2);
}

.workspace-feature:last-child {
  border-bottom: none;
}

.workspace-feature__fr {
  flex-shrink: 0;
  min-width: 64px;
  padding: 3px var(--space-2);
  border-radius: var(--radius-tag);
  background: var(--surface-2);
  color: var(--ink-2);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.workspace-feature:hover .workspace-feature__fr {
  background: var(--surface);
}

.workspace-feature__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.workspace-feature__title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
}

.workspace-feature__desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-3);
}

.workspace-feature__link {
  flex-shrink: 0;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  color: var(--link);
  text-decoration: none;
  transition: background-color var(--duration-fast) ease, color var(--duration-fast) ease;
}

.workspace-feature__link:hover {
  background: var(--blue-soft);
  color: var(--blue-hover);
}

.workspace-domain__entry {
  display: inline-flex;
  align-items: center;
  margin-top: var(--space-1);
  padding: 6px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  font-size: 14px;
  color: var(--link);
  text-decoration: none;
  transition: border-color var(--duration-fast) ease, background-color var(--duration-fast) ease;
}

.workspace-domain__entry:hover {
  border-color: var(--blue);
  background: var(--blue-soft);
  color: var(--blue-hover);
}

/* ---------- 窄屏 ---------- */
@media (max-width: 640px) {
  .workspace {
    padding: var(--space-4) var(--space-3) var(--space-8);
  }

  .workspace__hero {
    min-height: 0;
    padding: var(--space-5);
    margin-bottom: var(--space-6);
  }

  .workspace__greeting {
    font-size: 24px;
  }

  .workspace__section {
    margin-bottom: var(--space-8);
  }

  .workspace__entries {
    grid-template-columns: minmax(0, 1fr);
  }

  .workspace__domains :deep(.el-collapse-item__header) {
    height: 52px;
    padding: 0 var(--space-4);
  }

  .workspace__domains :deep(.el-collapse-item__wrap) {
    padding: 0 var(--space-4) var(--space-4);
  }

  .workspace-feature {
    align-items: flex-start;
  }

  .workspace-flow-step__label {
    white-space: normal;
  }
}
</style>
