<!--
  门户官网首页（组长维护）：对外获客层。
  展示：品牌主张 → 平台能力 → 热门课程 → 名师团队。
  **不承载登录后的学习功能内容**（学习进度 / 练习 / 考试 / 学情一律在 /home 与应用壳里）。
-->
<template>
  <div class="portal-home">
    <!-- Hero：品牌主张 + 双行动点 -->
    <section class="portal-hero">
      <el-carousel
        v-model="bannerIndex"
        height="520px"
        :interval="6000"
        arrow="never"
        indicator-position="outside"
        class="portal-hero__carousel"
      >
        <el-carousel-item v-for="slide in banners" :key="slide.bannerId">
          <div
            class="portal-hero__slide"
            :class="['portal-hero__slide--' + slide.theme, { 'has-image': slide.image }]"
            :style="slide.image ? { backgroundImage: `url(${slide.image})` } : undefined"
          >
            <div class="portal-container portal-hero__inner">
              <h1 class="portal-hero__title">{{ slide.title }}</h1>
              <p class="portal-hero__subtitle">{{ slide.subtitle }}</p>
              <div class="portal-hero__actions">
                <button
                  v-if="slide.ctaAction === 'consult'"
                  class="portal-link portal-hero__link"
                  type="button"
                  aria-controls="service-panel"
                  @click="openConsult"
                >
                  {{ slide.ctaLabel }}
                </button>
                <router-link v-else class="portal-link portal-hero__link" :to="slide.ctaTarget">
                  {{ slide.ctaLabel }}
                </router-link>
                <router-link class="portal-link portal-hero__link" to="/#capabilities">
                  了解平台能力
                </router-link>
              </div>
            </div>
          </div>
        </el-carousel-item>
      </el-carousel>
    </section>

    <!-- 平台能力：官网只做介绍与入口，功能细节在对应功能页 -->
    <section id="capabilities" class="portal-section">
      <div class="portal-container">
        <div class="portal-section__head">
          <h2 class="portal-section__title">四大<em>智能体</em>能力</h2>
          <p class="portal-section__sub">售前咨询、课件答疑、出题判分、学情分析，一条闭环打通</p>
        </div>
        <div class="portal-grid portal-grid--4">
          <article
            v-for="capability in capabilities"
            :key="capability.capabilityId"
            class="portal-card capability-card"
          >
            <div class="capability-card__body">
              <h3 class="capability-card__title">{{ capability.title }}</h3>
              <p class="portal-text-sub capability-card__summary">{{ capability.summary }}</p>
              <ul class="capability-card__points">
                <li v-for="point in capability.points" :key="point" class="capability-card__point">
                  {{ point }}
                </li>
              </ul>
              <button
                v-if="capability.action === 'consult'"
                class="portal-link capability-card__link"
                type="button"
                aria-controls="service-panel"
                @click="openConsult"
              >
                了解该能力
              </button>
              <router-link
                v-else
                class="portal-link capability-card__link"
                :to="capability.route ?? '/'"
              >
                了解该能力
              </router-link>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 热门课程：与「所有课程」页共用接口与卡片，只取前 5 门 -->
    <section id="courses" class="portal-section portal-section--soft">
      <div class="portal-container portal-home__courses-container">
        <div class="portal-section__head">
          <h2 class="portal-section__title">热门<em>课程</em></h2>
          <p class="portal-section__sub">随到随学，配套练习与考试，判分即时反馈</p>
        </div>

        <div v-if="coursesLoading" class="portal-home__courses" aria-busy="true">
          <div v-for="n in COURSE_SKELETON" :key="n" class="portal-home__course-skeleton"></div>
        </div>
        <p v-else-if="coursesError.length > 0" class="portal-home__course-notice">
          {{ coursesError }}
        </p>
        <p v-else-if="courses.length === 0" class="portal-home__course-notice">暂无课程</p>
        <div v-else class="portal-home__courses">
          <CourseCard v-for="course in courses" :key="course.id" :course="course" />
        </div>

        <div class="portal-home__course-actions">
          <router-link class="portal-link" to="/courses">查看全部课程 →</router-link>
          <button
            class="portal-link portal-courses__consult"
            type="button"
            aria-controls="service-panel"
            @click="openConsult"
          >
            立即咨询
          </button>
        </div>
      </div>
    </section>

    <!-- 名师团队 -->
    <section id="teachers" class="portal-section">
      <div class="portal-container">
        <div class="portal-section__head">
          <h2 class="portal-section__title"><em>名师</em>团队</h2>
          <p class="portal-section__sub">多年一线项目经验，带你少走弯路</p>
        </div>
        <div class="portal-grid portal-grid--4">
          <article v-for="teacher in teachers" :key="teacher.teacherId" class="teacher-card">
            <span class="teacher-card__avatar">
              <img
                v-if="teacher.image"
                class="teacher-card__photo"
                :src="teacher.image"
                :alt="teacher.name"
              />
              <template v-else>{{ teacher.initials }}</template>
            </span>
            <h3 class="teacher-card__name">{{ teacher.name }}</h3>
            <p class="portal-text-sub teacher-card__title">{{ teacher.title }}</p>
            <p class="portal-text-weak teacher-card__meta">
              {{ teacher.studentCount }} 名学员 · {{ teacher.courseCount }} 门课程
            </p>
          </article>
        </div>
      </div>
    </section>

    <!-- 行动召唤：把访客送到访客客服或登录后工作台 -->
    <section class="portal-section portal-section--dark portal-cta">
      <div class="portal-container portal-cta__inner">
        <h2 class="portal-cta__title">现在就开始</h2>
        <p class="portal-cta__sub">先咨询课程，或登录进入工作台使用全部功能</p>
        <div class="portal-cta__actions">
          <button
            class="portal-link portal-cta__link"
            type="button"
            aria-controls="service-panel"
            @click="openConsult"
          >
            访客咨询
          </button>
          <router-link class="portal-link portal-cta__link" to="/login">登录</router-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";

import { MbzEduApiError, fetchFrontCourseList, type MbzEduCourseItem } from "@/api/mbzEdu";
import CourseCard from "@/components/courses/CourseCard.vue";
import { openConsultPanel } from "@/components/portal/consultPanel";
import { portalBanners, portalCapabilities, portalTeachers } from "@/views/portal/data";

/**
 * 门户官网首页（组长维护）。
 *
 * 页面结构口径：
 * - 定位 = 对外获客层，只回答「平台是什么、能做什么、怎么开始」；
 * - 展示顺序：Hero → 平台能力 → 热门课程 → 名师团队 → 行动召唤；
 * - 登录后的功能内容一律不在这里出现，避免首页与功能页内容重合：
 *   学习进度归 /home 与 /analytics，练习与考试归 /practice、/exam，
 *   营销对话只实现一处：首页上的「咨询」入口（Hero、能力卡、课程区、行动召唤）
 *   全部**原地打开右下角咨询助手**，不跳到登录后的应用壳
 *   （登录后工作台不保留营销客服）。
 * - 热门课程与「所有课程」页共用 api/mbzEdu.ts -> fetchFrontCourseList，
 *   只取第一页前 5 门；字段与卡片渲染统一走 CourseCard，保证两处内容一致。
 * - 视觉对齐 https://www.apple.com.cn/ ：大标题 Hero、深浅分区交替、
 *   蓝色链接式行动点、发丝线描边卡片；Banner / 能力 / 师资为静态介绍数据。
 */
const bannerIndex = ref<number>(0);

/** 原地打开右下角咨询助手（与顶栏、页脚共用同一个窗口） */
function openConsult(): void {
  openConsultPanel();
}

/** 首页热门课程展示上限：与「所有课程」页同源，只取第一页前 5 门 */
const HOME_COURSE_LIMIT = 5;

/** 课程加载中的骨架卡片数量 */
const COURSE_SKELETON = 3;

const banners = portalBanners;
const capabilities = portalCapabilities;
const teachers = portalTeachers;

const courses = ref<MbzEduCourseItem[]>([]);
const coursesLoading = ref<boolean>(true);
const coursesError = ref<string>("");

/**
 * 拉取热门课程：与「所有课程」页调用同一公开接口 fetchFrontCourseList。
 * 接口返回超过 5 门时前端再截一次，只展示前 5 门；不足 5 门按实际数量展示；
 * 加载失败只在本区块给一行提示，不影响首页其它内容（门户是获客页，不阻断访客）。
 */
async function loadCourses(): Promise<void> {
  coursesLoading.value = true;
  coursesError.value = "";
  try {
    const result = await fetchFrontCourseList(1, HOME_COURSE_LIMIT);
    courses.value = result.items.slice(0, HOME_COURSE_LIMIT);
  } catch (error) {
    courses.value = [];
    coursesError.value =
      error instanceof MbzEduApiError ? error.message : "课程加载失败，请稍后重试";
  } finally {
    coursesLoading.value = false;
  }
}

onMounted(() => {
  void loadCourses();
});
</script>

<style scoped>
/* ---------- Hero ---------- */
.portal-hero {
  background: var(--surface);
}

.portal-hero__carousel :deep(.el-carousel__indicator) {
  background-color: transparent;
}

.portal-hero__carousel :deep(.el-carousel__button) {
  background-color: var(--border);
}

.portal-hero__carousel :deep(.el-carousel__indicator.is-active .el-carousel__button) {
  background-color: var(--ink);
}

.portal-hero__slide {
  display: flex;
  align-items: center;
  height: 100%;
}

.portal-hero__slide--light {
  background: var(--surface-2);
}

.portal-hero__slide--dark {
  background: var(--dark);
  color: var(--ink-invert);
}

.portal-hero__slide--accent {
  background: var(--surface);
}

/* ---------- Hero 配图（可选）：图上叠一层遮罩保证标题可读 ---------- */
.portal-hero__slide.has-image {
  position: relative;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.portal-hero__slide.has-image::before {
  content: "";
  position: absolute;
  inset: 0;
}

.portal-hero__slide--dark.has-image::before {
  background: var(--scrim-dark);
}

.portal-hero__slide--light.has-image::before {
  background: var(--scrim-light);
}

.portal-hero__slide--accent.has-image {
  color: var(--ink-invert);
}

.portal-hero__slide--accent.has-image::before {
  background: var(--scrim-accent);
}

/* 蓝色配图上：副标题与链接统一用近白（蓝底白字 5.6:1），不再用浅底链接蓝 */
.portal-hero__slide--accent.has-image .portal-hero__subtitle,
.portal-hero__slide--accent.has-image .portal-hero__link,
.portal-hero__slide--accent.has-image .portal-hero__link:hover {
  color: var(--ink-invert);
}

.portal-hero__slide--accent.has-image .portal-hero__link:hover {
  opacity: 0.86;
}

.portal-hero__slide.has-image .portal-hero__inner {
  position: relative;
  z-index: 1;
}

.portal-hero__inner {
  text-align: center;
}

.portal-hero__title {
  margin: 0 0 14px;
  font-size: clamp(40px, 5.4vw, 68px);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.05;
  text-wrap: balance;
}

.portal-hero__subtitle {
  margin: 0 auto 22px;
  max-width: 680px;
  font-size: 21px;
  font-weight: 400;
  line-height: 1.45;
  color: var(--ink-2);
  text-wrap: pretty;
}

.portal-hero__slide--dark .portal-hero__subtitle {
  color: var(--ink-invert-2);
}

.portal-hero__actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
}

.portal-hero__link {
  font-size: 19px;
}

.portal-hero__slide--dark .portal-hero__link {
  color: var(--link-dark);
}

.portal-hero__slide--dark .portal-hero__link:hover {
  color: var(--link-dark-hover);
}

/* ---------- 能力卡 ---------- */
.capability-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: var(--space-6) var(--space-5) var(--space-5);
}

.capability-card__title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.capability-card__summary {
  margin: 0 0 14px;
  min-height: 44px;
}

.capability-card__points {
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
}

.capability-card__point {
  position: relative;
  padding-left: 16px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--ink-2);
  line-height: 1.6;
}

.capability-card__point::before {
  content: "";
  position: absolute;
  left: 0;
  top: 8px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--blue);
}

.capability-card__link {
  margin-top: auto;
  align-self: flex-start;
  font-size: 15px;
}

/* ---------- 热门课程：卡片复用 CourseCard，这里只管布局与三态 ---------- */
/* 整组课程占页面宽约 80%（超宽屏封顶 1600px），标题、卡片与入口共用同一容器对齐 */
.portal-home__courses-container {
  width: 80%;
  max-width: 1600px;
}

.portal-home__courses {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-6);
}

.portal-home__course-skeleton {
  height: 280px;
  border-radius: var(--radius-card);
  background: var(--surface-3);
  animation: portal-home-pulse 1.4s ease-in-out infinite;
}

@keyframes portal-home-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.55;
  }
}

.portal-home__course-notice {
  margin: 0;
  padding: var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink-2);
}

.portal-home__course-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-5);
  margin-top: var(--space-4);
}

.portal-courses__consult {
  font-size: 15px;
}

/* ---------- 名师卡片 ---------- */
.teacher-card {
  padding: 28px 12px;
  text-align: center;
}

.teacher-card__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  margin-bottom: 14px;
  border-radius: 50%;
  background: var(--surface-3);
  box-shadow: 0 0 0 1px var(--border-soft);
  color: var(--ink);
  font-size: 26px;
  font-weight: 500;
  overflow: hidden;
}

/* 头像配图（可选）：裁成圆形，缺省时回退到 initials 文字头像 */
.teacher-card__photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.teacher-card__name {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.teacher-card__title {
  margin: 0 0 8px;
}

.teacher-card__meta {
  margin: 0;
}

/* ---------- 行动召唤 ---------- */
.portal-cta__inner {
  text-align: center;
}

.portal-cta__title {
  margin: 0 0 12px;
  font-size: clamp(28px, 3.4vw, 40px);
  font-weight: 600;
  letter-spacing: -0.015em;
}

.portal-cta__sub {
  margin: 0 auto 24px;
  max-width: 620px;
  font-size: 18px;
  color: var(--ink-invert-2);
}

.portal-cta__actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
}

.portal-cta__link {
  font-size: 19px;
  color: var(--link-dark);
}

.portal-cta__link:hover {
  color: var(--link-dark-hover);
}

@media (max-width: 1280px) {
  .portal-hero__title {
    font-size: 44px;
  }

  .portal-home__courses {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* 平板：课程区恢复满宽两列，避免 80% 版心下三列过窄 */
@media (max-width: 1024px) {
  .portal-home__courses-container {
    width: 100%;
    max-width: 100%;
  }

  .portal-home__courses {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 小屏下压缩 Hero 高度（el-carousel 高度是行内样式，需 !important 覆盖） */
@media (max-width: 900px) {
  .portal-hero__carousel :deep(.el-carousel__container) {
    height: 360px !important;
  }
}

@media (max-width: 640px) {
  .portal-hero__carousel :deep(.el-carousel__container) {
    height: 300px !important;
  }

  .portal-hero__title {
    font-size: 32px;
  }

  .portal-hero__subtitle {
    font-size: 17px;
  }

  .portal-hero__actions {
    flex-wrap: wrap;
    gap: 14px 24px;
  }

  .portal-hero__link {
    font-size: 16px;
  }

  /* 单列布局下不再需要为卡片等高预留的最小高度 */
  .capability-card__summary {
    min-height: 0;
  }

  .portal-home__courses {
    grid-template-columns: minmax(0, 1fr);
  }

  .portal-home__course-actions {
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 14px 24px;
  }

  .teacher-card {
    padding: var(--space-5) var(--space-3);
  }

  .portal-cta__actions {
    flex-wrap: wrap;
    gap: 14px 24px;
  }

  .portal-cta__link {
    font-size: 17px;
  }
}
</style>
