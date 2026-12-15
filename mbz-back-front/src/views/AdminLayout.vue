<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ChatDotRound,
  Menu,
  Notebook,
  Reading,
  Tickets,
  User,
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { fetchAdminProfile, logoutAdmin } from '@/api/admin'
import AdminSidebar from '@/components/AdminSidebar.vue'
import { useIsMobile } from '@/composables/useMediaQuery'
import { canAccess } from '@/constants/permissions'
import { getAdminPermissions, getAdminUsername } from '@/utils/adminToken'
import type { AdminMenuGroup } from '@/types/ui'

/**
 * 管理后台外壳：左侧白底固定侧栏 + 右侧浅灰绿工作区。
 *
 * 视觉参考门户/学习端（mbz-front）的 DefaultLayout：
 * 品牌标识放在侧栏顶部，分组导航选中项用浅薄荷底，账号区贴在侧栏底部。
 * 页面自己负责留白与分区，切换页面时导航不动，只有右侧内容在滚。
 */
const MENU: AdminMenuGroup[] = [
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
      {
        name: 'admin-leads',
        title: '预约列表',
        icon: Tickets,
        permissions: ['sales.leads'],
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

const username = ref(getAdminUsername())
const displayName = ref(getAdminUsername())
/** 后端返回的生效权限；为空表示不过滤，全部显示。 */
const permissions = ref<string[]>(getAdminPermissions())

const menu = computed<AdminMenuGroup[]>(() =>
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

// 刷新一次身份与权限，保证菜单可见性与账号名称和后端一致；
// 后端不可用时沿用本地缓存（空数组 = 不过滤），不打断页面。
onMounted(async () => {
  try {
    const profile = await fetchAdminProfile()
    permissions.value = profile.permissions
    username.value = profile.username || username.value
    displayName.value = profile.displayName || profile.username || displayName.value
  } catch {
    // 取不到就沿用本地缓存，不在这里弹提示（避免和页面错误提示重复）。
  }
})
</script>

<template>
  <div class="admin">
    <!-- 宽屏：常驻侧栏 -->
    <AdminSidebar
      v-if="!isMobile"
      :menu="menu"
      :active="active"
      :username="username"
      :display-name="displayName"
      @navigate="go"
      @logout="logout"
    />

    <!-- 窄屏：抽屉 -->
    <el-drawer
      v-else
      v-model="drawerOpen"
      direction="ltr"
      size="248px"
      :with-header="false"
      class="admin__drawer"
    >
      <AdminSidebar
        drawer
        :menu="menu"
        :active="active"
        :username="username"
        :display-name="displayName"
        @navigate="go"
        @logout="logout"
      />
    </el-drawer>

    <main class="workspace">
      <button
        v-if="isMobile"
        type="button"
        class="workspace__menu"
        aria-label="打开管理菜单"
        @click="drawerOpen = true"
      >
        <Menu />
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
  background: var(--app-bg);
}

/* ---- 工作区 ---- */
.workspace {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: 32px clamp(20px, 3vw, 40px) 48px;
}

.workspace > :deep(*) {
  max-width: var(--app-content-max);
  margin-left: auto;
  margin-right: auto;
}

.workspace__menu {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  margin-bottom: var(--app-space-4);
  padding: 0 13px;
  border: 1px solid var(--app-border);
  border-radius: 10px;
  background: var(--app-surface-1);
  font-size: 14px;
  font-weight: 500;
  color: var(--app-text);
  cursor: pointer;
  transition: background-color var(--app-duration-fast) var(--app-ease),
    border-color var(--app-duration-fast) var(--app-ease),
    color var(--app-duration-fast) var(--app-ease);
}

.workspace__menu:hover {
  border-color: var(--app-accent-border);
  background: var(--app-accent-softer);
  color: var(--app-accent-strong);
}

.workspace__menu svg {
  width: 16px;
  height: 16px;
}

.admin__drawer :deep(.el-drawer__body) {
  padding: 0;
}

@media (max-width: 1280px) {
  .workspace {
    padding: 26px clamp(18px, 2.6vw, 30px) 40px;
  }
}

@media (max-width: 900px) {
  .workspace {
    padding: 18px 16px 40px;
  }
}
</style>
