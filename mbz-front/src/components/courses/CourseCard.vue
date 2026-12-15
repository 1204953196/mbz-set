<template>
  <article class="course-card sheet">
    <div class="course-card__media">
      <CourseArt v-if="scope && (hasIllustration || !coverSrc || coverFailed)" :title="displayTitle" />
      <div v-else class="course-card__cover">
        <img v-if="coverSrc && !coverFailed" :src="coverSrc" :alt="course.title"
          loading="lazy" @error="coverFailed = true" />
        <span v-else class="course-card__cover-fallback">{{ course.title.slice(0,1) }}</span>
      </div>
      <span v-if="scope && category" class="course-card__badge">{{ category }}</span>
    </div>
    <div class="body">
      <h3 class="course-card__title">{{ displayTitle }}</h3>
      <div class="meta-line">
        <span v-if="course.lessonNum > 0" class="course-card__meta-item">
          <el-icon aria-hidden="true"><Tickets /></el-icon>{{ course.lessonNum }} 节
        </span>
        <span v-if="minutes > 0" class="course-card__meta-item">
          <el-icon aria-hidden="true"><Timer /></el-icon>{{ minutes < 1 ? '不到 1 分钟' : durationText(Math.round(minutes)) }}
        </span>
      </div>
      <p v-if="summary" class="course-card__summary">{{ summary }}</p>
      <div v-if="scope" class="actions">
        <template v-if="scope === 'mine'">
          <router-link :to="{path:'/practice', query:{course: course.id}}" class="action action--small">去练习</router-link>
          <router-link :to="{path:'/exam', query:{course: course.id}}" class="text-link">章节考试</router-link>
          <button class="text-link" @click="ask">问助教</button>
        </template>
        <template v-else>
          <button class="action action--light action--small" @click="consult">选课咨询</button>
          <button class="text-link" @click="details = true">课程详情 <ArrowRight /></button>
        </template>
      </div>
    </div>
    <el-dialog v-if="details" v-model="details" :title="displayTitle" width="min(92vw, 500px)" align-center append-to-body>
      <p class="details-text">{{ summary || "这门课的详细内容可以向课程顾问咨询。" }}</p>
      <template #footer><button class="action" @click="consult">咨询这门课</button></template>
    </el-dialog>
  </article>
</template>
<script setup lang="ts">
import { computed, ref, inject } from "vue";
import { ElDialog, ElIcon } from "element-plus";
import { RouterLink, routerKey } from "vue-router";
import { ArrowRight, Tickets, Timer } from "@element-plus/icons-vue";
import { resolveLocalCourseCover, stripHtmlToText, toDurationMinutes } from "@/api/mbzEdu";
import { openConsultPanel } from "@/components/portal/consultPanel";
import { courseTitle, durationText, courses, publicCourse } from "@/views/portal/data";
import { useTeachingStore } from "@/stores/teaching";
import type { CourseCardProps } from "@/types/course";
import CourseArt from "./CourseArt.vue";

const props = defineProps<CourseCardProps>();
const router = inject(routerKey, null);
const coverFailed = ref(false);
const hasIllustration = computed(() => courses.some(item =>
  item.id === props.course.id && item.name === props.course.title
));
const coverSrc = computed(() => resolveLocalCourseCover(props.course.title) || props.course.cover);
const details = ref(false);
const displayTitle = computed(() => props.scope ? courseTitle(props.course) : props.course.title);
const summary = computed(() => stripHtmlToText(props.course.description));
const minutes = computed(() => toDurationMinutes(props.course.duration));
/** 本地目录补充的分类标签；未命中或归为「其他」时不显示，避免空徽标 */
const category = computed(() => {
  if (!props.scope) return "";
  const value = publicCourse(props.course).category;
  return value && value !== "其他" ? value : "";
});

async function consult() {
  details.value = false;
  await router?.push("/#courses");
  openConsultPanel("请介绍一下《" + props.course.title + "》的内容和报名方式。");
}
function ask() {
  useTeachingStore().prepare("关于《" + props.course.title + "》，我想问：", "返回我的课程", "/my-courses");
  void router?.push("/chat?tab=teaching");
}
</script>
<style scoped>
.course-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: transform var(--duration-base) ease, box-shadow var(--duration-base) ease;
}
.course-card:hover { transform: translateY(-3px); box-shadow: var(--shadow-float); }
.course-card__media { position: relative; }
.course-art { border-radius: 0; }
.course-card__badge {
  position: absolute;
  top: 10px;
  left: 10px;
  max-width: calc(100% - 20px);
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: #ffffffed;
  color: var(--brand-dark);
  font-size: 12px;
  line-height: 1.4;
  box-shadow: var(--shadow-card);
}
.course-card__cover { display: grid; place-items: center; aspect-ratio: 2; background: var(--tint); }
.course-card__cover img { width: 100%; height: 100%; object-fit: cover; }
.course-card__cover-fallback { font-size: 28px; }
.body { padding: 18px; flex: 1; display: flex; flex-direction: column; gap: 12px; overflow-wrap: anywhere; }
.course-card__title { font-size: 17px; }
.meta-line { gap: 13px; }
.course-card__summary { font-size: 14px; line-height: 1.7; color: var(--ink-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.actions { margin-top: auto; padding-top: 13px; border-top: 1px solid var(--border-soft); display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
.actions .text-link { font-size: 13px; }
.details-text { font-size: 15px; max-height: 60dvh; overflow-y: auto; line-height: 1.85; }
</style>
