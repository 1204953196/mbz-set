<!--
  课程卡片（组长维护）：所有课程 / 我的课程 / 工作台推荐课程共用。
  卡片只做展示：不跳转、不播放、不获取视频列表。
  课程简介是对方富文本，这里只用纯文本展示（stripHtmlToText），不把 HTML 注入 DOM。
-->
<template>
  <article class="course-card">
    <div class="course-card__cover">
      <img
        v-if="showCover"
        :src="coverSrc"
        :alt="course.title"
        loading="lazy"
        @error="coverFailed = true"
      />
      <span v-else class="course-card__cover-fallback" aria-hidden="true">{{ fallbackChar }}</span>
    </div>

    <div class="course-card__body">
      <h3 class="course-card__title">{{ course.title }}</h3>

      <p class="course-card__summary">{{ summary }}</p>

      <dl class="course-card__meta">
        <div class="course-card__meta-item">
          <dt>课时</dt>
          <dd>{{ lessonText }}</dd>
        </div>
        <div class="course-card__meta-item">
          <dt>时长</dt>
          <dd>{{ durationText }}</dd>
        </div>
      </dl>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

import { resolveLocalCourseCover, stripHtmlToText, toDurationMinutes } from "@/api/mbzEdu";
import type { CourseCardProps } from "@/types";

/**
 * 课程卡片（组长维护）。
 *
 * 展示口径：
 * - 标题 / 简介 / 课时 / 时长来自对方课程列表接口的同名字段；
 * - 简介先经 stripHtmlToText 转纯文本，再用 CSS 两行截断；
 * - 时长按 duration / 60 换算成分钟展示，**秒数本身不取整**；
 * - 不展示价格（数据字段保留在接口契约中，仅卡片不渲染）；
 * - 封面加载失败时回退到标题首字占位，不留破图；
 * - 卡片**只做展示**：不含链接与按钮，不跳转播放器，也不涉及视频。
 */
const props = defineProps<CourseCardProps>();

/** 封面图加载失败标记（兜底：未命中本地主题的外部 OSS 图片可能失效） */
const coverFailed = ref<boolean>(false);

/**
 * 封面来源：优先按课程标题匹配本地化的百度封面（稳定、无防盗链），
 * 未命中任何主题时才沿用接口返回的原始 cover。
 */
const coverSrc = computed<string>(
  () => resolveLocalCourseCover(props.course.title) || props.course.cover
);

const showCover = computed<boolean>(() => coverSrc.value.length > 0 && !coverFailed.value);

const summary = computed<string>(() => stripHtmlToText(props.course.description));

const fallbackChar = computed<string>(() => props.course.title.slice(0, 1));

const lessonText = computed<string>(() =>
  props.course.lessonNum > 0 ? props.course.lessonNum + " 节" : "—"
);

const durationText = computed<string>(() => {
  const minutes = toDurationMinutes(props.course.duration);
  return minutes > 0 ? minutes.toFixed(1) + " 分钟" : "—";
});
</script>

<style scoped>
.course-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--surface);
}

.course-card__cover {
  display: block;
  aspect-ratio: 16 / 9;
  background: var(--cover-silver);
  overflow: hidden;
}

.course-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.course-card__cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--ink-3);
  font-size: 28px;
  font-weight: 600;
}

.course-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
}

.course-card__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ink);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.course-card__summary {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-2);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.course-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  margin: 0;
  font-size: 12px;
  color: var(--ink-3);
}

.course-card__meta-item {
  display: flex;
  gap: 4px;
}

.course-card__meta dt {
  margin: 0;
}

.course-card__meta dd {
  margin: 0;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}
</style>
