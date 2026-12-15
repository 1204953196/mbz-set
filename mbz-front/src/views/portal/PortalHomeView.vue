<template>
  <div class="portal-container landing">
    <section class="portal-hero">
      <img class="hero-scene" src="/images/study/hero.webp" width="2172" height="724" alt="" fetchpriority="high" />
      <div class="hero-copy">
        <h1>学编程，<br>有 <em>AI 陪你练<svg viewBox="0 0 244 18" aria-hidden="true" preserveAspectRatio="none">
          <path d="M3 14 Q84 -4 237 5 Q249 7 237 10 Q128 7 7 17Z" fill="#ffbd2b" />
        </svg></em></h1>
        <p>从第一行代码到项目实战，随时提问，边学边练。</p>
        <div class="portal-hero__actions">
          <router-link class="action" :to="portal.isLoggedIn ? '/home' : '/#courses'">
            {{ portal.isLoggedIn ? '继续学习' : '探索课程' }}<Right />
          </router-link>
          <button class="action action--light" type="button" aria-controls="service-panel" @click="openConsultPanel()">
            <ChatDotRound /> 选课咨询
          </button>
        </div>
      </div>
    </section>

    <section id="courses" class="block">
      <header class="section-heading course-heading">
        <h2>{{ keyword ? '搜索结果' : expanded ? '全部课程' : '精选课程' }}</h2>
        <div v-if="!keyword" class="categories" role="group" aria-label="课程方向">
          <button v-for="category in ['', ...categories]" :key="category" type="button"
            :aria-label="category || (expanded ? '全部' : '推荐')" :aria-pressed="filter === category" @click="changeFilter(category)">
            <span class="full-label">{{ category || (expanded ? '全部' : '推荐') }}</span>
            <span class="short-label">{{ category ? category.replace(/开发$/, '').replace('编程基础', '基础') : expanded ? '全部' : '推荐' }}</span>
          </button>
        </div>
        <button type="button" class="text-link more-courses" @click="toggleAll">
          {{ keyword ? '清除搜索' : expanded ? '返回精选' : '查看全部' }}<ArrowRight />
        </button>
      </header>
      <p v-if="keyword && !loading" class="query" role="status">“{{ keyword }}” 相关课程共 {{ filtered.length }} 门</p>
      <div v-if="loadError" class="course-notice" role="status">
        <span>{{ loadError }}，以下为本地课程目录。</span>
        <button type="button" class="text-link" @click="loadCourses">重新加载</button>
      </div>
      <div v-if="loading" class="course-grid" aria-label="正在加载课程" aria-busy="true">
        <el-skeleton v-for="n in 4" :key="n" animated :rows="3" />
      </div>
      <div v-else-if="visible.length" class="course-grid" :class="{ featured: featured && visible.length === 5 }">
        <article v-for="item in visible" :key="item.id" class="course-card">
          <CourseArt :title="item.title" />
          <div class="course-info">
            <h3 class="course-card__title"><button type="button" @click="selected = item">{{ item.title }}</button></h3>
            <div class="meta-line">
              <span>{{ item.category }}</span><i></i><span>{{ item.level }}</span>
              <span v-if="item.minutes" class="time"><Clock />{{ durationText(item.minutes) }}</span>
            </div>
            <button class="course-card__btn" type="button" :aria-label="'咨询' + item.title" @click="consult(item)">
              <ChatLineRound /> 咨询
            </button>
          </div>
        </article>
      </div>
      <div v-else class="empty-results sheet">
        <p>{{ keyword || filter ? "没找到这门课，试试其他关键词，或让课程顾问帮你选。" : "暂无课程" }}</p>
        <button class="action action--small" @click="openConsultPanel('我想了解' + keyword + '方向的课程，有什么推荐？')">咨询课程顾问</button>
      </div>
      <el-pagination v-if="!loading && expanded && filtered.length > pageSize" class="pager" v-model:current-page="page"
        :total="filtered.length" :page-size="pageSize" :pager-count="5" layout="prev,pager,next" @current-change="toCourses"/>
    </section>

    <section id="capabilities" class="block">
      <header class="section-heading"><h2>学习路线</h2></header>
      <div class="routes">
        <div class="route-list" role="group" aria-label="选择学习路线">
          <button v-for="path in paths" :key="path.label" :aria-pressed="chosen.label === path.label" @click="chosen = path">
            {{ path.label }}<ArrowRight />
          </button>
        </div>
        <div class="route-content">
          <h3>{{ chosen.aim }}</h3>
          <ol>
            <li v-for="(course, index) in chosen.courses" :key="course.id">
              <button @click="selected = course"><span>0{{ index + 1 }}</span>{{ course.title }}</button>
            </li>
          </ol>
          <button class="text-link" @click="openConsultPanel('我想学' + chosen.label + '，应该从哪门课开始？')">请顾问帮我规划 <Right /></button>
        </div>
      </div>
    </section>

    <section id="faq" class="block help">
      <div class="help-intro">
        <h2>常见问题</h2>
        <p>选课和学习中，你可能想了解这些。</p>
      </div>
      <div class="faq-list">
        <details v-for="item in faq" :key="item.question" name="learning-help">
          <summary>{{ item.question }}<ArrowDown /></summary>
          <p>{{ item.answer }}</p>
        </details>
      </div>
    </section>
    <section class="portal-cta__actions">
      <div><h2>还没想好从哪门课开始？</h2><p>告诉课程顾问你的基础和目标，一起挑选合适的课程。</p></div>
      <button class="action" type="button" aria-controls="service-panel" @click="openConsultPanel()">咨询课程顾问 <Right /></button>
    </section>

    <el-dialog :model-value="!!selected" :title="selected?.title" class="catalog-dialog" width="min(92vw, 480px)"
      align-center destroy-on-close @close="selected = null">
      <template v-if="selected">
        <CourseArt :title="selected.title" />
        <p class="meta-line">{{ selected.category }} · {{ selected.level }} · {{ durationText(selected.minutes) }}</p>
        <p class="summary">{{ selected.summary }}</p>
        <div class="dialog-actions">
          <router-link to="/my-courses" class="action action--light">我的课程</router-link>
          <button class="action" @click="consult(selected)"><ChatDotRound /> 咨询这门课</button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowDown, ArrowRight, ChatDotRound, ChatLineRound, Clock, Right } from "@element-plus/icons-vue";
import { openConsultPanel } from "@/components/portal/consultPanel";
import CourseArt from "@/components/courses/CourseArt.vue";
import { usePortalStore } from "@/stores/portal";
import { courses, durationText, paths, publicCourse, searchCourses, faq, type PublicCourse } from "./data";
import { fetchFrontCourseList, MbzEduApiError } from "@/api/mbzEdu";

const route = useRoute();
const router = useRouter();
const portal = usePortalStore();
const selected = ref<PublicCourse | null>(null);
const chosen = ref(paths[0]);
const filter = ref("");
const page = ref(1);
const pageSize = 12;
const keyword = computed(() => typeof route.query.q === "string" ? route.query.q.slice(0, 60).trim() : "");
const expanded = computed(() => !!keyword.value || route.query.all === "1");
const featured = computed(() => !expanded.value && !filter.value);
const catalog = ref<PublicCourse[]>(courses);
const recommended = ref<PublicCourse[]>([]);
const loading = ref(false);
const loadError = ref("");
const categories = computed(() => [...new Set(catalog.value.map(item => item.category))]);
const filtered = computed(() => featured.value
  ? recommended.value
  : searchCourses(keyword.value, keyword.value ? "" : filter.value, catalog.value));
const visible = computed(() => expanded.value
  ? filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize)
  : filtered.value.slice(0, featured.value ? 5 : 4));

let version = 0;
let hasCatalog = false;
let hasFeatured = false;
async function loadCourses() {
  const request = ++version;
  const isFeatured = featured.value;
  loading.value = false;
  loadError.value = "";
  if (isFeatured ? hasFeatured : hasCatalog) return;
  loading.value = true;
  try {
    const size = isFeatured ? 5 : 100;
    const first = await fetchFrontCourseList(1, size);
    if (request !== version) return;
    if (isFeatured) {
      recommended.value = first.items.slice(0, 5).map(publicCourse);
      hasFeatured = true;
    } else {
      const items = [...first.items];
      for (let index = 2; index <= first.pages && items.length < first.total; index++) {
        const next = await fetchFrontCourseList(index, size);
        if (request !== version) return;
        if (!next.items.length) break;
        items.push(...next.items);
      }
      catalog.value = items.map(publicCourse);
      hasCatalog = true;
    }
  } catch (error) {
    if (request !== version) return;
    loadError.value = error instanceof MbzEduApiError ? error.message : "暂时无法刷新课程";
    if (isFeatured) recommended.value = courses.slice(0, 5);
  } finally {
    if (request === version) loading.value = false;
  }
}
watch(featured, loadCourses, { immediate: true });

watch(() => route.fullPath, () => {
  page.value = 1;
  if (keyword.value || !expanded.value) filter.value = "";
});
function changeFilter(value: string) {
  filter.value = value;
  page.value = 1;
}
function toCourses() {
  document.getElementById("courses")?.scrollIntoView?.({ block: "start" });
}
function toggleAll() {
  void router.push({ path: "/", hash: "#courses", query: expanded.value ? {} : { all: "1" } });
}
function consult(course: PublicCourse) {
  selected.value = null;
  openConsultPanel("我想了解《" + course.name + "》，这门课适合什么基础的学员？");
}
</script>

<style scoped>
.landing { padding: 25px 0 64px; }
.portal-hero { background: #daf6ef; position: relative; overflow: hidden; isolation: isolate; border-radius: 24px; display: flex; align-items: center; min-height: clamp(340px, 27.5vw, 386px); }
.hero-scene { position: absolute; z-index: -1; right: 0; bottom: 0; width: auto; height: 100%; max-width: 95%; mask-image: linear-gradient(to right, transparent, black 16%); }
.hero-copy { padding: 32px 5.3%; }
.hero-copy h1 { font-size: clamp(42px, 4.15vw, 58px); font-weight: 800; line-height: 1.24; letter-spacing: -.035em; color: #132b39; }
.hero-copy em { font-style: normal; color: var(--brand); position: relative; white-space: nowrap; }
.hero-copy em svg { position: absolute; width: 100%; height: .28em; bottom: -.16em; left: 0; }
.hero-copy p { color: #3f5a5e; font-weight: 450; font-size: clamp(14px, 1.15vw, 17px); margin: 24px 0 28px; }
.portal-hero__actions { display: flex; gap: 14px; }
.portal-hero__actions .action { min-height: 48px; font-size: 16px; gap: 10px; padding-inline: 24px; }
.portal-hero__actions .action--light { border-color: #9acec2; background: #ffffffd4; color: var(--brand-dark); }
.portal-hero__actions .action--light:hover { border-color: var(--brand); background: white; }
.block { margin-top: 48px; }
#courses { margin-top: 38px; }
.section-heading { margin-bottom: 22px; }
.course-heading { justify-content: flex-start; gap: clamp(22px, 3.2vw, 50px); }
.categories { display: flex; gap: 6px; }
.short-label { display: none; }
.categories button { font-size: 14px; color: var(--ink-2); padding: 7px 16px; border-radius: 20px; white-space: nowrap; }
.categories button:hover { color: var(--brand); background: var(--surface-2); }
.categories [aria-pressed="true"] { color: var(--brand-dark); font-weight: 650; background: var(--tint); }
.more-courses { margin-left: auto; color: var(--ink-2); font-weight: 500; }
.more-courses svg { width: 14px; }
.query { color: var(--ink-2); margin: -6px 0 18px; overflow-wrap: anywhere; }
.empty-results { padding: 36px; color: var(--ink-2); text-align: center; }
.empty-results button { margin-top: 18px; }
.pager { justify-content: center; margin-top: 24px; }
.course-notice { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; color: var(--ink-2); font-size: 14px; }
@media (min-width: 1120px) {
  .course-grid.featured { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; }
  .featured .course-info { padding: 14px 12px; }
  .featured .course-info h3 { font-size: clamp(15px, 1.25vw, 16px); }
  .featured .meta-line { font-size: 12px; gap: 5px; }
}
@media (max-width: 1119px) {
  .course-grid.featured { display: flex; overflow-x: auto; scroll-snap-type: x proximity; padding: 6px 3px 14px; margin: -6px -3px 0; }
  .featured .course-card { flex: 0 0 clamp(205px, 27%, 264px); scroll-snap-align: start; }
}
.course-card { border-radius: 16px; position: relative; background: white; box-shadow: 0 3px 14px #1d415409, 0 0 0 1px #16283912; transition: box-shadow .2s,transform .2s; }
.course-card:hover, .course-card:focus-within { box-shadow: 0 9px 24px #19394417, 0 0 0 1px #167a6520; transform: translateY(-3px); }
.course-card .course-art { border-radius: 16px 16px 0 0; }
.course-info { padding: 16px 17px 17px; }
.course-info h3 { font-size: clamp(16px, 1.25vw, 18px); letter-spacing: -.015em; margin-bottom: 10px; }
.course-info h3 button { text-align: left; overflow-wrap: anywhere; text-wrap: balance; }
.course-info h3 button:hover { color: var(--brand); }
.course-info h3 button::after { content: ""; position: absolute; inset: 0; border-radius: 16px; }
.meta-line i { width: 3px; height: 3px; background: #a5b0b7; border-radius: 50%; }
.time { display: flex; gap: 4px; align-items: center; margin-left: auto; }
.course-card__btn { pointer-events: none; display: inline-flex; align-items: center; gap: 5px; color: var(--brand-dark); background: #fffffff2; border-radius: 18px; font-size: 13px; padding: 6px 12px; position: absolute; right: 10px; top: 10px; opacity: 0; }
.course-card__btn svg { width: 16px; }
.course-card:hover .course-card__btn, .course-card:focus-within .course-card__btn { opacity: 1; pointer-events: auto; }
.course-card__btn:hover { background: var(--brand); color: white; }
.routes { display: grid; grid-template-columns: 220px 1fr; gap: 34px; background: #f2f9f8; padding: 30px 36px; border-radius: 18px; }
.route-list { display: grid; gap: 6px; align-content: center; }
.route-list button { display: flex; align-items: center; justify-content: space-between; border-radius: 12px; padding: 11px 18px; color: var(--ink-2); font-weight: 600; }
.route-list svg { width: 16px; }
.route-list [aria-pressed=true] { color: white; background: var(--brand); }
.route-content { align-self: center; }
.route-content h3 { font-size: 18px; }
.route-content ol { list-style: none; display: flex; flex-wrap: wrap; padding: 0; margin: 22px 0; gap: 10px; }
.route-content li button { font-size: 14px; padding: 10px 14px; border-radius: 9px; background: white; border: 1px solid var(--border-soft); }
.route-content li button:hover { border-color: var(--brand); }
.route-content li span { font-weight: 700; color: var(--brand); padding-right: 8px; }
.help { display: grid; grid-template-columns: minmax(255px, 1fr) 2.2fr; gap: 30px; }
.help-intro h2 { font-size: clamp(21px, 2.1vw, 27px); }
.help-intro p { margin-top: 10px; font-size: 14px; color: var(--ink-2); }
.faq-list { border-top: 1px solid var(--border-soft); }
.faq-list details { border-bottom: 1px solid var(--border-soft); }
.faq-list summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; font-weight: 600; padding: 17px 0; }
.faq-list summary::-webkit-details-marker { display: none; }
.faq-list summary svg { width: 17px; flex-shrink: 0; color: var(--ink-3); }
.faq-list details[open] svg { transform: rotate(180deg); }
.faq-list details[open] summary, .faq-list summary:hover { color: var(--brand); }
.faq-list p { max-width: 48em; color: var(--ink-2); font-size: 15px; line-height: 1.9; padding-bottom: 22px; }
.portal-cta__actions p { font-size: 14px; margin-top: 6px; color: var(--ink-2); }
.portal-cta__actions { margin-top: 52px; display: flex; align-items: center; justify-content: space-between; padding: 34px 44px; background: #fff5d9; border-radius: 18px; }
.portal-cta__actions h2 { font-size: 22px; }
.catalog-dialog .summary { line-height: 1.9; font-size: 15px; }
.catalog-dialog .course-art { border-radius: 12px; }
.catalog-dialog .meta-line { margin: 20px 0 6px; }
.dialog-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: flex-end; margin-top: 22px; }
@media (min-width: 831px) and (max-width: 1060px) {
  .course-grid { grid-template-columns: repeat(4,minmax(0,1fr)); }
  .course-info { padding: 13px; }
  .meta-line { font-size: 12px; }
  .time { flex-basis: 100%; }
}
@media (max-width: 1060px) {
  .portal-hero { min-height: 310px; }
  .hero-scene { height: auto; width: 90%; mask-image: linear-gradient(to bottom, transparent, black 8%); }
  .hero-copy { padding: 28px 4%; }
  .hero-copy p { max-width: 21em; margin: 18px 0 22px; }
  .portal-hero__actions .action { min-height: 43px; padding-inline: 17px; font-size: 14px; }
  .categories { gap: 2px; }
  .categories button { padding-inline: 11px; }
}
@media (max-width: 900px) {
  .course-heading { flex-wrap: wrap; gap: 14px; }
  .categories { order: 3; width: 100%; flex-wrap: wrap; }
  .routes { grid-template-columns: 160px 1fr; padding: 22px; gap: 20px; }
  .help { grid-template-columns: minmax(0,1fr); gap: 16px; }
}
@media (max-width: 760px) {
  .landing { padding: 16px 0 36px; }
  .portal-hero { align-items: flex-start; border-radius: 18px; }
  .hero-copy { width: 100%; padding: 26px 5% 23%; }
  .hero-copy h1 { font-size: 37px; }
  .hero-copy p { max-width: 16em; margin: 16px 0; text-wrap: balance; }
  .hero-scene { width: 102%; max-width: none; mask-image: linear-gradient(to right, transparent 32%, black 53%), linear-gradient(to bottom, transparent, black 16%); mask-composite: intersect; }
  .block, #courses { margin-top: 30px; }
  .section-heading { margin-bottom: 16px; }
  .portal-cta__actions { flex-direction: column; align-items: flex-start; gap: 18px; padding: 26px; }
  .routes { display: block; padding: 18px; }
  .route-list { display: flex; margin-bottom: 22px; gap: 5px; }
  .route-list button { justify-content: center; flex: 1; white-space: nowrap; font-size: 14px; padding: 8px 0; }
  .route-list svg { display: none; }
  .route-content h3 { font-size: 16px; }
  .route-content ol { flex-direction: column; gap: 8px; margin: 14px 0; }
  .route-content li button { text-align: left; width: 100%; }
}
@media (min-width: 571px) and (max-width: 650px) {
  .categories button { padding-inline: 8px; }
}
@media (max-width: 570px) {
  .hero-copy { width: 100%; padding: 26px 12px 54%; text-align: center; }
  .hero-copy h1 { font-size: clamp(24px,7.4vw,36px); line-height: 1.4; }
  .hero-copy h1 br { display: none; }
  .hero-scene { width: 158%; mask-image: linear-gradient(to bottom, transparent, black 8%); }
  .hero-copy p { max-width: none; font-size: 13px; margin: 15px 0; }
  .portal-hero__actions { justify-content: center; gap: 10px; }
  .portal-hero__actions .action { font-size: 14px; padding-inline: 14px; gap: 5px; min-height: 40px; }
  .categories { justify-content: space-between; }
  .categories button { font-size: clamp(13px, 3.5vw, 14px); padding-inline: clamp(6px, 2vw, 11px); }
  .categories .full-label { display: none; }
  .categories .short-label { display: inline; }
  .course-info { padding: 12px; }
  .course-info h3 { font-size: 15px; margin-bottom: 8px; }
  .meta-line { font-size: 12px; gap: 4px; }
  .time { flex-basis: 100%; }
  .course-card__btn { display: none; }
  .faq-list summary { font-size: 15px; }
  .faq-list p { font-size: 14px; }
}
@media (max-width: 380px) {
  .course-info { padding: 11px 9px; }
  .course-info h3 { font-size: 14px; }
  .categories button { padding-inline: 5px; }
}
</style>
