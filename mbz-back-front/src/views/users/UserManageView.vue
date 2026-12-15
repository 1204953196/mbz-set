<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  updateAdminUser,
} from '@/api/admin'
import { DEFAULT_ADMIN_USERNAME } from '@/constants/adminAccount'
import { PERMISSION_CATALOG, PERMISSION_LABELS } from '@/constants/permissions'
import { useTableHeight } from '@/composables/useTableHeight'
import { formatDateTime } from '@/utils/format'
import type {
  AdminPermission,
  AdminUser,
  AdminUserCreatePayload,
  AdminUserUpdatePayload,
} from '@/types/admin'

const users = ref<AdminUser[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const listLoading = ref(false)
const listError = ref('')
const acting = ref(false)

const filters = reactive({ keyword: '' })

const dialogVisible = ref(false)
const editingId = ref<string | null>(null)
const submitting = ref(false)
const formError = ref('')

interface AccountForm {
  username: string
  password: string
  displayName: string
  permissions: AdminPermission[]
}

const form = reactive<AccountForm>({
  username: '',
  password: '',
  displayName: '',
  permissions: [],
})

const tableBodyRef = ref<HTMLElement | null>(null)
const paginationRef = ref<HTMLElement | null>(null)
const { tableHeight } = useTableHeight(tableBodyRef, paginationRef)

const pageMeta = {
  eyebrow: '系统管理',
  title: '账号管理',
  desc: '创建后台账号、分配功能权限，支持启停与删除；内置 admin 账号不可删除。',
}

/** 内置管理员：不可删除、不可停用，前端只做入口禁用，后端仍有硬保护。 */
function isBuiltin(row: { username: string }): boolean {
  return row.username === DEFAULT_ADMIN_USERNAME
}

function asAdminUser(row: unknown): AdminUser {
  return row as AdminUser
}

async function loadUsers(): Promise<void> {
  listLoading.value = true
  listError.value = ''
  try {
    const result = await listAdminUsers({
      keyword: filters.keyword.trim() || undefined,
      page: page.value,
      pageSize: pageSize.value,
    })
    users.value = result.items
    total.value = result.total
  } catch (err) {
    listError.value = err instanceof Error ? err.message : '加载账号列表失败'
  } finally {
    listLoading.value = false
  }
}

function applyFilters(): void {
  page.value = 1
  void loadUsers()
}

function resetFilters(): void {
  filters.keyword = ''
  page.value = 1
  void loadUsers()
}

function onPageChange(value: number): void {
  page.value = value
  void loadUsers()
}

function onPageSizeChange(value: number): void {
  pageSize.value = value
  page.value = 1
  void loadUsers()
}

function openCreate(): void {
  editingId.value = null
  form.username = ''
  form.password = ''
  form.displayName = ''
  form.permissions = []
  formError.value = ''
  dialogVisible.value = true
}

function openEdit(row: AdminUser): void {
  editingId.value = row.adminId
  form.username = row.username
  form.password = ''
  form.displayName = row.displayName
  form.permissions = [...row.permissions]
  formError.value = ''
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  if (submitting.value) return
  if (!form.displayName.trim()) {
    formError.value = '请填写展示名'
    return
  }
  if (!editingId.value && form.password.length < 6) {
    formError.value = '登录口令至少 6 位'
    return
  }
  submitting.value = true
  formError.value = ''
  try {
    if (editingId.value) {
      const payload: AdminUserUpdatePayload = {
        displayName: form.displayName.trim(),
        permissions: [...form.permissions],
      }
      if (form.password) payload.password = form.password
      await updateAdminUser(editingId.value, payload)
      ElMessage.success('账号已更新')
    } else {
      const payload: AdminUserCreatePayload = {
        username: form.username.trim(),
        password: form.password,
        displayName: form.displayName.trim(),
        permissions: [...form.permissions],
      }
      await createAdminUser(payload)
      ElMessage.success('账号已创建')
    }
    dialogVisible.value = false
    await loadUsers()
  } catch (err) {
    formError.value = err instanceof Error ? err.message : '保存账号失败'
  } finally {
    submitting.value = false
  }
}

async function toggleActive(row: AdminUser): Promise<void> {
  if (acting.value || isBuiltin(row)) return
  acting.value = true
  try {
    await updateAdminUser(row.adminId, { isActive: !row.isActive })
    ElMessage.success(row.isActive ? '账号已停用' : '账号已启用')
    await loadUsers()
  } catch (err) {
    listError.value = err instanceof Error ? err.message : '操作失败'
  } finally {
    acting.value = false
  }
}

async function removeUser(row: AdminUser): Promise<void> {
  if (acting.value || isBuiltin(row)) return
  try {
    await ElMessageBox.confirm(
      `确定删除账号 ${row.username} 吗？此操作不可撤销。`,
      '删除账号',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  acting.value = true
  try {
    await deleteAdminUser(row.adminId)
    ElMessage.success('账号已删除')
    await loadUsers()
  } catch (err) {
    listError.value = err instanceof Error ? err.message : '删除账号失败'
  } finally {
    acting.value = false
  }
}

function permissionLabel(key: AdminPermission): string {
  return PERMISSION_LABELS[key] ?? key
}

onMounted(() => {
  void loadUsers()
})
</script>

<template>
  <div class="ui-page users">
    <header class="ui-page-head">
      <div class="ui-page-head__text">
        <span class="ui-page-eyebrow">{{ pageMeta.eyebrow }}</span>
        <h1 class="ui-page-title">{{ pageMeta.title }}</h1>
        <p class="ui-page-desc">{{ pageMeta.desc }}</p>
      </div>
      <div class="ui-page-actions">
        <el-button :icon="Refresh" circle title="刷新" @click="loadUsers" />
        <el-button type="primary" :icon="Plus" @click="openCreate">新建账号</el-button>
      </div>
    </header>

    <div class="ui-toolbar">
      <div class="ui-filter-form">
        <el-input
          v-model="filters.keyword"
          class="ui-filter-control--md"
          placeholder="搜索登录名或展示名"
          clearable
          @keyup.enter="applyFilters"
          @clear="applyFilters"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button @click="resetFilters">重置</el-button>
      </div>
      <span class="ui-toolbar__spacer" />
    </div>

    <section class="ui-table-panel ui-panel">
      <div ref="tableBodyRef" class="ui-table-panel__body">
        <div v-if="listError" class="users__state">
          <el-alert type="error" :title="listError" show-icon :closable="false" />
          <el-button @click="loadUsers">重新加载</el-button>
        </div>
        <el-table
          v-else
          v-loading="listLoading"
          :data="users"
          :max-height="tableHeight"
          row-key="adminId"
        >
          <el-table-column label="登录名" min-width="150" show-overflow-tooltip>
            <template #default="scope">
              <span>{{ scope.row.username }}</span>
              <el-tag
                v-if="isBuiltin(asAdminUser(scope.row))"
                size="small"
                type="warning"
                effect="light"
                class="users__builtin"
              >
                内置管理员
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="displayName" label="展示名" min-width="110" show-overflow-tooltip />
          <el-table-column label="功能权限" min-width="260">
            <template #default="scope">
              <template v-if="scope.row.permissions.length">
                <el-tag
                  v-for="key in scope.row.permissions"
                  :key="key"
                  size="small"
                  effect="plain"
                  class="users__perm"
                >
                  {{ permissionLabel(key) }}
                </el-tag>
              </template>
              <span v-else class="ui-muted">无权限</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="scope">
              <el-tag
                :type="scope.row.isActive ? 'success' : 'info'"
                size="small"
                effect="light"
              >
                {{ scope.row.isActive ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="最近登录" width="190">
            <template #default="scope">
              <span class="ui-nowrap">{{ formatDateTime(scope.row.lastLoginAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="210" align="right">
            <template #default="scope">
              <el-button link type="primary" @click="openEdit(asAdminUser(scope.row))">
                编辑
              </el-button>
              <el-button
                link
                :type="scope.row.isActive ? 'warning' : 'success'"
                :disabled="isBuiltin(asAdminUser(scope.row))"
                @click="toggleActive(asAdminUser(scope.row))"
              >
                {{ scope.row.isActive ? '停用' : '启用' }}
              </el-button>
              <el-tooltip
                v-if="isBuiltin(asAdminUser(scope.row))"
                content="内置管理员账号不可删除"
                placement="top"
              >
                <span><el-button link type="danger" disabled>删除</el-button></span>
              </el-tooltip>
              <el-button
                v-else
                link
                type="danger"
                :loading="acting"
                @click="removeUser(asAdminUser(scope.row))"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的账号" :image-size="88" />
          </template>
        </el-table>
      </div>

      <div ref="paginationRef" class="ui-pagination--tail">
        <el-pagination
          :current-page="page"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="onPageChange"
          @size-change="onPageSizeChange"
        />
      </div>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑账号' : '新建账号'"
      width="520px"
      align-center
    >
      <el-alert
        v-if="formError"
        type="error"
        :title="formError"
        show-icon
        :closable="false"
        class="users__form-error"
      />
      <el-form label-width="88px">
        <el-form-item label="登录名">
          <el-input
            v-model="form.username"
            :disabled="!!editingId"
            placeholder="2~64 个字符，不含空白"
            maxlength="64"
          />
        </el-form-item>
        <el-form-item :label="editingId ? '重置口令' : '登录口令'">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            :placeholder="editingId ? '留空表示不修改' : '至少 6 位'"
            maxlength="128"
          />
        </el-form-item>
        <el-form-item label="展示名">
          <el-input v-model="form.displayName" placeholder="如 王老师" maxlength="64" />
        </el-form-item>
        <el-form-item label="功能权限">
          <el-checkbox-group v-model="form.permissions" class="users__perms">
            <el-checkbox
              v-for="item in PERMISSION_CATALOG"
              :key="item.key"
              :value="item.key"
            >
              {{ item.label }}
            </el-checkbox>
          </el-checkbox-group>
          <p class="users__hint">权限只控制菜单可见性，真正的拦截由后端按权限键执行。</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">
          {{ editingId ? '保存修改' : '创建账号' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.users__builtin {
  margin-left: 6px;
}
.users__perm {
  margin: 0 6px 4px 0;
}
.users__state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
}
.users__perms {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.users__hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--app-text-faint);
}
.users__form-error {
  margin-bottom: 14px;
}
</style>
