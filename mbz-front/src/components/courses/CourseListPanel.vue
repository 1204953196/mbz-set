<!--
  课程列表面板（组长维护）：所有课程页与我的课程页共用。
  统一承接 loading / empty / error 三态与分页，页面本身只负责挂在哪个路由上。
  只展示课程列表：卡片不跳转，不涉及视频。
-->
<template>
  <section class="course-panel">
    <header class="course-panel__head">
      <div class="course-panel__head-text">
        <h2 class="course-panel__title">{{ title }}</h2>
        <p class="course-panel__sub">{{ subtitle }}</p>
      </div>
      <span v-if="showCount" class="course-panel__count">共 {{ total }} 门课程</span>
    </header>

    <div v-if="loading" class="course-panel__grid" aria-busy="true">
      <div v-for="n in SKELETON_COUNT" :key="n" class="course-panel__skeleton"></div>
    </div>

    <div v-else-if="errorMessage.length > 0" class="course-panel__state">
      <p class="course-panel__state-text">{{ errorMessage }}</p>
      <el-button v-if="tokenExpired" type="primary" @click="handleRelogin">重新登录</el-button>
      <el-button v-else type="primary" @click="handleRetry">重试</el-button>
    </div>

    <div v-else-if="items.length === 0" class="course-panel__state">
      <el-empty :description="emptyText" :image-size="120" />
      <router-link v-if="scope === 'mine'" class="course-panel__link" to="/courses">
        去「所有课程」看看 →
      </router-link>
    </div>

    <div v-else class="course-panel__grid">
      <CourseCard v-for="course in items" :key="course.id" :course="course" />
    </div>

    <el-pagination
      v-if="showPagination"
      class="course-panel__pager"
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      layout="prev, pager, next, total"
      @current-change="handlePageChange"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import CourseCard from "@/components/courses/CourseCard.vue";
import {
  COURSE_PAGE_SIZE,
  MbzEduApiError,
  fetchFrontCourseList,
  fetchMyCourseList,
  isTokenExpired,
  type MbzEduCourseItem
} from "@/api/mbzEdu";
import { usePortalStore } from "@/stores/portal";
import type { CourseListPanelProps } from "@/types";

/**
 * 课程列表面板（组长维护）。
 *
 * 结构口径：
 * - scope = "all" 走公开课程列表；scope = "mine" 走需登录凭证的我的课程；
 * - 三态齐备：加载中（骨架）→ 空（el-empty）→ 出错（提示 + 重试 / 重新登录）；
 * - 我的课程凭证过期（code 20081）时给「重新登录」，由用户自己点，不自动踢出登录态；
 * - 分页每页 12 条，与对方站点一致；翻页只换页码，不改其它状态；
 * - 边界：面板只渲染课程列表，不跳转、不播放，也不获取视频列表。
 */
const props = defineProps<CourseListPanelProps>();

/** 加载中的骨架卡片数量 */
const SKELETON_COUNT = 4;

const router = useRouter();
const route = useRoute();
const portal = usePortalStore();

const items = ref<MbzEduCourseItem[]>([]);
const total = ref<number>(0);
const page = ref<number>(1);
const pageSize = COURSE_PAGE_SIZE;
const loading = ref<boolean>(true);
const errorMessage = ref<string>("");
const tokenExpired = ref<boolean>(false);

const title = computed<string>(() => (props.scope === "mine" ? "我的课程" : "所有课程"));

const subtitle = computed<string>(() => (props.scope === "mine" ? "你已购的课程" : "平台在售课程"));

const emptyText = computed<string>(() =>
  props.scope === "mine" ? "还没有已购课程" : "暂无课程"
);

const showCount = computed<boolean>(
  () => !loading.value && errorMessage.value.length === 0 && total.value > 0
);

const showPagination = computed<boolean>(
  () => !loading.value && errorMessage.value.length === 0 && total.value > pageSize
);

async function load(): Promise<void> {
  loading.value = true;
  errorMessage.value = "";
  tokenExpired.value = false;
  try {
    const result =
      props.scope === "mine"
        ? await fetchMyCourseList(page.value, pageSize, portal.token)
        : await fetchFrontCourseList(page.value, pageSize);
    items.value = result.items;
    total.value = result.total;
  } catch (error) {
    items.value = [];
    total.value = 0;
    tokenExpired.value = isTokenExpired(error);
    errorMessage.value =
      error instanceof MbzEduApiError ? error.message : "课程加载失败，请稍后重试";
  } finally {
    loading.value = false;
  }
}

function handlePageChange(next: number): void {
  if (next === page.value) {
    return;
  }
  page.value = next;
  void load();
}

function handleRetry(): void {
  void load();
}

/** 凭证过期：清掉本地登录态后回登录页，并记住原目标页 */
function handleRelogin(): void {
  portal.logout();
  void router.push({ path: "/login", query: { redirect: route.fullPath } });
}

watch(
  () => props.scope,
  () => {
    page.value = 1;
    void load();
  }
);

onMounted(() => {
  void load();
});
</script>

<style scoped>
.course-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.course-panel__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
}

.course-panel__title {
  margin: 0 0 var(--space-1);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.012em;
  color: var(--ink);
}

.course-panel__sub {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink-3);
}

.course-panel__count {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.course-panel__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-5);
}

.course-panel__skeleton {
  height: 280px;
  border-radius: var(--radius-card);
  background: var(--surface-3);
  animation: course-panel-pulse 1.4s ease-in-out infinite;
}

@keyframes course-panel-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.55;
  }
}

.course-panel__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-10) var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
  text-align: center;
}

.course-panel__state-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink-2);
}

.course-panel__link {
  font-size: 14px;
  color: var(--link);
}

.course-panel__pager {
  justify-content: center;
}

@media (max-width: 640px) {
  .course-panel__head {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .course-panel__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
