<!--
  对话页外壳（组长维护骨架）：/chat —— 只承载答疑助教（组员3）。
  登录后工作台不保留营销客服：访客售前咨询走门户官网右下角浮窗。
  页面内容归各 owner 文件：views/chat/TeachingChatPanel.vue（组员3）。
-->

<template>
  <div class="chat-page">
    <section class="chat-page__panel">
      <div v-if="!portal.isLoggedIn" class="chat-page__locked">
        <el-empty description="答疑助教按学员身份记录溯源与会话，请先登录" />
        <el-button type="primary" @click="goLogin">去登录</el-button>
      </div>
      <TeachingChatPanel v-else />
    </section>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";

import TeachingChatPanel from "@/views/chat/TeachingChatPanel.vue";
import { usePortalStore } from "@/stores/portal";

/**
 * 对话页外壳（组长维护骨架，路由 /chat）。
 *
 * 页面结构口径：
 * - 登录后工作台**不保留营销客服**：导航与本页都不再挂营销标签，
 *   任何 tab（含旧地址 ?tab=sales）都落到答疑助教；
 * - 答疑助教需登录（按 studentId 归属会话与溯源），路由守卫已拦未登录直达；
 *   未登录时本页给出「去登录」兜底，避免页面空白；
 * - 访客售前咨询只在门户官网右下角浮窗（components/portal/ServiceWidget.vue）；
 * - 页面内容归组员3（views/chat/TeachingChatPanel.vue），外壳与契约归组长，
 *   避免两人改同一文件。
 */
const route = useRoute();
const router = useRouter();
const portal = usePortalStore();

function goLogin(): void {
  void router.push({ path: "/login", query: { redirect: route.fullPath } });
}
</script>

<style scoped>
.chat-page {
  min-height: calc(100vh - 120px);
  padding: 0 20px 24px;
}

.chat-page__panel {
  margin-top: 16px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-card);
}

.chat-page__locked {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
</style>
