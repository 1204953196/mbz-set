<template>
  <div class="portal-root">
    <header class="portal-header" @keydown.esc="menu = searching = false">
      <div class="portal-container topbar">
        <BrandLogo />
        <nav class="portal-nav" aria-label="主导航">
          <router-link v-for="item in publicNavItems" :key="item.key" :to="item.to"
            class="portal-nav__item" :class="{ active: route.path + route.hash === item.to }">
            {{ item.label }}
          </router-link>
        </nav>
        <div class="tools">
          <form class="finder" role="search" @submit.prevent="search">
            <button type="submit" class="icon-button" aria-label="搜索课程"><Search /></button>
            <input v-model="query" aria-label="课程关键词" type="search" placeholder="搜索课程" maxlength="60" />
          </form>
          <button type="button" class="mobile-toggle icon-button" aria-label="搜索课程" @click="toggleSearch"><Search /></button>
          <div class="portal-account">
            <template v-if="portal.isLoggedIn">
              <router-link class="portal-account__link text-link" to="/home"><Reading /> 学习中心</router-link>
              <el-dropdown trigger="click" @command="logout">
                <button class="portal-account__user"><span>{{ portal.displayName }}</span><ArrowDown /></button>
                <template #dropdown><el-dropdown-menu><el-dropdown-item command="logout">退出登录</el-dropdown-item></el-dropdown-menu></template>
              </el-dropdown>
            </template>
            <template v-else>
              <router-link class="to-study text-link" to="/home"><Reading /> 学习中心</router-link>
              <router-link class="action action--small" to="/login">登录</router-link>
            </template>
          </div>
          <button type="button" class="mobile-toggle icon-button" aria-label="切换导航" :aria-expanded="menu" @click="menu = !menu; searching = false">
            <Close v-if="menu"/><Expand v-else />
          </button>
        </div>
      </div>
      <div v-if="menu || searching" class="mobile-drawer">
        <form v-if="searching" class="finder" role="search" @submit.prevent="search">
          <input ref="searchField" v-model="query" type="search" aria-label="课程关键词" placeholder="搜索课程" maxlength="60" />
          <button class="icon-button" type="submit" aria-label="开始搜索"><Search /></button>
        </form>
        <nav v-else aria-label="移动导航">
          <router-link v-for="item in publicNavItems" :key="item.key" :to="item.to" @click="menu = false">{{ item.label }}</router-link>
          <router-link to="/home" @click="menu = false">学习中心</router-link>
          <button v-if="portal.isLoggedIn" type="button" @click="logout">退出登录</button>
        </nav>
      </div>
    </header>
    <main class="portal-main" @click="menu = searching = false"><router-view /></main>
    <ServiceWidget :key="consultSession" />
    <footer class="portal-footer">
      <div class="portal-container foot-row">
        <span>© 2026 码帮智 · 教育智能体平台</span>
        <nav aria-label="页脚导航">
          <router-link v-for="item in publicNavItems.slice(1)" :key="item.key" :to="item.to">{{ item.label }}</router-link>
        </nav>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowDown, Close, Expand, Reading, Search } from "@element-plus/icons-vue";
import BrandLogo from "@/components/BrandLogo.vue";
import ServiceWidget from "@/components/portal/ServiceWidget.vue";
import { closeConsultPanel } from "@/components/portal/consultPanel";
import { publicNavItems } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";

const portal = usePortalStore();
const route = useRoute();
const router = useRouter();
const query = ref("");
const menu = ref(false);
const searching = ref(false);
const searchField = ref<HTMLInputElement>();
const consultSession = ref(0);
watch([() => portal.account, () => portal.token], () => {
  closeConsultPanel();
  consultSession.value++;
});
watch(() => route.fullPath, () => {
  menu.value = searching.value = false;
  query.value = typeof route.query.q === "string" ? route.query.q : "";
}, { immediate: true });
async function toggleSearch() {
  menu.value = false;
  searching.value = !searching.value;
  await nextTick();
  searchField.value?.focus();
}
function search() {
  searching.value = false;
  const q = query.value.trim();
  void router.push({ path: "/", hash: "#courses", query: q ? { q } : { all: "1" } });
}
function logout() {
  menu.value = false;
  closeConsultPanel();
  portal.logout();
  void router.push("/");
}
</script>

<style scoped>
.portal-header { position: sticky; top: 0; z-index: 30; background: #fffffff5; backdrop-filter: blur(16px); border-bottom: 1px solid var(--border-soft); }
.topbar, .tools, .portal-account, .portal-nav, .portal-account__user, .finder, .foot-row, .foot-row nav { display: flex; align-items: center; }
.topbar { height: var(--nav-height); gap: clamp(24px,4.4vw,70px); }
.portal-nav { height: 100%; gap: clamp(20px,2.6vw,42px); }
.portal-nav__item { display: grid; height: 100%; place-items: center; position: relative; font-size: 15px; font-weight: 500; color: var(--ink-2); white-space: nowrap; }
.portal-nav__item:hover, .portal-nav__item.active { color: var(--brand); }
.portal-nav__item.active { font-weight: 700; }
.portal-nav__item.active::after { content: ""; position: absolute; width: 25px; bottom: 11px; height: 3px; background: currentColor; border-radius: 4px; }
.tools { gap: clamp(15px,2vw,30px); margin-left: auto; }
.portal-account { gap: 21px; }
.to-study { color: var(--ink); }
.to-study svg { width: 19px; height: 19px; }
.to-study:hover { color: var(--brand); }
.portal-account__user { gap: 5px; max-width: 120px; overflow: hidden; font-weight: 600; white-space: nowrap; color: var(--ink); }
.portal-account__user svg { flex-shrink: 0; width: 14px; }
.portal-account__user span { overflow: hidden; text-overflow: ellipsis; }
.finder { border: 1px solid var(--border-soft); background: var(--surface-2); border-radius: 30px; width: clamp(165px,17vw,246px); padding: 0 13px 0 5px; color: var(--ink-3); }
.finder:focus-within { background: white; border-color: var(--brand); }
.finder input { min-width: 0; width: 100%; border: none; background: none; font-size: 14px; outline: 0; color: var(--ink); }
.finder input::placeholder { color: var(--ink-3); }
.mobile-toggle, .mobile-drawer { display: none; }
.portal-footer { background: var(--surface-2); padding: 28px 0 40px; color: var(--ink-3); font-size: 13px; }
.foot-row { justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.foot-row nav { gap: 22px; }
.foot-row a { color: var(--ink-2); }
.foot-row a:hover { color: var(--link); }
@media (max-width: 1100px) { .to-study { display: none; } .portal-account { gap: 10px; } .portal-account__user { max-width: 86px; } .topbar { gap: 26px; } }
@media (max-width: 970px) {
  .tools { gap: 8px; }
  .mobile-toggle { display: grid; }
  .portal-nav, .tools .finder, .portal-account .el-dropdown { display: none; }
  .mobile-drawer { position: absolute; top: 100%; inset-inline: 0; background: white; max-height: calc(100dvh - var(--nav-height)); overflow: auto; display: block; padding: 12px 5% 20px; box-shadow: 0 10px 20px #14344f0a; }
  .mobile-drawer .finder { width: 100%; padding: 4px 10px 4px 18px; }
  .mobile-drawer nav { display: grid; }
  .mobile-drawer a, .mobile-drawer nav button { text-align: left; padding: 10px 0; color: var(--ink); }
}
@media (max-width: 480px) { .topbar { gap: 8px; } .tools { gap: 4px; } .foot-row { flex-direction: column; align-items: flex-start; } }
</style>
