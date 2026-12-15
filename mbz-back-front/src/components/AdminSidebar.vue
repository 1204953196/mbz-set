<script setup lang="ts">
import { computed } from 'vue'
import { SwitchButton } from '@element-plus/icons-vue'
import type { AdminMenuGroup } from '@/types/ui'

/**
 * 管理后台侧栏：品牌标识 + 分组导航 + 账号区。
 *
 * 与门户/学习端（mbz-front）的侧栏保持同一套视觉：白底、右细线、选中项浅薄荷底。
 * 宽屏常驻，窄屏由 AdminLayout 放进抽屉复用同一个组件。
 */
const props = defineProps<{
  menu: AdminMenuGroup[]
  active: string
  username: string
  displayName: string
  /** 抽屉内使用时去掉宽度与右侧描边。 */
  drawer?: boolean
}>()

const emit = defineEmits<{
  (event: 'navigate', name: string): void
  (event: 'logout'): void
}>()

const name = computed(() => props.displayName || props.username || '管理人员')
const initial = computed(() => {
  const source = props.displayName || props.username
  return source ? Array.from(source)[0] : '管'
})
</script>

<template>
  <aside class="side" :class="{ 'side--drawer': drawer }">
    <div class="side__brand">
      <img src="/mark.svg" width="36" height="36" alt="" />
      <div class="side__brand-text">
        <strong>码帮智</strong>
        <span>管理后台</span>
      </div>
    </div>

    <nav class="side__nav" aria-label="管理后台导航">
      <section v-for="group in menu" :key="group.label">
        <h2>{{ group.label }}</h2>
        <button
          v-for="item in group.items"
          :key="item.name"
          type="button"
          class="nav-item"
          :class="{ selected: item.name === active }"
          :aria-current="item.name === active ? 'page' : undefined"
          @click="emit('navigate', item.name)"
        >
          <component :is="item.icon" class="nav-item__icon" />
          <span class="nav-item__label">{{ item.title }}</span>
        </button>
      </section>
    </nav>

    <div class="side__foot">
      <div class="account">
        <span class="account__avatar" aria-hidden="true">{{ initial }}</span>
        <div class="account__meta">
          <strong>{{ name }}</strong>
          <span>管理人员</span>
        </div>
        <button
          type="button"
          class="account__logout"
          title="退出登录"
          aria-label="退出登录"
          @click="emit('logout')"
        >
          <SwitchButton />
        </button>
      </div>
      <p class="side__hint">码帮智 · 教育智能体平台</p>
    </div>
  </aside>
</template>

<style scoped>
.side {
  display: flex;
  flex-direction: column;
  width: var(--app-sidebar-width);
  height: 100%;
  flex-shrink: 0;
  padding: 22px 16px 14px;
  background: var(--app-surface-1);
  border-right: 1px solid var(--app-border-subtle);
  overflow: hidden;
}

.side--drawer {
  width: 100%;
  border-right: none;
}

.side__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  padding: 0 8px 8px;
}

.side__brand img {
  flex-shrink: 0;
}

.side__brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.side__brand-text strong {
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--app-text-strong);
  white-space: nowrap;
}

.side__brand-text span {
  font-size: var(--app-fs-xs);
  letter-spacing: 0.04em;
  color: var(--app-text-faint);
}

.side__nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 0 12px;
}

.side__nav section {
  margin-top: 20px;
}

.side__nav h2 {
  margin: 0 0 6px;
  padding-left: 12px;
  font-size: var(--app-fs-xs);
  font-weight: 500;
  letter-spacing: 0;
  color: var(--app-text-faint);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 10px 12px;
  margin-bottom: 2px;
  border: none;
  border-radius: 10px;
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  color: var(--app-text-muted);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--app-duration-fast) var(--app-ease),
    color var(--app-duration-fast) var(--app-ease);
}

.nav-item:hover {
  background: var(--app-surface-2);
  color: var(--app-accent);
}

.nav-item.selected {
  background: var(--app-accent-soft);
  color: var(--app-accent-strong);
  font-weight: 650;
}

.nav-item__icon {
  width: 19px;
  height: 19px;
  flex-shrink: 0;
}

.nav-item__label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.side__foot {
  flex-shrink: 0;
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--app-border-subtle);
}

.account {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 4px 2px 8px;
}

.account__avatar {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #fff1cc;
  color: #755620;
  font-size: 14px;
  font-weight: 650;
}

.account__meta {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  line-height: 1.35;
}

.account__meta strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--app-text-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account__meta span {
  font-size: var(--app-fs-xs);
  color: var(--app-text-faint);
}

.account__logout {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--app-text-faint);
  cursor: pointer;
  transition: background-color var(--app-duration-fast) var(--app-ease),
    color var(--app-duration-fast) var(--app-ease);
}

.account__logout:hover {
  background: var(--app-surface-2);
  color: var(--app-accent);
}

.account__logout svg {
  width: 16px;
  height: 16px;
}

.side__hint {
  margin: 0;
  padding: 0 4px;
  font-size: var(--app-fs-2xs);
  color: var(--app-text-faint);
}
</style>
