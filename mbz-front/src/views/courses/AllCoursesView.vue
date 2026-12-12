<!--
  所有课程页（组长维护）：/courses。
  只渲染课程列表面板，卡片不跳转、不涉及视频。
-->
<template>
  <div class="feature-page">
    <CourseListPanel scope="all" />
  </div>
</template>

<script setup lang="ts">
import CourseListPanel from "@/components/courses/CourseListPanel.vue";

/**
 * 所有课程页（组长维护，路由 /courses，需登录）。
 *
 * 数据来自码帮主学院公开课程列表接口（api/mbzEdu.ts -> fetchFrontCourseList）；
 * 本页只展示课程列表：卡片不跳转播放器，也不获取视频列表。
 */
</script>
