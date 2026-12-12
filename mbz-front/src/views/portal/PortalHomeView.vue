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

    <!-- 热门课程：对外课程展示，不含学习进度 -->
    <section id="courses" class="portal-section portal-section--soft">
      <div class="portal-container">
        <div class="portal-section__head">
          <h2 class="portal-section__title">热门<em>课程</em></h2>
          <p class="portal-section__sub">随到随学，配套练习与考试，判分即时反馈</p>
        </div>
        <div class="portal-grid portal-grid--4">
          <article v-for="course in courses" :key="course.courseId" class="portal-card course-card">
            <div
              class="course-card__cover"
              :class="['course-card__cover--' + course.theme, { 'has-image': course.image }]"
              :style="course.image ? { backgroundImage: `url(${course.image})` } : undefined"
            >
              <span class="course-card__cover-text">{{ course.title }}</span>
            </div>
            <div class="course-card__body">
              <h3 class="course-card__title">{{ course.title }}</h3>
              <p class="portal-text-sub course-card__summary">{{ course.summary }}</p>
              <p class="portal-text-weak course-card__meta">
                {{ course.teacher }} · {{ course.lessonCount }} 课时
              </p>
              <div class="course-card__tags">
                <span v-for="tag in course.tags" :key="tag" class="course-card__tag">{{ tag }}</span>
              </div>
              <div class="course-card__foot">
                <span class="course-card__price">￥{{ course.price }}</span>
                <button
                  class="portal-link course-card__btn"
                  type="button"
                  aria-controls="service-panel"
                  @click="openConsult"
                >
                  立即咨询
                </button>
              </div>
            </div>
          </article>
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
import { ref } from "vue";

import { openConsultPanel } from "@/components/portal/consultPanel";
import {
  portalBanners,
  portalCapabilities,
  portalCourses,
  portalTeachers
} from "@/views/portal/data";

/**
 * 门户官网首页（组长维护）。
 *
 * 页面结构口径：
 * - 定位 = 对外获客层，只回答「平台是什么、能做什么、怎么开始」；
 * - 展示顺序：Hero → 平台能力 → 热门课程 → 名师团队 → 行动召唤；
 * - 登录后的功能内容一律不在这里出现，避免首页与功能页内容重合：
 *   学习进度归 /home 与 /analytics，练习与考试归 /practice、/exam，
 *   营销对话只实现一处：首页上的「咨询」入口（Hero、能力卡、课程卡、行动召唤）
 *   全部**原地打开右下角咨询助手**，不跳到登录后的应用壳
 *   （登录后工作台不保留营销客服）。
 * - 视觉对齐 https://www.apple.com.cn/ ：大标题 Hero、深浅分区交替、
 *   蓝色链接式行动点、发丝线描边卡片。数据为静态占位，接入后端后由各 owner 替换。
 */
const bannerIndex = ref<number>(0);

/** 原地打开右下角咨询助手（与顶栏、页脚共用同一个窗口） */
function openConsult(): void {
  openConsultPanel();
}

const banners = portalBanners;
const capabilities = portalCapabilities;
const courses = portalCourses;
const teachers = portalTeachers;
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

/* ---------- 课程卡片 ---------- */
.course-card__cover {
  display: flex;
  align-items: flex-end;
  height: 168px;
  padding: var(--space-4);
  color: var(--on-accent);
}

.course-card__cover--silver {
  background: var(--cover-silver);
  color: var(--ink);
}

.course-card__cover--graphite {
  background: var(--cover-graphite);
}

.course-card__cover--accent {
  background: var(--cover-accent);
}

.course-card__cover--sand {
  background: var(--cover-sand);
  color: var(--ink);
}

.course-card__cover-text {
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

/* ---------- 课程封面配图（可选）：底部压暗保证标题可读 ---------- */
.course-card__cover.has-image {
  position: relative;
  color: var(--on-accent);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.course-card__cover.has-image::before {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--scrim-cover);
}

.course-card__cover.has-image .course-card__cover-text {
  position: relative;
  z-index: 1;
}

.course-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 18px var(--space-4) var(--space-4);
}

.course-card__title {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.course-card__summary {
  margin: 0 0 8px;
  min-height: 42px;
}

.course-card__meta {
  margin: 0 0 12px;
}

.course-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.course-card__tag {
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  background: var(--surface-2);
  color: var(--ink-2);
  font-size: 12px;
}

.course-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
}

.course-card__price {
  color: var(--ink);
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.course-card__btn {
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
  .capability-card__summary,
  .course-card__summary {
    min-height: 0;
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
