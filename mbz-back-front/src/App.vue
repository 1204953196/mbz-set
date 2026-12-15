<script setup lang="ts">
/**
 * 应用外壳：浅色画布 + 路由出口。
 *
 * 管理后台的导航由 AdminLayout 自己的侧栏承担；背景与门户端一致，使用
 * 统一的浅灰绿画布（--app-bg），不再叠极光光雾与网格装饰。
 */
</script>

<template>
  <div class="app">
    <router-view v-slot="{ Component }">
      <transition name="route-fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </div>
</template>

<style scoped>
.app {
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--app-bg);
}
</style>
