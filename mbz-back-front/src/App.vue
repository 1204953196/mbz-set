<script setup lang="ts">
/**
 * 应用外壳：极光背景 + 内容区。
 *
 * 咨询端的全局顶栏已随医疗业务移除；管理后台的导航由 AdminLayout 自己的侧栏承担。
 * 背景由两层伪元素负责：极光光雾（::before）+ 极细网格（::after）。
 */
</script>

<template>
  <div class="app">
    <main class="app__main">
      <router-view v-slot="{ Component }">
        <transition name="route-fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
  </div>
</template>

<style scoped>
.app {
  position: relative;
  isolation: isolate;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--app-bg);
}

/* ---- 极光：两团缓慢漂移的光雾 ---- */
.app::before {
  content: '';
  position: absolute;
  inset: -25%;
  z-index: -2;
  background:
    radial-gradient(36% 30% at 18% 6%, var(--app-aurora-teal) 0%, transparent 68%),
    radial-gradient(32% 28% at 84% 2%, var(--app-aurora-cyan) 0%, transparent 66%),
    radial-gradient(44% 38% at 72% 104%, var(--app-aurora-violet) 0%, transparent 70%);
  filter: blur(12px);
  animation: aurora-drift 28s var(--app-ease) infinite alternate;
  pointer-events: none;
}

/* ---- 极细网格：给背景一点「仪表盘」的秩序感 ---- */
.app::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background-image:
    linear-gradient(var(--app-grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--app-grid-line) 1px, transparent 1px);
  background-size: 52px 52px;
  mask-image: radial-gradient(78% 62% at 50% 0%, #000 8%, transparent 92%);
  pointer-events: none;
}

@keyframes aurora-drift {
  0% {
    transform: translate3d(-1.5%, -1%, 0) scale(1);
  }
  100% {
    transform: translate3d(2%, 1.5%, 0) scale(1.06);
  }
}

/* ---- 内容区 ---- */
.app__main {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
