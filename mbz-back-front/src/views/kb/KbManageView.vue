<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Search, Upload } from '@element-plus/icons-vue'
import {
  deleteKbDocument,
  fetchKbDocuments,
  fetchKbOverview,
  reviewKbDocument,
  submitKbDocument,
} from '@/api/kb'
import { useKbTask } from '@/composables/useKbTask'
import { useTableHeight } from '@/composables/useTableHeight'
import { DOCUMENT_STATUS_META, documentStatusMeta, taskStageLabel, taskStatusMeta } from '@/constants/kbStatus'
import { formatDateTime } from '@/utils/format'
import type { DocumentStatus, KbDocument, KbOverview, KbType, KbUploadResult } from '@/types/admin'
import KbDetailDrawer from './KbDetailDrawer.vue'
import KbIndexDrawer from './KbIndexDrawer.vue'
import KbSearchTestDrawer from './KbSearchTestDrawer.vue'
import KbSettingsDrawer from './KbSettingsDrawer.vue'
import KbUploadDialog from './KbUploadDialog.vue'

const props = defineProps<{
  /** 当前管理的知识库：营销助手库 / 智能助教库。 */
  kbType: KbType
}>()

/** 表格动作类型（撤回只在详情抽屉里出现）。 */
type TableAction = 'submit' | 'approve' | 'reject' | 'withdraw'

const documents = ref<KbDocument[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const listLoading = ref(false)
const listError = ref('')
const actionError = ref('')
const acting = ref(false)

const filters = reactive<{ keyword: string; status: DocumentStatus | '' }>({
  keyword: '',
  status: '',
})

const uploadVisible = ref(false)
const detailVisible = ref(false)
const detailId = ref<string | null>(null)
const detailRefreshToken = ref(0)
const indexVisible = ref(false)
const searchVisible = ref(false)
const settingsVisible = ref(false)

const reviewVisible = ref(false)
const reviewTarget = ref<KbDocument | null>(null)
const reviewComment = ref('')
const reviewError = ref('')
const reviewing = ref(false)

const overview = ref<KbOverview | null>(null)

const tableBodyRef = ref<HTMLElement | null>(null)
const paginationRef = ref<HTMLElement | null>(null)
const { tableHeight } = useTableHeight(tableBodyRef, paginationRef)

const pageMeta = computed(() =>
  props.kbType === 'sales'
    ? {
        eyebrow: '资料库管理',
        title: '营销助手资料库',
        desc: '上传营销资料、审核发布，并用检索测试验证召回效果。',
      }
    : {
        eyebrow: '资料库管理',
        title: '智能助教资料库',
        desc: '上传教学课件、可选绑定课程章节，审核发布后即可被助教检索。',
      },
)

const statusOptions = Object.entries(DOCUMENT_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}))

async function loadDocuments() {
  listLoading.value = true
  listError.value = ''
  try {
    const result = await fetchKbDocuments({
      kbType: props.kbType,
      keyword: filters.keyword.trim(),
      status: filters.status,
      page: page.value,
      pageSize: pageSize.value,
    })
    documents.value = result.items
    total.value = result.total
  } catch (error) {
    documents.value = []
    total.value = 0
    listError.value = error instanceof Error ? error.message : '资料列表加载失败'
  } finally {
    listLoading.value = false
  }
}

/** 后台任务（解析 / 切块 / 向量化）跑完后刷新列表。 */
const { task: currentTask, running: taskRunning, start: startTask } = useKbTask((finished) => {
  void loadDocuments()
  detailRefreshToken.value += 1
  if (finished.status === 'failed') {
    actionError.value = finished.errorMessage || '后台任务执行失败，请查看资料详情。'
  } else {
    ElMessage.success('后台任务已完成')
  }
})

/** 库概览：资料数、切片数、active 版本、模型与阈值。 */
async function loadOverview() {
  try {
    overview.value = await fetchKbOverview(props.kbType)
  } catch {
    // 概览读不到不阻断主流程：列表与审核照常可用。
    // 但面板要给出占位说明，不能让整块概览「静默消失」让人以为没数据。
    overview.value = null
  }
}

function applyFilters() {
  filters.status = (filters.status || '') as DocumentStatus | ''
  page.value = 1
  void loadDocuments()
}

function resetFilters() {
  filters.keyword = ''
  filters.status = ''
  page.value = 1
  void loadDocuments()
}

function onPageChange(value: number) {
  page.value = value
  void loadDocuments()
}

function onPageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
  void loadDocuments()
}

/** 当前状态可执行的审核动作。 */
function actionFor(target: KbDocument): TableAction | null {
  if (target.status === 'chunked' || target.status === 'rejected') return 'submit'
  if (target.status === 'pending_review') return 'approve'
  return null
}

async function runAction(target: KbDocument, action: TableAction) {
  if (acting.value) return
  actionError.value = ''

  // 驳回必须带意见，先收意见再提交。
  if (action === 'reject') {
    reviewTarget.value = target
    reviewComment.value = ''
    reviewError.value = ''
    reviewVisible.value = true
    return
  }

  acting.value = true
  try {
    const result =
      action === 'submit'
        ? await submitKbDocument(target.documentId)
        : await reviewKbDocument(target.documentId, action === 'withdraw' ? 'withdraw' : 'approve', '')
    ElMessage.success(
      action === 'submit'
        ? '已提交审核'
        : action === 'withdraw'
          ? '已撤回审核'
          : '已通过审核',
    )
    if (result.taskId) startTask(result.taskId)
    await loadDocuments()
    await loadOverview()
    detailRefreshToken.value += 1
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : '操作失败，请稍后重试'
  } finally {
    acting.value = false
  }
}

async function confirmReject() {
  const target = reviewTarget.value
  if (!target) return
  const comment = reviewComment.value.trim()
  if (!comment) {
    reviewError.value = '驳回必须填写审核意见'
    return
  }
  reviewing.value = true
  try {
    const result = await reviewKbDocument(target.documentId, 'reject', comment)
    ElMessage.success('已驳回该资料')
    reviewVisible.value = false
    if (result.taskId) startTask(result.taskId)
    await loadDocuments()
    detailRefreshToken.value += 1
  } catch (error) {
    reviewError.value = error instanceof Error ? error.message : '驳回失败，请稍后重试'
  } finally {
    reviewing.value = false
  }
}

async function removeDocument(target: KbDocument) {
  try {
    await ElMessageBox.confirm(
      '删除后该资料的切片将一并移除，且不可恢复。确认删除「' + target.title + '」？',
      '删除资料',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    )
  } catch {
    // 用户取消。
    return
  }
  actionError.value = ''
  try {
    await deleteKbDocument(target.documentId)
    ElMessage.success('资料已删除')
    if (documents.value.length <= 1 && page.value > 1) page.value -= 1
    await loadDocuments()
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : '删除失败，请稍后重试'
  }
}

/**
 * el-table 的行类型是 Element Plus 的 DefaultRow（索引签名），
 * 这里在边界上收口成资料契约类型，页面里不再出现弱类型行。
 */
function asDocument(row: unknown): KbDocument {
  return row as KbDocument
}

function openDetail(target: KbDocument) {
  detailId.value = target.documentId
  detailVisible.value = true
}

function onDetailAction(action: TableAction) {
  const target = documents.value.find((item) => item.documentId === detailId.value)
  if (!target) return
  void runAction(target, action)
}

/** 详情抽屉里改了切片或启停：列表与概览都要跟着变。 */
function onDetailChanged() {
  void loadDocuments()
  void loadOverview()
}

/** 上传成功后拿 taskId 去轮询解析进度，同时刷新列表。 */
function onUploaded(result: KbUploadResult) {
  if (result.taskId) startTask(result.taskId)
  void loadDocuments()
}

watch(
  () => props.kbType,
  () => {
    filters.keyword = ''
    filters.status = ''
    page.value = 1
    void loadDocuments()
    void loadOverview()
  },
)

onMounted(() => {
  void loadDocuments()
  void loadOverview()
})
</script>

<template>
  <div class="ui-page kb">
    <header class="ui-page-head">
      <div class="ui-page-head__text">
        <span class="ui-page-eyebrow">{{ pageMeta.eyebrow }}</span>
        <h1 class="ui-page-title">{{ pageMeta.title }}</h1>
        <p class="ui-page-desc">{{ pageMeta.desc }}</p>
      </div>
      <div class="ui-page-actions">
        <el-button @click="indexVisible = true">索引版本</el-button>
        <el-button @click="searchVisible = true">检索测试</el-button>
        <el-button @click="settingsVisible = true">检索配置</el-button>
        <el-button type="primary" :icon="Upload" @click="uploadVisible = true">上传资料</el-button>
      </div>
    </header>

    <el-alert
      v-if="actionError"
      class="kb__alert"
      type="error"
      :title="actionError"
      show-icon
      :closable="false"
    />

    <section v-if="currentTask && (taskRunning || currentTask.status !== 'succeeded')" class="ui-panel kb__task">
      <div class="kb__task-head">
        <span class="ui-dot ui-dot--pulse kb__dot" />
        <span class="kb__task-stage">{{ taskStageLabel(currentTask.stage) }}</span>
        <el-tag :type="taskStatusMeta(currentTask.status).tag" effect="light" size="small">
          {{ taskStatusMeta(currentTask.status).label }}
        </el-tag>
        <span class="kb__task-percent">{{ currentTask.percent }}%</span>
      </div>
      <el-progress
        :percentage="Math.min(100, Math.max(0, currentTask.percent))"
        :show-text="false"
        :stroke-width="6"
      />
    </section>

    <section class="ui-panel kb__overview">
      <template v-if="overview">
      <div class="kb__overview-item">
        <span class="kb__overview-label">资料数</span>
        <span class="kb__overview-value">{{ overview.docCount }}</span>
      </div>
      <div class="kb__overview-item">
        <span class="kb__overview-label">切片数</span>
        <span class="kb__overview-value">{{ overview.chunkCount }}</span>
      </div>
      <div class="kb__overview-item">
        <span class="kb__overview-label">生效版本</span>
        <span class="kb__overview-value">v{{ overview.activeVersionNo ?? '—' }}</span>
      </div>
      <div class="kb__overview-item">
        <span class="kb__overview-label">模型 / 维度</span>
        <span class="kb__overview-value">
          {{ overview.modelName ? '已就绪' : '未建库' }} / {{ overview.dim ?? '—' }}
        </span>
      </div>
      <div class="kb__overview-item">
        <span class="kb__overview-label">阈值 / topK</span>
        <span class="kb__overview-value">{{ overview.threshold }} / {{ overview.topK }}</span>
      </div>
      <div class="kb__overview-item">
        <span class="kb__overview-label">最近建库</span>
        <span class="kb__overview-value">
          {{ overview.builtAt ? formatDateTime(overview.builtAt) : '—' }}
        </span>
      </div>
      </template>
      <p v-else class="ui-muted">
        库概览不可用：当前账号可能缺少「库概览（kb.overview）」权限，或后端概览接口暂不可用。
      </p>
    </section>

    <div class="ui-toolbar">
      <div class="ui-filter-form">
        <el-input
          v-model="filters.keyword"
          class="ui-filter-control--md"
          placeholder="搜索标题或文件名"
          clearable
          @keyup.enter="applyFilters"
          @clear="applyFilters"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-select
          v-model="filters.status"
          class="ui-filter-control--sm"
          placeholder="全部状态"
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
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button @click="resetFilters">重置</el-button>
      </div>
      <span class="ui-toolbar__spacer" />
      <el-button :icon="Refresh" circle title="刷新" @click="loadDocuments" />
    </div>

    <section class="ui-table-panel ui-panel">
      <div ref="tableBodyRef" class="ui-table-panel__body">
        <div v-if="listError" class="kb__state">
          <el-alert type="error" :title="listError" show-icon :closable="false" />
          <el-button @click="loadDocuments">重新加载</el-button>
        </div>

        <el-table
          v-else
          v-loading="listLoading"
          :data="documents"
          :max-height="tableHeight"
          row-key="documentId"
        >
          <el-table-column prop="title" label="标题" min-width="130" show-overflow-tooltip />
          <el-table-column prop="fileName" label="文件名" min-width="116" show-overflow-tooltip />
          <el-table-column label="类型" width="58">
            <template #default="scope">{{ scope.row.fileExt || '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="86">
            <template #default="scope">
              <el-tag :type="documentStatusMeta(scope.row.status).tag" effect="light" size="small">
                {{ documentStatusMeta(scope.row.status).label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="pageCount" label="页数" width="60" align="right" />
          <el-table-column prop="chunkCount" label="切片数" width="70" align="right" />
          <el-table-column label="上传时间" width="156">
            <template #default="scope">{{ formatDateTime(scope.row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="审核信息" min-width="116" show-overflow-tooltip>
            <template #default="scope">
              <el-tooltip
                v-if="scope.row.reviewedBy"
                :content="scope.row.reviewComment || '无审核意见'"
                placement="top"
              >
                <span class="kb__review">
                  {{ scope.row.reviewedBy }} · {{ formatDateTime(scope.row.reviewedAt) }}
                </span>
              </el-tooltip>
              <span v-else class="ui-muted">未审核</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="158" align="right" fixed="right">
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(asDocument(scope.row))">详情</el-button>
              <el-button
                v-if="actionFor(asDocument(scope.row)) === 'submit'"
                link
                type="primary"
                :loading="acting"
                @click="runAction(asDocument(scope.row), 'submit')"
              >
                提交审核
              </el-button>
              <template v-if="actionFor(asDocument(scope.row)) === 'approve'">
                <el-button
                  link
                  type="success"
                  :loading="acting"
                  @click="runAction(asDocument(scope.row), 'approve')"
                >
                  通过
                </el-button>
                <el-button
                  link
                  type="danger"
                  :loading="acting"
                  @click="runAction(asDocument(scope.row), 'reject')"
                >
                  驳回
                </el-button>
              </template>
              <el-button link type="danger" @click="removeDocument(asDocument(scope.row))">删除</el-button>
            </template>
          </el-table-column>

          <template #empty>
            <el-empty description="还没有资料，先上传一份吧" :image-size="88" />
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

    <KbUploadDialog
      v-model:visible="uploadVisible"
      :kb-type="props.kbType"
      @uploaded="onUploaded"
    />

    <KbDetailDrawer
      v-model:visible="detailVisible"
      :document-id="detailId"
      :kb-type="props.kbType"
      :refresh-token="detailRefreshToken"
      @action="onDetailAction"
      @changed="onDetailChanged"
    />

    <KbIndexDrawer v-model:visible="indexVisible" :kb-type="props.kbType" />

    <KbSearchTestDrawer v-model:visible="searchVisible" :kb-type="props.kbType" />

    <KbSettingsDrawer v-model:visible="settingsVisible" :kb-type="props.kbType" />

    <el-dialog
      v-model="reviewVisible"
      title="驳回资料"
      width="520px"
      :close-on-click-modal="false"
    >
      <el-alert
        v-if="reviewError"
        class="kb__alert"
        type="error"
        :title="reviewError"
        show-icon
        :closable="false"
      />
      <el-form label-position="top">
        <el-form-item label="审核意见（必填）">
          <el-input
            v-model="reviewComment"
            type="textarea"
            :rows="4"
            placeholder="说明驳回原因，便于运营修改后重新提交"
            maxlength="500"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="danger" :loading="reviewing" @click="confirmReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.kb__alert {
  width: 100%;
}

.kb__task {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-3);
  padding: var(--app-space-4) var(--app-space-5);
}

.kb__task-head {
  display: flex;
  align-items: center;
  gap: var(--app-space-3);
  flex-wrap: wrap;
  font-size: var(--app-fs-sm);
  color: var(--app-text-muted);
}

.kb__dot {
  color: var(--app-accent);
}

.kb__task-stage {
  font-weight: 600;
  color: var(--app-text-strong);
}

.kb__overview {
  display: flex;
  align-items: center;
  gap: var(--app-space-8);
  flex-wrap: wrap;
  padding: var(--app-space-4) var(--app-space-5);
}

.kb__overview-item {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-1);
  min-width: 0;
}

.kb__overview-label {
  font-size: var(--app-fs-2xs);
  color: var(--app-text-faint);
}

.kb__overview-value {
  font-size: var(--app-fs-md);
  font-weight: 600;
  color: var(--app-text-strong);
  font-variant-numeric: tabular-nums;
}

.kb__task-percent {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.kb__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--app-space-3);
  padding: var(--app-space-6);
}

.kb__review {
  font-size: var(--app-fs-xs);
  color: var(--app-text-muted);
  cursor: default;
}
</style>
