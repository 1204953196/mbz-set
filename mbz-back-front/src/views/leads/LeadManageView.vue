<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { fetchLeads } from '@/api/lead'
import { useTableHeight } from '@/composables/useTableHeight'
import { formatDateTime } from '@/utils/format'
import type { LeadChannel, LeadItem, LeadStatus } from '@/types/admin'

const leads = ref<LeadItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const listLoading = ref(false)
const listError = ref('')

/** 时间范围：el-date-picker daterange 产出 [start, end] 字符串。 */
interface Filters {
  status: LeadStatus | ''
  channel: LeadChannel | ''
  dateRange: string[]
}
const filters = reactive<Filters>({
  status: '',
  channel: '',
  dateRange: [],
})

const tableBodyRef = ref<HTMLElement | null>(null)
const paginationRef = ref<HTMLElement | null>(null)
const { tableHeight } = useTableHeight(tableBodyRef, paginationRef)

const pageMeta = {
  eyebrow: '营销会话与预约',
  title: '预约列表',
  desc: '只读查看门户咨询提交的预约；手机号与微信号已脱敏。',
}

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

const statusMeta: Record<LeadStatus, { label: string; type: TagType }> = {
  new: { label: '新预约', type: 'primary' },
  following: { label: '已跟进', type: 'warning' },
  converted: { label: '已转化', type: 'success' },
  invalid: { label: '无效', type: 'info' },
}

const channelLabels: Record<LeadChannel, string> = {
  web: '官网',
  wechat: '微信',
  phone: '电话',
  referral: '转介绍',
  other: '其他',
}

const statusOptions: Array<{ value: LeadStatus; label: string }> = [
  { value: 'new', label: '新预约' },
  { value: 'following', label: '已跟进' },
  { value: 'converted', label: '已转化' },
  { value: 'invalid', label: '无效' },
]

const channelOptions: Array<{ value: LeadChannel; label: string }> = [
  { value: 'web', label: '官网' },
  { value: 'wechat', label: '微信' },
  { value: 'phone', label: '电话' },
  { value: 'referral', label: '转介绍' },
  { value: 'other', label: '其他' },
]

/** 时间范围转成 ISO 边界：起始取当天 00:00:00，结束取次日 00:00:00。 */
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

async function loadLeads() {
  listLoading.value = true
  listError.value = ''
  try {
    const result = await fetchLeads({
      status: filters.status,
      channel: filters.channel,
      ...dateBoundary(),
      page: page.value,
      pageSize: pageSize.value,
    })
    leads.value = result.items
    total.value = result.total
  } catch (error) {
    leads.value = []
    total.value = 0
    listError.value = error instanceof Error ? error.message : '预约列表加载失败'
  } finally {
    listLoading.value = false
  }
}

function applyFilters() {
  page.value = 1
  void loadLeads()
}

function resetFilters() {
  filters.status = ''
  filters.channel = ''
  filters.dateRange = []
  page.value = 1
  void loadLeads()
}

function onPageChange(value: number) {
  page.value = value
  void loadLeads()
}

function onPageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
  void loadLeads()
}

function statusLabel(status: LeadStatus | string) {
  return statusMeta[status as LeadStatus]?.label ?? status
}

function statusType(status: LeadStatus | string): TagType {
  return statusMeta[status as LeadStatus]?.type ?? 'info'
}

function channelLabel(channel: LeadChannel | null) {
  return channel ? channelLabels[channel] ?? channel : '—'
}

onMounted(() => {
  void loadLeads()
})
</script>

<template>
  <div class="ui-page lead">
    <header class="ui-page-head">
      <div class="ui-page-head__text">
        <span class="ui-page-eyebrow">{{ pageMeta.eyebrow }}</span>
        <h1 class="ui-page-title">{{ pageMeta.title }}</h1>
        <p class="ui-page-desc">{{ pageMeta.desc }}</p>
      </div>
      <div class="ui-page-actions">
        <el-button :icon="Refresh" circle title="刷新" @click="loadLeads" />
      </div>
    </header>

    <div class="ui-toolbar">
      <div class="ui-filter-form">
        <el-select
          v-model="filters.status"
          class="ui-filter-control--sm"
          placeholder="预约状态"
          clearable
          @change="applyFilters"
        >
          <el-option
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="filters.channel"
          class="ui-filter-control--sm"
          placeholder="预约渠道"
          clearable
          @change="applyFilters"
        >
          <el-option
            v-for="item in channelOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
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
        <div v-if="listError" class="lead__state">
          <el-alert type="error" :title="listError" show-icon :closable="false" />
          <el-button @click="loadLeads">重新加载</el-button>
        </div>
        <el-table
          v-else
          v-loading="listLoading"
          :data="leads"
          :max-height="tableHeight"
          row-key="leadId"
        >
          <el-table-column prop="leadId" label="预约 ID" min-width="150" show-overflow-tooltip />
          <el-table-column label="手机号" min-width="120">
            <template #default="scope">
              <span class="ui-mono">{{ scope.row.phone || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="微信号" min-width="120">
            <template #default="scope">
              <span class="ui-mono">{{ scope.row.wechat || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="intentSubject" label="意向方向" min-width="130" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.intentSubject || '—' }}</template>
          </el-table-column>
          <el-table-column label="渠道" width="92">
            <template #default="scope">{{ channelLabel(scope.row.channel) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="96">
            <template #default="scope">
              <el-tag :type="statusType(scope.row.status)" effect="light" size="small">
                {{ statusLabel(scope.row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="VIP 报到" width="90">
            <template #default="scope">{{ scope.row.vipReported ? '已登记' : '否' }}</template>
          </el-table-column>
          <el-table-column label="创建时间" width="190">
            <template #default="scope">
              <span class="ui-nowrap">{{ formatDateTime(scope.row.createdAt) }}</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的预约" :image-size="88" />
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
  </div>
</template>

<style scoped>
.lead__state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
}
</style>
