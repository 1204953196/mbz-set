<!--
  我的课程页（组长维护）：/my-courses。
  只渲染课程列表面板，卡片不跳转、不涉及视频。
-->
<template>
  <div class="feature-page">
    <CourseListPanel scope="mine" />
  </div>
</template>

<script setup lang="ts">
import CourseListPanel from "@/components/courses/CourseListPanel.vue";

/**
 * 我的课程页（组长维护，路由 /my-courses，需登录）。
 *
 * 数据来自码帮主学院「我的课程」接口（api/mbzEdu.ts -> fetchMyCourseList），
 * 请求带登录时拿到的 token；凭证过期时面板给出「重新登录」。
 * 本页只展示课程列表：卡片不跳转播放器，也不获取视频列表。
 */
</script>
