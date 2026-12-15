<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import {
  deleteConversation,
  fetchConversations,
} from '@/api/conversation'
import { useTableHeight } from '@/composables/useTableHeight'
import { formatDateTime } from '@/utils/format'
import type {
  AssistantType,
  Conversation,
  ConversationMessage,
} from '@/types/admin'
import ConversationCreateDialog from './ConversationCreateDialog.vue'
import ConversationDetailDrawer from './ConversationDetailDrawer.vue'

const conversations = ref<Conversation[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const listLoading = ref(false)
const listError = ref('')
const acting = ref(false)

/** 时间范围：el-date-picker daterange 产出 [start, end] 字符串。 */
interface Filters {
  keyword: string
  userId: string
  dateRange: string[]
}
const filters = reactive<Filters>({
  keyword: '',
  userId: '',
  dateRange: [],
})

const assistantType = ref<AssistantType>('sales')

const createVisible = ref(false)
const detailVisible = ref(false)
const detailTarget = ref<Conversation | null>(null)

const tableBodyRef = ref<HTMLElement | null>(null)
const paginationRef = ref<HTMLElement | null>(null)
const { tableHeight } = useTableHeight(tableBodyRef, paginationRef)

const pageMeta = {
  eyebrow: '会话管理',
  title: '会话记录',
  desc: '按助手类型查看营销与助教会话，支持筛选、检索、新增与删除。',
}

/** 时间范围转成 ISO 边界：起始取当天 00:00:00，结束取次日 00:00:00（不含）。 */
function dateBoundary(): { startTime?: string; endTime?: string } {
  const range = filters.dateRange
  if (!Array.isArray(range) || range.length !== 2) return {}
  const start = new Date(range[0])
  const end = new Date(range[1])
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return {}
  start.setHours(0, 0, 0, 0)
  end.setDate(end.getDate() + 1)
  end.setHours(0, 0, 0, 0)
  return { startTime: start.toISOString(), endTime: end.toISOString() }
}

async function loadConversations() {
  listLoading.value = true
  listError.value = ''
  try {
    const result = await fetchConversations({
      assistantType: assistantType.value,
      keyword: filters.keyword.trim(),
      userId: filters.userId.trim(),
      ...dateBoundary(),
      page: page.value,
      pageSize: pageSize.value,
    })
    conversations.value = result.items
    total.value = result.total
  } catch (error) {
    conversations.value = []
    total.value = 0
    listError.value = error instanceof Error ? error.message : '会话列表加载失败'
  } finally {
    listLoading.value = false
  }
}

function applyFilters() {
  page.value = 1
  void loadConversations()
}

function resetFilters() {
  filters.keyword = ''
  filters.userId = ''
  filters.dateRange = []
  page.value = 1
  void loadConversations()
}

function switchAssistantType() {
  page.value = 1
  void loadConversations()
}

function onPageChange(value: number) {
  page.value = value
  void loadConversations()
}

function onPageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
  void loadConversations()
}

/** Element Plus 表格行是 DefaultRow，点击时收口为具体类型。 */
function asConversation(row: unknown): Conversation {
  return row as Conversation
}

function openDetail(row: Conversation) {
  detailTarget.value = row
  detailVisible.value = true
}

function onCreated(_message: ConversationMessage) {
  page.value = 1
  void loadConversations()
}

function onDetailChanged() {
  void loadConversations()
}

async function removeConversation(row: Conversation) {
  if (acting.value) return
  try {
    await ElMessageBox.confirm(
      `确定删除会话 ${row.conversationId} 及其全部消息吗？此操作不可撤销。`,
      '删除会话',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  acting.value = true
  try {
    const result = await deleteConversation(row.assistantType, row.conversationId)
    ElMessage.success(`已删除 ${result.deleted} 条消息`)
    if (detailVisible.value && detailTarget.value?.conversationId === row.conversationId) {
      detailVisible.value = false
    }
    void loadConversations()
  } catch (err) {
    listError.value = err instanceof Error ? err.message : '删除会话失败'
  } finally {
    acting.value = false
  }
}

function assistantLabel(type: AssistantType) {
  return type === 'sales' ? '营销助手' : '智能助教'
}

onMounted(() => {
  void loadConversations()
})
</script>

<template>
  <div class="ui-page conv">
    <header class="ui-page-head">
      <div class="ui-page-head__text">
        <span class="ui-page-eyebrow">{{ pageMeta.eyebrow }}</span>
        <h1 class="ui-page-title">{{ pageMeta.title }}</h1>
        <p class="ui-page-desc">{{ pageMeta.desc }}</p>
      </div>
      <div class="ui-page-actions">
        <el-button :icon="Refresh" circle title="刷新" @click="loadConversations" />
        <el-button type="primary" :icon="Plus" @click="createVisible = true">新增会话</el-button>
      </div>
    </header>

    <div class="conv__tabs">
      <el-radio-group v-model="assistantType" @change="switchAssistantType">
        <el-radio-button value="sales">营销助手会话</el-radio-button>
        <el-radio-button value="teaching">智能助教会话</el-radio-button>
      </el-radio-group>
      <span class="ui-muted">两类会话分表存储，切换标签查看不同助手的记录。</span>
    </div>

    <div class="ui-toolbar">
      <div class="ui-filter-form">
        <el-input
          v-model="filters.keyword"
          class="ui-filter-control--md"
          placeholder="搜索首问或消息内容"
          clearable
          @keyup.enter="applyFilters"
          @clear="applyFilters"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-input
          v-model="filters.userId"
          class="ui-filter-control--sm"
          placeholder="用户标识"
          clearable
          @keyup.enter="applyFilters"
          @clear="applyFilters"
        />
        <el-date-picker
          v-model="filters.dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="ui-filter-control--md"
        />
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button @click="resetFilters">重置</el-button>
      </div>
      <span class="ui-toolbar__spacer" />
    </div>

    <section class="ui-table-panel ui-panel">
      <div ref="tableBodyRef" class="ui-table-panel__body">
        <div v-if="listError" class="conv__state">
          <el-alert type="error" :title="listError" show-icon :closable="false" />
          <el-button @click="loadConversations">重新加载</el-button>
        </div>
        <el-table
          v-else
          v-loading="listLoading"
          :data="conversations"
          :max-height="tableHeight"
          row-key="conversationId"
          @row-click="(row) => openDetail(asConversation(row))"
        >
          <el-table-column label="助手" width="104">
            <template #default="scope">
              <el-tag
                :type="scope.row.assistantType === 'sales' ? 'success' : 'primary'"
                effect="light"
                size="small"
              >
                {{ assistantLabel(scope.row.assistantType) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="conversationId" label="会话 ID" min-width="150" show-overflow-tooltip />
          <el-table-column label="用户" min-width="110" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.userId || '游客' }}</template>
          </el-table-column>
          <el-table-column prop="messageCount" label="消息数" width="84" align="right" />
          <el-table-column prop="firstQuestion" label="首问" min-width="180" show-overflow-tooltip />
          <el-table-column label="最后活跃" width="190">
            <template #default="scope">
              <span class="ui-nowrap">{{ formatDateTime(scope.row.lastActiveAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="86" align="right">
            <template #default="scope">
              <el-button link type="danger" :loading="acting" @click.stop="removeConversation(asConversation(scope.row))">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的会话" :image-size="88" />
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

    <ConversationCreateDialog
      v-model:visible="createVisible"
      :assistant-type="assistantType"
      @created="onCreated"
    />
    <ConversationDetailDrawer
      v-model:visible="detailVisible"
      :conversation="detailTarget"
      @changed="onDetailChanged"
    />
  </div>
</template>

<style scoped>
.conv__tabs {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.conv__state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
}
</style>
