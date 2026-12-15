<template>
  <div class="app-shell">
    <aside class="sidebar">
      <BrandLogo />
      <nav aria-label="学习导航">
        <section v-for="group in appNavGroups" :key="group.key">
          <h2>{{ group.label }}</h2>
          <router-link v-for="item in group.items" :key="item.key" :to="item.to"
            :class="{ selected: item.path === route.path }" :aria-current="item.path === route.path ? 'page' : undefined">
            <component :is="icons[item.icon]" /> {{ item.label }}
          </router-link>
        </section>
      </nav>
      <div class="foot">
        <router-link to="/"><Back /> 返回官网</router-link>
        <div class="account" v-if="portal.isLoggedIn">
          <span class="avatar">{{ initial }}</span><strong>{{ portal.displayName }}</strong>
          <button class="icon-button" title="退出登录" aria-label="退出登录" @click="logout"><SwitchButton /></button>
        </div>
        <router-link v-else to="/login">登录</router-link>
      </div>
    </aside>
    <header class="compact-nav">
      <div class="account">
        <BrandLogo />
        <el-dropdown v-if="portal.isLoggedIn" trigger="click" @command="logout">
          <button class="profile">{{ portal.displayName }} <ArrowDown /></button>
          <template #dropdown><el-dropdown-menu><el-dropdown-item command="logout">退出登录</el-dropdown-item></el-dropdown-menu></template>
        </el-dropdown>
        <router-link v-else class="action action--small" to="/login">登录</router-link>
      </div>
      <nav aria-label="学习导航">
        <router-link v-for="item in appNavItems" :key="item.key" :to="item.to"
          :class="{ selected: item.path === route.path, secondary: overflowItems.includes(item) }" :aria-current="item.path === route.path ? 'page' : undefined">
          {{ item.label }}
        </router-link>
        <el-dropdown class="secondary-menu" trigger="click" @command="goTo">
          <button type="button" :class="{ selected: activeOverflow }" aria-label="更多学习页面">
            {{ activeOverflow?.label ?? "更多" }} <ArrowDown />
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="item in overflowItems" :key="item.key" :command="item.to"
                :class="{ 'is-active': item.path === route.path }">
                <el-icon><component :is="icons[item.icon]" /></el-icon>{{ item.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </nav>
    </header>
    <div class="app-shell__main">
      <div class="content">
        <router-view :key="route.fullPath" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowDown, Back, ChatDotRound, Collection, EditPen, House, Notebook, SwitchButton, Tickets, TrendCharts } from "@element-plus/icons-vue";
import { appNavGroups, appNavItems } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";
import BrandLogo from "@/components/BrandLogo.vue";

const route = useRoute();
const router = useRouter();
const portal = usePortalStore();
const icons: Record<string, Component> = { House, ChatDotRound, Notebook, Collection, EditPen, Tickets, TrendCharts };
const initial = computed(() => portal.displayName.startsWith("1") ? "学" : Array.from(portal.displayName)[0]);
const overflowItems = appNavItems.filter(item => !["home", "teaching", "my-courses"].includes(item.key));
const activeOverflow = computed(() => overflowItems.find(item => item.path === route.path));
function goTo(path: string) {
  void router.push(path);
}
function logout() {
  portal.logout();
  void router.replace("/");
}
</script>

<style scoped>
.app-shell { display: grid; grid-template-columns: 226px minmax(0, 1fr); min-height: 100dvh; background: var(--surface-2); }
.sidebar { position: sticky; top: 0; height: 100dvh; overflow-y: auto; padding: 24px 18px 14px; background: white; border-right: 1px solid var(--border-soft); display: flex; flex-direction: column; }
.brand { margin: 0 10px; }
.sidebar nav { margin-block: 6px 32px; }
.sidebar section { margin-top: 26px; }
.sidebar h2 { font-size: 12px; font-weight: 500; padding-left: 15px; margin-bottom: 8px; color: var(--ink-3); }
nav a, .foot > a { display: flex; align-items: center; gap: 12px; color: var(--ink-2); border-radius: 10px; font-size: 15px; font-weight: 500; padding: 12px 15px; margin-bottom: 3px; white-space: nowrap; }
nav a:hover, .foot > a:hover { background: var(--surface-2); color: var(--brand); }
nav .selected { color: var(--brand-dark); background: var(--tint); font-weight: 650; }
nav svg, .foot > a svg { width: 20px; }
.foot { margin-top: auto; }
.foot > a { font-size: 14px; margin-bottom: 12px; }
.account { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.foot .account { padding: 17px 0 6px 6px; border-top: 1px solid var(--border-soft); }
.avatar { display: grid; place-items: center; background: #fff1cc; color: #755620; border-radius: 50%; width: 34px; height: 34px; flex-shrink: 0; font-weight: 650; }
.account strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.account button { margin-left: auto; color: var(--ink-3); }
.content { max-width: 1240px; margin: auto; padding: 36px clamp(24px, 3.3vw, 52px) 56px; }
.compact-nav, .compact-nav .secondary-menu { display: none; }
@media (min-width: 901px) and (max-height: 765px) {
  .sidebar { padding-block: 18px 10px; }
  .sidebar nav { margin-block: 2px 12px; }
  .sidebar section { margin-top: 17px; }
  nav a, .foot > a { padding-block: 10px; }
}
@media (max-width: 1050px) { .app-shell { grid-template-columns: 194px minmax(0, 1fr); } .sidebar { padding-inline: 12px; } }
@media (max-width: 900px) {
  .app-shell { display: block; }
  .sidebar { display: none; }
  .compact-nav { display: block; background: white; padding: 9px 0; border-bottom: 1px solid var(--border-soft); }
  .account { justify-content: space-between; padding-inline: 16px; }
  .profile { display: flex; align-items: center; gap: 7px; max-width: 36vw; overflow: hidden; white-space: nowrap; }
  .profile svg { width: 16px; }
  .brand { margin: 0; }
  nav { display: flex; gap: 4px; padding-inline: 12px; margin-top: 10px; }
  nav a { padding: 9px 12px; font-size: 14px; margin: 0; }
  .content { padding: 24px 16px 48px; }
}
@media (max-width: 650px) {
  .compact-nav nav { display: grid; grid-template-columns: 1fr .9fr 1fr 1.15fr; align-items: center; gap: 2px; padding-inline: 8px; }
  .compact-nav nav .secondary { display: none; }
  .compact-nav .secondary-menu { display: flex; justify-content: center; }
  .compact-nav nav a, .secondary-menu button {
    display: flex; align-items: center; justify-content: center; gap: 4px; width: 100%; min-height: 39px;
    padding: 0 3px; font-size: clamp(13px, 3.6vw, 14px); border-radius: 10px; white-space: nowrap;
  }
  .secondary-menu svg { width: 13px; }
}
</style>
