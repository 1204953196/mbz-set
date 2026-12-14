<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ChatDotRound,
  Menu,
  Notebook,
  Reading,
  SwitchButton,
  User,
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { fetchAdminProfile, logoutAdmin } from '@/api/admin'
import { useIsMobile } from '@/composables/useMediaQuery'
import { canAccess } from '@/constants/permissions'
import { getAdminPermissions, getAdminUsername } from '@/utils/adminToken'

/**
 * 管理后台外壳：左侧固定导航 + 右侧独立滚动工作区。
 *
 * 旧医疗业务页面与鉴权已移除；D-18 的后台页面落地后在 MENU 里登记，
 * 页面自己负责留白与分区，切换页面时导航不动，只有右侧内容在滚。
 */
interface MenuItem {
  name: string
  title: string
  icon: unknown
  permissions: string[]
}

interface MenuGroup {
  label: string
  items: MenuItem[]
}

/**
 * 导航登记位：D-18 后台页面（两库管理 + 9 个运维模块）落地后在此补充。
 *
 * permissions 只用于菜单可见性；后端返回空权限清单时不过滤（见 canAccess），
 * 真正的权限判断始终在后端（403）。
 */
const MENU: MenuGroup[] = [
  {
    label: '资料库管理',
    items: [
      {
        name: 'admin-kb-sales',
        title: '营销助手资料库',
        icon: Notebook,
        permissions: ['kb.sales'],
      },
      {
        name: 'admin-kb-teaching',
        title: '智能助教资料库',
        icon: Reading,
        permissions: ['kb.teaching'],
      },
    ],
  },
  {
    label: '会话管理',
    items: [
      {
        name: 'admin-conversations',
        title: '会话记录',
        icon: ChatDotRound,
        permissions: [],
      },
    ],
  },
  {
    label: '系统管理',
    items: [
      {
        name: 'admin-users',
        title: '账号管理',
        icon: User,
        permissions: ['users'],
      },
    ],
  },
]

const router = useRouter()
const isMobile = useIsMobile()
const drawerOpen = ref(false)
const username = getAdminUsername()

/** 后端返回的生效权限；为空表示不过滤，全部显示。 */
const permissions = ref<string[]>(getAdminPermissions())

const menu = computed<MenuGroup[]>(() =>
  MENU.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccess(item.permissions, permissions.value)),
  })).filter((group) => group.items.length),
)

const active = computed(() => String(router.currentRoute.value.name ?? ''))

function go(index: string) {
  drawerOpen.value = false
  void router.push({ name: index })
}

async function logout() {
  await logoutAdmin()
  ElMessage.success('已退出登录')
  await router.replace({ name: 'admin-login' })
}

// 刷新一次身份与权限，保证菜单可见性与后端一致；
// 后端不可用时沿用本地缓存（空数组 = 不过滤），不打断页面。
onMounted(async () => {
  try {
    const profile = await fetchAdminProfile()
    permissions.value = profile.permissions
  } catch {
    // 取不到就沿用本地缓存，不在这里弹提示（避免和页面错误提示重复）。
  }
})
</script>

<template>
  <div class="admin">
    <!-- 宽屏：常驻侧栏 -->
    <aside v-if="!isMobile" class="side">
      <div class="side__head">
        <span class="side__eyebrow">管理后台</span>
      </div>

      <nav class="side__nav" aria-label="管理后台导航">
        <el-menu :default-active="active" @select="go">
          <template v-for="group in menu" :key="group.label">
            <li class="side__group">{{ group.label }}</li>
            <el-menu-item v-for="item in group.items" :key="item.name" :index="item.name">
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.title }}</span>
            </el-menu-item>
          </template>
        </el-menu>
      </nav>

      <div class="side__foot">
        <div class="account">
          <span class="account__avatar" aria-hidden="true">{{ (username || '管').slice(0, 1) }}</span>
          <div class="account__meta">
            <span class="account__name">{{ username || '管理人员' }}</span>
            <span class="account__role">管理人员</span>
          </div>
          <el-button
            class="account__logout"
            text
            title="退出登录"
            aria-label="退出登录"
            @click="logout"
          >
            <el-icon :size="15"><SwitchButton /></el-icon>
          </el-button>
        </div>
        <div class="side__brand">
          <span class="ui-dot" style="color: var(--app-accent)" />
          <span>码帮智 · 教育智能体平台</span>
        </div>
      </div>
    </aside>

    <!-- 窄屏：抽屉 -->
    <el-drawer
      v-else
      v-model="drawerOpen"
      direction="ltr"
      size="264px"
      :with-header="false"
      class="admin__drawer"
    >
      <div class="side side--drawer">
        <div class="side__head">
          <span class="side__eyebrow">管理后台</span>
        </div>
        <nav class="side__nav" aria-label="管理后台导航">
          <el-menu :default-active="active" @select="go">
            <template v-for="group in menu" :key="group.label">
              <li class="side__group">{{ group.label }}</li>
              <el-menu-item v-for="item in group.items" :key="item.name" :index="item.name">
                <el-icon><component :is="item.icon" /></el-icon>
                <span>{{ item.title }}</span>
              </el-menu-item>
            </template>
          </el-menu>
        </nav>
        <div class="side__foot">
          <div class="account">
            <span class="account__avatar" aria-hidden="true">{{ (username || '管').slice(0, 1) }}</span>
            <div class="account__meta">
              <span class="account__name">{{ username || '管理人员' }}</span>
              <span class="account__role">管理人员</span>
            </div>
            <el-button
              class="account__logout"
              text
              title="退出登录"
              aria-label="退出登录"
              @click="logout"
            >
              <el-icon :size="15"><SwitchButton /></el-icon>
            </el-button>
          </div>
          <div class="side__brand">
            <span class="ui-dot" style="color: var(--app-accent)" />
            <span>码帮智 · 教育智能体平台</span>
          </div>
        </div>
      </div>
    </el-drawer>

    <main class="workspace">
      <button
        v-if="isMobile"
        type="button"
        class="workspace__menu"
        aria-label="打开管理菜单"
        @click="drawerOpen = true"
      >
        <el-icon :size="16"><Menu /></el-icon>
        菜单
      </button>

      <router-view v-slot="{ Component }">
        <transition name="route-fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
  </div>
</template>

<style scoped>
.admin {
  flex: 1;
  min-height: 0;
  display: flex;
}

/* ---- 侧栏：一块悬浮玻璃 ---- */
.side {
  display: flex;
  flex-direction: column;
  width: var(--app-sidebar-width);
  flex-shrink: 0;
  margin: var(--app-space-4) 0 var(--app-space-4) var(--app-space-4);
  border: 1px solid var(--app-glass-border);
  border-radius: var(--app-radius-2xl);
  background:
    linear-gradient(
      170deg,
      color-mix(in srgb, var(--app-accent) 6%, transparent) 0%,
      transparent 190px
    ),
    var(--app-glass-strong);
  backdrop-filter: var(--app-glass-blur);
  -webkit-backdrop-filter: var(--app-glass-blur);
  box-shadow: var(--app-shadow-float);
  overflow: hidden;
}

.side--drawer {
  width: 100%;
  height: 100%;
  margin: 0;
  border: none;
  border-radius: 0;
  background: var(--app-surface-1);
  box-shadow: none;
  backdrop-filter: none;
}

.side__head {
  padding: var(--app-space-5) var(--app-space-5) var(--app-space-2);
  flex-shrink: 0;
}

.side__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: var(--app-fs-2xs);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--app-text-faint);
}
.side__eyebrow::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--app-accent);
  box-shadow: 0 0 0 3px var(--app-accent-soft);
}

.side__nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: var(--app-space-3);
}

.side__group {
  padding: var(--app-space-4) var(--app-space-4) 6px;
  list-style: none;
  font-size: var(--app-fs-2xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--app-text-faint);
}

.side__foot {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-2);
  flex-shrink: 0;
  padding: var(--app-space-3) var(--app-space-3);
  border-top: 1px solid var(--app-border-subtle);
  background: color-mix(in srgb, var(--app-surface-2) 55%, transparent);
}

.account {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.account__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--app-brand-gradient);
  color: var(--app-text-on-accent);
  font-size: var(--app-fs-xs);
  font-weight: 700;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 4px 12px -6px var(--app-accent-glow);
}

.account__meta {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  line-height: 1.35;
}

.account__name {
  overflow: hidden;
  font-size: var(--app-fs-xs);
  font-weight: 600;
  color: var(--app-text-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account__role {
  overflow: hidden;
  font-size: var(--app-fs-2xs);
  color: var(--app-text-faint);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account__logout {
  flex-shrink: 0;
  color: var(--app-text-muted);
}

.side__brand {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 2px;
  font-size: var(--app-fs-2xs);
  color: var(--app-text-faint);
}

/* ---- 工作区 ---- */
.workspace {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: var(--app-space-4) var(--app-space-6) var(--app-space-8)
    var(--app-space-5);
}
.workspace > :deep(*) {
  max-width: 1600px;
  margin-left: auto;
  margin-right: auto;
}

.workspace__menu {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  margin-bottom: var(--app-space-4);
  padding: 0 10px;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-sm);
  background: var(--app-surface-1);
  font-family: inherit;
  font-size: var(--app-fs-sm);
  color: var(--app-text);
  cursor: pointer;
}

.admin__drawer :deep(.el-drawer__body) {
  padding: 0;
}

@media (max-width: 1280px) {
  .workspace {
    padding: var(--app-space-5);
  }
}

@media (max-width: 768px) {
  .workspace {
    padding: var(--app-space-4) var(--app-space-3);
  }
}
</style>
