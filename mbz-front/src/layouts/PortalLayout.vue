<!--
  门户官网壳（组长维护）：对外获客层。
  顶栏 = 公开导航 + 账号区；页脚 = 平台信息；
  右下角营销助手点击后原地展开对话窗口（消息流复用公共组件 ChatWindow），
  登录后工作台不保留营销客服，对话页 /chat 只承载答疑助教（组员3）。
-->
<template>
  <div class="portal-layout portal-root">
    <header class="portal-header">
      <div class="portal-container portal-header__inner">
        <router-link class="portal-logo" to="/">
          <span class="portal-logo__mark">码</span>
          <span class="portal-logo__text">码帮智</span>
        </router-link>

        <nav class="portal-nav" aria-label="主导航">
          <router-link
            v-for="item in navItems"
            :key="item.key"
            class="portal-nav__item"
            :class="{ 'is-active': isActive(item) }"
            :to="item.to"
          >
            {{ item.label }}
          </router-link>
        </nav>

        <div class="portal-header__tools">
          <div class="portal-account">
            <template v-if="portal.isLoggedIn">
              <span class="portal-account__user">{{ portal.displayName }}</span>
              <span class="portal-account__split">|</span>
              <router-link class="portal-account__link" to="/home">进入工作台</router-link>
              <span class="portal-account__split">|</span>
              <a class="portal-account__link" href="#" @click.prevent="handleLogout">退出</a>
            </template>
            <template v-else>
              <router-link class="portal-account__link" to="/login">登录</router-link>
            </template>
          </div>
        </div>
      </div>
    </header>

    <main class="portal-main">
      <router-view />
    </main>

    <!-- 右下角营销助手：入口按钮 + 原地展开的对话窗口 -->
    <ServiceWidget />

    <footer class="portal-footer">
      <div class="portal-container">
        <div class="portal-footer__cols">
          <div v-for="col in footerColumns" :key="col.key" class="portal-footer__col">
            <h4 class="portal-footer__title">{{ col.title }}</h4>
            <ul class="portal-footer__list">
              <li v-for="link in col.links" :key="link.key">
                <router-link v-if="link.to" class="portal-footer__link" :to="link.to">
                  {{ link.label }}
                </router-link>
                <span v-else class="portal-footer__text">{{ link.label }}</span>
              </li>
            </ul>
          </div>
        </div>

        <div class="portal-footer__base">
          <p class="portal-footer__copy">Copyright © 2026 码帮智教育智能体平台. 保留所有权利。</p>
          <p class="portal-footer__notes">
            联系方式：待补充（微信同号）　Email：待补充　备案号：待补充
          </p>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { ElMessage } from "element-plus";

import ServiceWidget from "@/components/portal/ServiceWidget.vue";
import { publicNavItems } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";
import type { PublicNavItem } from "@/types";

/**
 * 门户官网壳（组长维护）。
 *
 * 定位：**对外获客层**。
 * - 顶栏导航只有公开内容（config/navigation.ts 的 publicNavItems），不再挂「在线咨询」；
 * - 登录后右上角出现「进入工作台」，把用户送到登录后功能中枢 /home；
 * - 页脚只放平台信息：不重复功能页导航，也不挂「在线咨询」与登录入口，
 *   官网到应用区只有右上角账号区一个入口，避免首页与功能页各挂一套菜单；
 * - 右下角「咨询」浮窗点击后**原地展开对话窗口**，消息流复用公共组件 ChatWindow，
 *   回复来自 POST /api/v1/sales/chat；登录后工作台不再挂营销标签，售前咨询只在这里；
 * - 首页各「咨询」入口（Hero、课程卡、行动召唤）同样**原地展开这个浮窗**，
 *   不跳到登录后的应用壳（开关状态在 components/portal/consultPanel.ts）。
 *
 * 视觉令牌统一取自 styles/tokens.css，本组件不写死色值。
 */
const portal = usePortalStore();
const route = useRoute();

const navItems = computed<PublicNavItem[]>(() => publicNavItems);

/**
 * 激活态判定：导航项是「/」或页内锚点（如 /#courses），
 * vue-router 的 router-link-active 只比 path，会让全部导航项同时高亮，
 * 因此这里按 path + hash 精确匹配。
 */
function isActive(item: PublicNavItem): boolean {
  const [path, hash] = item.to.split("#");
  if (route.path !== path) {
    return false;
  }
  return (route.hash ?? "") === (hash ? "#" + hash : "");
}

interface FooterLink {
  key: string;
  label: string;
  /** 站内可跳转路径；为空表示纯文本信息（如联系方式） */
  to?: string;
}

interface FooterColumn {
  key: string;
  title: string;
  links: FooterLink[];
}

const footerColumns: FooterColumn[] = [
  {
    key: "product",
    title: "平台",
    links: [
      { key: "capability", label: "平台能力", to: "/#capabilities" },
      { key: "courses", label: "热门课程", to: "/#courses" },
      { key: "teachers", label: "名师团队", to: "/#teachers" }
    ]
  },
  {
    key: "about",
    title: "关于",
    links: [
      { key: "intro", label: "平台介绍", to: "/#capabilities" },
      { key: "contact", label: "联系我们" },
      { key: "support", label: "技术支持" }
    ]
  }
];

function handleLogout(): void {
  portal.logout();
  ElMessage.info("已退出登录");
}
</script>

<style scoped>
.portal-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--surface);
}

/* ---------- 顶栏 ---------- */
.portal-header {
  position: sticky;
  top: 0;
  z-index: 1000;
  background: var(--scrim-glass);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 1px solid var(--border-soft);
}

.portal-header__inner {
  display: flex;
  align-items: center;
  gap: 32px;
  min-height: var(--nav-height);
}

.portal-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  flex-shrink: 0;
}

.portal-logo__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--ink);
  color: var(--on-accent);
  font-size: 17px;
  font-weight: 600;
}

.portal-logo__text {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.portal-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.portal-nav__item {
  padding: 8px 14px;
  color: var(--ink);
  font-size: 15px;
  text-decoration: none;
  border-radius: var(--radius-pill);
  white-space: nowrap;
  transition: background-color var(--duration-base) ease, color var(--duration-base) ease;
}

.portal-nav__item:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.portal-nav__item.is-active {
  color: var(--link);
  font-weight: 500;
}

.portal-header__tools {
  display: flex;
  align-items: center;
  gap: 16px;
}

.portal-account {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.portal-account__link {
  color: var(--link);
  text-decoration: none;
}

.portal-account__link:hover {
  color: var(--blue-hover);
}

.portal-account__user {
  color: var(--ink);
  font-weight: 500;
}

.portal-account__split {
  color: var(--border);
}

.portal-main {
  flex: 1;
}

/* ---------- 页脚 ---------- */
.portal-footer {
  margin-top: 40px;
  padding: 44px 0 28px;
  background: var(--surface-2);
  border-top: 1px solid var(--border-soft);
  color: var(--ink-2);
  font-size: 12px;
}

.portal-footer__cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  padding-bottom: 28px;
  border-bottom: 1px solid var(--border-soft);
}

.portal-footer__title {
  margin: 0 0 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
}

.portal-footer__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.portal-footer__list li {
  margin-bottom: 9px;
}

.portal-footer__link {
  color: var(--ink-2);
  text-decoration: none;
}

.portal-footer__link:hover {
  color: var(--ink);
  text-decoration: underline;
}

.portal-footer__text {
  color: var(--ink-3);
}

.portal-footer__base {
  padding-top: 20px;
}

.portal-footer__copy {
  margin: 0 0 6px;
  color: var(--ink-3);
}

.portal-footer__notes {
  margin: 0;
  color: var(--ink-3);
  line-height: 1.6;
}

/* ---------- 窄屏：公开导航不再隐藏，改为横向滚动；更窄时折到第二行 ---------- */
@media (max-width: 900px) {
  .portal-header__inner {
    gap: var(--space-3);
  }

  .portal-nav {
    flex: 1;
    min-width: 0;
    gap: 2px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .portal-nav::-webkit-scrollbar {
    display: none;
  }

  .portal-nav__item {
    flex-shrink: 0;
  }

  .portal-header__tools {
    flex-shrink: 0;
  }
}

@media (max-width: 640px) {
  .portal-header__inner {
    flex-wrap: wrap;
    padding-top: var(--space-2);
    padding-bottom: var(--space-2);
    row-gap: var(--space-1);
  }

  .portal-nav {
    order: 3;
    flex-basis: 100%;
    margin: 0 calc(var(--space-4) * -1);
    padding: 0 var(--space-4);
  }

  .portal-header__tools {
    margin-left: auto;
  }

  .portal-footer__cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
