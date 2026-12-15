<template>
  <section class="course-panel">
    <header class="course-panel__head">
      <div class="course-panel__head-text">
        <h1 class="page-heading">{{ title }}</h1>
        <p class="course-panel__sub">{{ subtitle }}</p>
      </div>
      <span v-if="showCount" class="course-panel__count" aria-live="polite">共 {{ total }} 门课程</span>
    </header>

    <template v-if="props.scope === 'all'">
      <form class="course-search" role="search" @submit.prevent="applySearch">
        <label class="sr-only" for="course-keyword">搜索课程</label>
        <el-input id="course-keyword" v-model="keywordInput" clearable placeholder="搜索课程名称或关键词">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button class="course-search__submit" type="primary" native-type="submit">搜索</el-button>
      </form>

      <div class="course-filter" aria-label="课程筛选">
        <template v-if="subjects.length > 0">
          <div class="course-filter__row">
            <span id="course-category-label" class="course-filter__label">课程类别</span>
            <div class="course-filter__options" role="group" aria-labelledby="course-category-label">
              <button type="button" class="course-filter__pill" :class="{ 'is-active': parentId === '' }"
                :aria-pressed="parentId === ''" @click="chooseParent('')">全部</button>
              <button v-for="subject in subjects" :key="subject.id" type="button" class="course-filter__pill"
                :class="{ 'is-active': parentId === subject.id }" :aria-pressed="parentId === subject.id"
                @click="chooseParent(subject.id)">{{ subject.title }}</button>
            </div>
          </div>
          <div v-if="parentId && currentChildren.length > 0" class="course-filter__row course-filter__row--sub">
            <span id="course-subject-label" class="course-filter__label">细分方向</span>
            <div class="course-filter__options" role="group" aria-labelledby="course-subject-label">
              <button type="button" class="course-filter__pill" :class="{ 'is-active': subjectId === '' }"
                :aria-pressed="subjectId === ''" @click="chooseChild('')">全部</button>
              <button v-for="child in currentChildren" :key="child.id" type="button" class="course-filter__pill"
                :class="{ 'is-active': subjectId === child.id }" :aria-pressed="subjectId === child.id"
                @click="chooseChild(child.id)">{{ child.title }}</button>
            </div>
          </div>
        </template>
        <div class="course-filter__row course-filter__row--sort">
          <span id="course-sort-label" class="course-filter__label">排序</span>
          <div class="course-filter__options" role="group" aria-labelledby="course-sort-label">
            <button v-for="option in SORT_OPTIONS" :key="option.key" type="button"
              class="course-filter__pill course-filter__pill--sort"
              :class="{ 'is-active': sortKey === option.key }" :aria-pressed="sortKey === option.key"
              @click="chooseSort(option.key)">
              {{ option.label }}
              <span v-if="sortKey === option.key" class="course-filter__arrow" aria-hidden="true">↓</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="hasActiveFilter" class="course-panel__active" aria-live="polite">
        <span>已按 {{ activeFilterText }} 筛选</span>
        <el-button link type="primary" @click="resetFilters">清除筛选</el-button>
      </div>
    </template>

    <div v-if="loading" class="course-panel__grid" aria-busy="true">
      <div v-for="n in SKELETON_COUNT" :key="n" class="course-panel__skeleton"></div>
    </div>

    <div v-else-if="errorMessage.length > 0" class="course-panel__state">
      <p class="course-panel__state-text">{{ errorMessage }}</p>
      <el-button v-if="tokenExpired" type="primary" @click="handleRelogin">重新登录</el-button>
      <el-button v-else type="primary" @click="handleRetry">重试</el-button>
      <router-link v-if="scope === 'all'" class="text-link" to="/?all=1#courses">浏览公开课程目录 →</router-link>
    </div>

    <div v-else-if="items.length === 0" class="course-panel__state">
      <el-empty :description="emptyText" :image-size="120" />
      <router-link v-if="scope === 'mine'" class="course-panel__link" to="/courses">
        去「所有课程」看看 →
      </router-link>
    </div>

    <div v-else class="course-panel__grid">
      <CourseCard v-for="course in items" :key="course.id" :course="course" :scope="props.scope" />
    </div>

    <el-pagination
      v-if="showPagination"
      class="course-panel__pager"
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      :pager-count="5"
      layout="prev, pager, next"
      @current-change="handlePageChange"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Search } from "@element-plus/icons-vue";

import CourseCard from "@/components/courses/CourseCard.vue";
import {
  COURSE_PAGE_SIZE,
  MbzEduApiError,
  fetchAllSubjects,
  fetchFrontCourseList,
  fetchMyCourseList,
  isTokenExpired,
  type CourseListFilter,
  type MbzEduCourseItem,
  type MbzEduSubject,
  type MbzEduSubjectChild
} from "@/api/mbzEdu";
import { usePortalStore } from "@/stores/portal";
import type { CourseListPanelProps } from "@/types/course";

/**
 * 课程列表面板（组长维护）。
 *
 * 结构口径：
 * - scope = "all" 走公开课程列表；scope = "mine" 走需登录凭证的我的课程；
 * - 三态齐备：加载中（骨架）→ 空（el-empty）→ 出错（提示 + 重试 / 重新登录）；
 * - 我的课程凭证过期（code 20081）时给「重新登录」，由用户自己点，不自动踢出登录态；
 * - 分页每页 12 条，与对方站点一致；翻页只换页码，不改其它状态；
 * - 所有课程额外提供：关键词搜索、两级课程类别筛选、销量/最新/价格排序，
 *   口径与对方站点 /course 页面一致（keyword 走路径段，其余走请求体）；
 *   不传筛选时依旧是两参数调用，保持原有行为与测试口径。
 */
const props = defineProps<CourseListPanelProps>();

/** 加载中的骨架卡片数量 */
const SKELETON_COUNT = 4;

type SortKey = "" | "buyCount" | "gmtCreate" | "price";

/** 排序项与对方站点顺序一致，单选、再点取消 */
const SORT_OPTIONS: ReadonlyArray<{ key: Exclude<SortKey, "">; label: string }> = [
  { key: "buyCount", label: "销量" },
  { key: "gmtCreate", label: "最新" },
  { key: "price", label: "价格" }
];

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

/** 搜索框草稿与已生效关键词分离：回车/点按钮才触发查询，避免逐字请求 */
const keywordInput = ref<string>("");
const keyword = ref<string>("");
const parentId = ref<string>("");
const subjectId = ref<string>("");
const sortKey = ref<SortKey>("");
const subjects = ref<MbzEduSubject[]>([]);

const currentChildren = computed<MbzEduSubjectChild[]>(() =>
  subjects.value.find(subject => subject.id === parentId.value)?.children ?? []
);

/** 筛选条件：仅在有值时组装，缺省返回 null 走原两参数调用 */
const activeFilter = computed<CourseListFilter | null>(() => {
  const filter: CourseListFilter = {};
  if (keyword.value) filter.keyword = keyword.value;
  if (parentId.value) filter.subjectParentId = parentId.value;
  if (subjectId.value) filter.subjectId = subjectId.value;
  if (sortKey.value === "buyCount") filter.buyCountSort = "1";
  else if (sortKey.value === "gmtCreate") filter.gmtCreateSort = "1";
  else if (sortKey.value === "price") filter.priceSort = "1";
  return Object.keys(filter).length > 0 ? filter : null;
});

const hasActiveFilter = computed<boolean>(() => activeFilter.value !== null);

/** 已生效筛选的可读摘要，供「已按…筛选」提示使用 */
const activeFilterText = computed<string>(() => {
  const parts: string[] = [];
  if (keyword.value) parts.push(`关键词“${keyword.value}”`);
  const parent = subjects.value.find(subject => subject.id === parentId.value);
  if (parent) parts.push(parent.title);
  const child = currentChildren.value.find(item => item.id === subjectId.value);
  if (child) parts.push(child.title);
  const sort = SORT_OPTIONS.find(option => option.key === sortKey.value);
  if (sort) parts.push(`${sort.label}优先`);
  return parts.join(" · ");
});

const title = computed<string>(() => (props.scope === "mine" ? "我的课程" : "所有课程"));

const subtitle = computed<string>(() => (props.scope === "mine" ? "选择已学课程，开始练习或检查章节掌握情况。" : "按类别、关键词或排序快速找到想学的课程。"));

const emptyText = computed<string>(() => {
  if (props.scope === "mine") return "还没有已购课程";
  return hasActiveFilter.value ? "没有符合条件的课程，试试调整筛选条件" : "暂无课程";
});

const showCount = computed<boolean>(
  () => !loading.value && errorMessage.value.length === 0 && total.value > 0
);

const showPagination = computed<boolean>(
  () => !loading.value && errorMessage.value.length === 0 && total.value > pageSize
);

let revision = 0;
async function load(): Promise<void> {
  const request = ++revision;
  loading.value = true;
  errorMessage.value = "";
  tokenExpired.value = false;
  try {
    const filter = activeFilter.value;
    const result =
      props.scope === "mine"
        ? await fetchMyCourseList(page.value, pageSize, portal.token)
        : filter
          ? await fetchFrontCourseList(page.value, pageSize, filter)
          : await fetchFrontCourseList(page.value, pageSize);
    if (request !== revision) return;
    items.value = result.items;
    total.value = result.total;
  } catch (error) {
    if (request !== revision) return;
    items.value = [];
    total.value = 0;
    tokenExpired.value = isTokenExpired(error);
    errorMessage.value = error instanceof MbzEduApiError ? error.message
      : tokenExpired.value ? "登录凭证已过期，请重新登录" : "课程加载失败，请稍后重试";
  } finally {
    if (request === revision) loading.value = false;
  }
}

/** 分类树尽力而为：拿不到就隐藏分类行，不影响课程列表本身 */
async function loadSubjects(): Promise<void> {
  try {
    const list = await fetchAllSubjects();
    subjects.value = Array.isArray(list) ? list : [];
  } catch {
    subjects.value = [];
  }
}

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
}

function chooseParent(id: string): void {
  parentId.value = id;
  subjectId.value = "";
}

function chooseChild(id: string): void {
  subjectId.value = id;
}

function chooseSort(key: Exclude<SortKey, "">): void {
  sortKey.value = sortKey.value === key ? "" : key;
}

function resetFilters(): void {
  keywordInput.value = "";
  keyword.value = "";
  parentId.value = "";
  subjectId.value = "";
  sortKey.value = "";
}

function handlePageChange(next: number): void {
  if (next === page.value) {
    return;
  }
  page.value = next;
  window.scrollTo(0, 0);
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
  [() => props.scope, () => props.scope === "mine" ? portal.token : ""],
  () => {
    page.value = 1;
    if (props.scope === "all") void loadSubjects();
    void load();
  }
);

// 任一筛选变化都回到第一页重新查询；Vue 会把同一次事件里的多次赋值合并为一次回调
watch([keyword, parentId, subjectId, sortKey], () => {
  if (props.scope !== "all") return;
  page.value = 1;
  void load();
});

onMounted(() => {
  if (props.scope === "all") void loadSubjects();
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

.course-panel__sub {
  margin: 0;
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-3);
}

.course-panel__count {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

/* 搜索：与筛选同色系，窄屏下输入框自适应、按钮保持可点尺寸 */
.course-search {
  display: flex;
  gap: var(--space-3);
  align-items: center;
}

.course-search .el-input {
  max-width: 420px;
}

.course-search__submit {
  min-height: 40px;
  padding-inline: var(--space-5);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* 筛选区：沿用 token 的浅底与圆角，选中项用品牌色而非参考站橙色 */
.course-filter {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: var(--space-4);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface-2);
}

.course-filter__row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.course-filter__row--sub {
  padding-top: 10px;
  border-top: 1px dashed var(--border-soft);
}

.course-filter__label {
  flex: 0 0 56px;
  padding-top: 6px;
  font-size: 13px;
  color: var(--ink-3);
}

.course-filter__options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  min-width: 0;
}

.course-filter__pill {
  min-height: 32px;
  padding: 4px 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
  transition: border-color var(--duration-fast) ease, background-color var(--duration-fast) ease,
    color var(--duration-fast) ease;
}

.course-filter__pill:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}

.course-filter__pill.is-active {
  border-color: var(--brand);
  background: var(--tint);
  color: var(--brand-dark);
  font-weight: 600;
  cursor: default;
}

.course-filter__pill--sort {
  font-variant-numeric: tabular-nums;
}

.course-filter__arrow {
  margin-left: 3px;
  font-size: 11px;
}

.course-panel__active {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 22px;
  margin-top: calc(var(--space-5) * -1 + 6px);
  font-size: 13px;
  color: var(--ink-2);
}

.course-panel__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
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

  .course-search .el-input {
    max-width: none;
  }

  .course-filter {
    padding: var(--space-3);
  }

  .course-filter__row {
    flex-direction: column;
    gap: 6px;
  }

  .course-filter__label {
    flex-basis: auto;
    padding-top: 0;
  }

  .course-panel__active {
    margin-top: 0;
  }

  .course-panel__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
