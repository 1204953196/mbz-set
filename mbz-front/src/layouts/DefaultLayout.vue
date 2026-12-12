<!--
  应用壳（组长维护）：登录后的功能工作区。
  横向跳转通道 = 左侧分组导航（config/navigation.ts 一处配置）；
  页面标题取自路由 meta，右侧固定「当前学生」上下文（跨域共享 stateId）。
-->
<template>
  <el-container class="app-shell">
    <el-aside width="232px" class="app-shell__aside">
      <router-link class="app-shell__brand" :to="brandTo" title="返回首页">
        <span class="app-shell__brand-mark">码</span>
        <span class="app-shell__brand-text">码帮智</span>
      </router-link>

      <nav class="app-shell__nav" aria-label="功能导航">
        <div v-for="group in navGroups" :key="group.key" class="app-shell__group">
          <p class="app-shell__group-title">{{ group.label }}</p>
          <button
            v-for="item in group.items"
            :key="item.key"
            class="app-shell__item"
            :class="{
              'is-active': isActive(item),
              'is-locked': item.requiresAuth && !portal.isLoggedIn
            }"
            type="button"
            :title="item.desc"
            @click="goItem(item)"
          >
            <el-icon class="app-shell__item-icon">
              <component :is="iconOf(item.icon)" />
            </el-icon>
            <span class="app-shell__item-label">{{ item.label }}</span>
            <el-icon v-if="item.requiresAuth && !portal.isLoggedIn" class="app-shell__item-lock">
              <Lock />
            </el-icon>
          </button>
        </div>
      </nav>

      <div class="app-shell__session">
        <template v-if="portal.isLoggedIn">
          <span class="app-shell__session-user">{{ portal.displayName }}</span>
          <a class="app-shell__session-link" href="#" @click.prevent="handleLogout">退出登录</a>
        </template>
        <template v-else>
          <span class="app-shell__session-guest">访客模式</span>
          <router-link class="app-shell__session-link" :to="{ path: '/login', query: { redirect: route.fullPath } }">
            登录
          </router-link>
        </template>
      </div>
    </el-aside>

    <el-container>
      <el-header class="app-shell__header">
        <div class="app-shell__header-left">
          <span class="app-shell__title">{{ pageTitle }}</span>
          <span class="app-shell__scope">{{ scopeText }}</span>
        </div>
      </el-header>
      <el-main class="app-shell__main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import {
  Collection,
  EditPen,
  HomeFilled,
  Lock,
  Notebook,
  Reading,
  Tickets,
  TrendCharts
} from "@element-plus/icons-vue";

import { appNavGroups } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";
import type { AppNavItem } from "@/types";

/**
 * 应用壳（组长维护）：登录后的功能工作区。
 *
 * 布局口径：
 * - 左侧 = 分组导航（工作区 / 智能对话 / 练习与考试 / 学情），
 *   它是功能页之间的**唯一横向跳转通道**，配置在 config/navigation.ts；
 * - 顶栏 = 当前页标题 + 页面归属说明 + 全局「当前学生」上下文（useSession）；
 * - 主区 = 各功能页自己的内容，页面之间不互相复制内容。
 *
 * 访客口径：登录后工作台不保留营销客服，对话页只剩答疑助教（需登录）；
 * 需要登录的功能在导航上标记锁形，点击走登录页并记住原目标。
 * 视觉沿用 tokens.css 的全局变量（浅灰画布 + 白卡 + 发丝线 + 蓝色激活态）。
 */
const route = useRoute();
const router = useRouter();
const portal = usePortalStore();

/** 图标名 → 组件（避免在配置里存组件实例，保持配置可序列化） */
const ICONS: Record<string, Component> = {
  HomeFilled,
  Collection,
  Notebook,
  Reading,
  EditPen,
  Tickets,
  TrendCharts
};

function iconOf(name: string): Component {
  return ICONS[name] ?? HomeFilled;
}

const navGroups = computed(() => appNavGroups);

const pageTitle = computed(() => (route.meta.title as string | undefined) ?? "码帮智");

/** 顶栏归属说明：告诉用户当前页属于哪一块，避免页面之间看起来重复 */
const scopeText = computed(() => {
  if (route.path === "/home") {
    return "需求功能全景 · 入口总览";
  }
  if (route.path === "/courses") {
    return "平台在售课程";
  }
  if (route.path === "/my-courses") {
    return "已购课程";
  }
  if (route.path === "/chat") {
    return "答疑助教";
  }
  if (route.path === "/practice") {
    return "练习闭环";
  }
  if (route.path === "/exam") {
    return "章节考试";
  }
  if (route.path === "/analytics") {
    return "学情分析";
  }
  return "";
});

/** 品牌位：已登录回工作台，访客回门户官网 */
const brandTo = computed(() => (portal.isLoggedIn ? "/home" : "/"));

/**
 * 激活态判定：
 * - 工作台 / 练习 / 考试 / 看板：按路径精确匹配；
 * - 对话页：按标签（query.tab）匹配，缺省按答疑助教算（营销标签已移除）。
 */
function isActive(item: AppNavItem): boolean {
  if (route.path !== item.path) {
    return false;
  }
  if (item.tab) {
    return (route.query.tab ?? "teaching") === item.tab;
  }
  return route.query.tab === undefined;
}

function goItem(item: AppNavItem): void {
  if (item.requiresAuth && !portal.isLoggedIn) {
    void router.push({ path: "/login", query: { redirect: item.to } });
    return;
  }
  void router.push(item.to);
}

/** 退出登录：清掉登录态并回到门户官网（访客可在官网继续咨询） */
function handleLogout(): void {
  portal.logout();
  ElMessage.success("已退出登录");
  void router.push({ path: "/" });
}
</script>

<style scoped>
.app-shell {
  height: 100vh;
}

.app-shell__aside {
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-right: 1px solid var(--border-soft);
}

/* 侧栏在窄屏会转成顶部导航条，背景需要不透明才能盖住滚动内容 */
@media (max-width: 900px) {
  .app-shell__aside {
    background: var(--surface);
  }
}

.app-shell__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: var(--nav-height);
  padding: 0 20px;
  border-bottom: 1px solid var(--border-soft);
  text-decoration: none;
}

.app-shell__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--ink);
  color: var(--on-accent);
  font-size: 16px;
  font-weight: 600;
}

.app-shell__brand-text {
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.app-shell__nav {
  flex: 1;
  overflow-y: auto;
  padding: 14px 10px;
}

.app-shell__group {
  margin-bottom: 16px;
}

.app-shell__group-title {
  margin: 0 0 6px;
  padding: 0 10px;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}

.app-shell__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 38px;
  margin-bottom: 2px;
  padding: 0 10px;
  border: none;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--ink-2);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--duration-base) ease, color var(--duration-base) ease;
}

.app-shell__item:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.app-shell__item.is-active {
  background: var(--surface-2);
  color: var(--link);
  font-weight: 500;
  box-shadow: inset 2px 0 0 var(--blue);
}

.app-shell__item.is-active .app-shell__item-icon {
  color: var(--link);
}

.app-shell__item.is-locked {
  color: var(--ink-3);
}

.app-shell__item-label {
  flex: 1;
}

.app-shell__item-lock {
  font-size: 12px;
  color: var(--ink-3);
}

.app-shell__session {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-top: 1px solid var(--border-soft);
  font-size: 13px;
  color: var(--ink-2);
}

.app-shell__session-user {
  color: var(--ink);
  font-weight: 500;
}

.app-shell__session-guest {
  color: var(--ink-3);
}

.app-shell__session-link {
  color: var(--link);
  text-decoration: none;
}

.app-shell__session-link:hover {
  color: var(--blue-hover);
}

.app-shell__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: var(--nav-height);
  background: var(--surface);
  border-bottom: 1px solid var(--border-soft);
}

.app-shell__header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.app-shell__title {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.app-shell__scope {
  font-size: 14px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-shell__header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--ink-2);
}

.app-shell__student-input {
  width: 170px;
}

.app-shell__student-input :deep(.el-input__wrapper) {
  border-radius: var(--radius-pill);
  box-shadow: 0 0 0 1px var(--border-strong) inset;
}

.app-shell__student-input :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--blue) inset, var(--focus-ring);
}

.app-shell__main {
  background: var(--surface-2);
  overflow-y: auto;
}

/* ---------- 窄屏：侧栏转为顶部导航条（品牌 + 账号一行，导航横向滚动一行） ---------- */
@media (max-width: 900px) {
  .app-shell {
    height: auto;
    min-height: 100vh;
    flex-direction: column;
  }

  .app-shell__aside {
    position: sticky;
    top: 0;
    z-index: 20;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    width: 100% !important;
    border-right: none;
    border-bottom: 1px solid var(--border-soft);
  }

  .app-shell__brand {
    grid-row: 1;
    grid-column: 1;
    border-bottom: none;
  }

  .app-shell__session {
    grid-row: 1;
    grid-column: 2;
    border-top: none;
    padding: 0 var(--space-4);
  }

  .app-shell__nav {
    grid-row: 2;
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-top: 1px solid var(--border-soft);
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
  }

  .app-shell__nav::-webkit-scrollbar {
    display: none;
  }

  .app-shell__group {
    display: flex;
    align-items: center;
    gap: 2px;
    margin-bottom: 0;
    flex-shrink: 0;
  }

  .app-shell__group + .app-shell__group {
    padding-left: var(--space-2);
    border-left: 1px solid var(--border-soft);
  }

  .app-shell__group-title {
    display: none;
  }

  .app-shell__item {
    width: auto;
    flex-shrink: 0;
    height: 36px;
    margin-bottom: 0;
    padding: 0 var(--space-3);
  }

  .app-shell__item.is-active {
    box-shadow: none;
  }

  .app-shell__header {
    height: auto;
    min-height: var(--nav-height);
    padding: 0 var(--space-4);
  }

  .app-shell__main {
    padding: var(--space-4);
  }
}
</style>
