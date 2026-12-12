<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { fetchKbChunks, fetchKbDocument, updateKbChunk, updateKbDocument } from '@/api/kb'
import { documentStatusMeta } from '@/constants/kbStatus'
import { can } from '@/constants/permissions'
import { getAdminPermissions } from '@/utils/adminToken'
import { formatDateTime, formatFileSize } from '@/utils/format'
import type { KbChunk, KbDocument, KbType } from '@/types/admin'

const props = defineProps<{
  /** 抽屉可见性。 */
  visible: boolean
  /** 当前查看的资料 ID。 */
  documentId: string | null
  /** 所属知识库。 */
  kbType: KbType
  /** 外部动作完成后自增，触发详情与切片重新加载。 */
  refreshToken: number
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
  (event: 'action', value: 'submit' | 'approve' | 'reject' | 'withdraw'): void
  (event: 'changed'): void
}>()

const detail = ref<KbDocument | null>(null)
const detailLoading = ref(false)
const detailError = ref('')

const chunks = ref<KbChunk[]>([])
const chunkTotal = ref(0)
const chunkPage = ref(1)
const chunkPageSize = ref(10)
const chunkLoading = ref(false)
const chunkError = ref('')

/** 切片编辑弹窗。 */
const chunkEditVisible = ref(false)
const chunkEditTarget = ref<KbChunk | null>(null)
const chunkEditText = ref('')
const chunkEditError = ref('')
const chunkSaving = ref(false)

/** 当前登录管理员的权限键；真正拦截在后端，这里只控制入口可见性。 */
const granted = ref<string[]>([])

const statusMeta = computed(() => documentStatusMeta(detail.value?.status ?? ''))
/** 已切块 / 已驳回的资料可以提交审核。 */
const canSubmit = computed(() => {
  const status = detail.value?.status
  return status === 'chunked' || status === 'rejected'
})
/** 待审核的资料可以给出审核结论，也可撤回。 */
const canReview = computed(() => detail.value?.status === 'pending_review')
/** 只有已切块 / 已驳回的资料能改切片（与后端一致）。 */
const canEditChunk = computed(() => {
  const status = detail.value?.status
  return status === 'chunked' || status === 'rejected'
})
/** 已发布可停用、已停用可重新启用。 */
const canToggleDocument = computed(() => {
  const status = detail.value?.status
  return status === 'published' || status === 'disabled'
})
/** 切片编辑需要切片管理权限。 */
const hasChunkPermission = computed(() => can({ permissions: granted.value }, 'kb.chunks'))
/** 助教库展示溯源预览（sources 长什么样）。 */
const showSourcePreview = computed(() => props.kbType === 'teaching')

function onVisibleChange(value: boolean) {
  emit('update:visible', value)
}

async function loadDetail() {
  if (!props.documentId) return
  detailLoading.value = true
  detailError.value = ''
  try {
    detail.value = await fetchKbDocument(props.documentId)
  } catch (error) {
    detail.value = null
    detailError.value = error instanceof Error ? error.message : '资料详情加载失败'
  } finally {
    detailLoading.value = false
  }
}

async function loadChunks() {
  if (!props.documentId) return
  chunkLoading.value = true
  chunkError.value = ''
  try {
    const result = await fetchKbChunks(props.documentId, chunkPage.value, chunkPageSize.value)
    chunks.value = result.items
    chunkTotal.value = result.total
  } catch (error) {
    chunks.value = []
    chunkTotal.value = 0
    chunkError.value = error instanceof Error ? error.message : '切片加载失败'
  } finally {
    chunkLoading.value = false
  }
}

function onChunkPageChange(value: number) {
  chunkPage.value = value
  void loadChunks()
}

function onChunkSizeChange(value: number) {
  chunkPageSize.value = value
  chunkPage.value = 1
  void loadChunks()
}

/**
 * el-table 的行类型是 Element Plus 的 DefaultRow（索引签名），
 * 这里在边界上收口成切片契约类型，页面里不再出现弱类型行。
 */
function asChunk(row: unknown): KbChunk {
  return row as KbChunk
}

/** 打开切片编辑弹窗：正文预填，改完保存会触发重新提审。 */
function openChunkEditor(row: KbChunk) {
  chunkEditTarget.value = row
  chunkEditText.value = row.text
  chunkEditError.value = ''
  chunkEditVisible.value = true
}

async function saveChunk() {
  const target = chunkEditTarget.value
  if (!target) return
  const text = chunkEditText.value.trim()
  if (!text) {
    chunkEditError.value = '切片正文不能为空'
    return
  }
  chunkSaving.value = true
  chunkEditError.value = ''
  try {
    await updateKbChunk(target.chunkId, { text })
    ElMessage.success('切片已保存，资料需重新提交审核后才会重建索引')
    chunkEditVisible.value = false
    await loadDetail()
    await loadChunks()
    emit('changed')
  } catch (error) {
    chunkEditError.value = error instanceof Error ? error.message : '切片保存失败'
  } finally {
    chunkSaving.value = false
  }
}

/** 启用 / 禁用单条切片：禁用后不参与索引。 */
async function toggleChunk(row: KbChunk) {
  try {
    await updateKbChunk(row.chunkId, { isEnabled: !row.isEnabled })
    ElMessage.success(row.isEnabled ? '已禁用该切片' : '已启用该切片')
    await loadDetail()
    await loadChunks()
    emit('changed')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '切片状态更新失败')
  }
}

/** 停用 / 启用整份资料：停用后不参与检索，索引会重建。 */
async function toggleDocument() {
  const current = detail.value
  if (!current) return
  try {
    await updateKbDocument(current.documentId, { isEnabled: !current.isEnabled })
    ElMessage.success(current.isEnabled ? '资料已停用，正在重建索引' : '资料已启用，正在重建索引')
    await loadDetail()
    emit('changed')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '资料状态更新失败')
  }
}

/** 溯源预览：这条切片被引用时，sources 会长成什么样。 */
function sourcePreview(row: KbChunk): {
  chapterId: string
  title: string
  headingPath: string
  text: string
  score: string
} {
  const chapterId = detail.value?.chapterId || row.documentId
  return {
    chapterId,
    title: detail.value?.title ?? '',
    headingPath: row.headingPath,
    text: row.text,
    score: '检索时按相似度给出',
  }
}

watch(
  () => [props.visible, props.documentId] as const,
  ([visible]) => {
    if (!visible) return
    chunkPage.value = 1
    granted.value = getAdminPermissions()
    void loadDetail()
    void loadChunks()
  },
)

watch(
  () => props.refreshToken,
  () => {
    if (!props.visible) return
    void loadDetail()
    void loadChunks()
  },
)
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="detail ? detail.title : '资料详情'"
    size="760px"
    @update:model-value="onVisibleChange"
  >
    <div class="detail" v-loading="detailLoading">
      <el-alert
        v-if="detailError"
        class="detail__alert"
        type="error"
        :title="detailError"
        show-icon
        :closable="false"
      />

      <template v-if="detail">
        <div class="detail__actions">
          <el-button
            v-if="canSubmit"
            type="primary"
            @click="emit('action', 'submit')"
          >
            提交审核
          </el-button>
          <template v-if="canReview">
            <el-button type="primary" @click="emit('action', 'approve')">通过</el-button>
            <el-button type="danger" plain @click="emit('action', 'reject')">驳回</el-button>
            <el-button plain @click="emit('action', 'withdraw')">撤回</el-button>
          </template>
          <el-button v-if="canToggleDocument" plain @click="toggleDocument">
            {{ detail.isEnabled ? '停用资料' : '启用资料' }}
          </el-button>
          <el-tag v-if="!canSubmit && !canReview" type="info" effect="light" size="small">
            当前状态无可执行的审核动作
          </el-tag>
        </div>

        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="状态">
            <el-tag :type="statusMeta.tag" effect="light" size="small">{{ statusMeta.label }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="文件名">{{ detail.fileName }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ detail.fileExt || '—' }}</el-descriptions-item>
          <el-descriptions-item label="大小">{{ formatFileSize(detail.fileSize) }}</el-descriptions-item>
          <el-descriptions-item label="页数">{{ detail.pageCount }}</el-descriptions-item>
          <el-descriptions-item label="切片数">{{ detail.chunkCount }}</el-descriptions-item>
          <el-descriptions-item label="上传人">{{ detail.createdBy || '—' }}</el-descriptions-item>
          <el-descriptions-item label="上传时间">{{ formatDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="课程 ID">{{ detail.courseId || '未绑定' }}</el-descriptions-item>
          <el-descriptions-item label="章节 ID">{{ detail.chapterId || '未绑定' }}</el-descriptions-item>
          <el-descriptions-item label="审核人">{{ detail.reviewedBy || '未审核' }}</el-descriptions-item>
          <el-descriptions-item label="审核时间">{{ formatDateTime(detail.reviewedAt) }}</el-descriptions-item>
          <el-descriptions-item label="审核意见" :span="2">
            {{ detail.reviewComment || '—' }}
          </el-descriptions-item>
          <el-descriptions-item v-if="detail.errorMessage" label="失败原因" :span="2">
            <span class="detail__failure">{{ detail.errorMessage }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <section class="detail__chunks">
          <div class="ui-section-title">切片正文</div>
          <el-alert
            v-if="chunkError"
            class="detail__alert"
            type="error"
            :title="chunkError"
            show-icon
            :closable="false"
          />
          <el-table
            v-else
            v-loading="chunkLoading"
            :data="chunks"
            size="small"
            empty-text="该资料还没有切片"
          >
            <el-table-column
              v-if="showSourcePreview"
              type="expand"
            >
              <template #default="scope">
                <div class="detail__preview">
                  <div class="ui-section-title">溯源预览（被引用时的 sources）</div>
                  <dl class="detail__preview-list">
                    <dt>chapterId</dt>
                    <dd>{{ sourcePreview(asChunk(scope.row)).chapterId }}</dd>
                    <dt>title</dt>
                    <dd>{{ sourcePreview(asChunk(scope.row)).title }}</dd>
                    <dt>headingPath</dt>
                    <dd>{{ sourcePreview(asChunk(scope.row)).headingPath || '未归属标题' }}</dd>
                    <dt>text</dt>
                    <dd>{{ sourcePreview(asChunk(scope.row)).text }}</dd>
                    <dt>score</dt>
                    <dd>{{ sourcePreview(asChunk(scope.row)).score }}</dd>
                  </dl>
                  <p v-if="!detail.chapterId" class="ui-muted detail__preview-note">
                    该资料未绑定章节，chapterId 由 documentId 派生。
                  </p>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="chunkId" label="切片 ID" min-width="150" show-overflow-tooltip />
            <el-table-column prop="seq" label="序号" width="72" align="right" />
            <el-table-column prop="headingPath" label="标题路径" min-width="160" show-overflow-tooltip />
            <el-table-column label="页码" width="80" align="right">
              <template #default="scope">{{ scope.row.pageNo ?? '—' }}</template>
            </el-table-column>
            <el-table-column label="字数" width="80" align="right">
              <template #default="scope">{{ scope.row.charCount }}</template>
            </el-table-column>
            <el-table-column prop="text" label="正文" min-width="240" show-overflow-tooltip />
            <el-table-column label="状态" width="90" align="center">
              <template #default="scope">
                <el-tag
                  :type="scope.row.isEnabled ? 'success' : 'info'"
                  effect="light"
                  size="small"
                >
                  {{ scope.row.isEnabled ? '启用' : '已禁用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column
              v-if="canEditChunk && hasChunkPermission"
              label="操作"
              width="140"
              align="right"
            >
              <template #default="scope">
                <el-button link type="primary" @click="openChunkEditor(asChunk(scope.row))">
                  编辑
                </el-button>
                <el-button link type="warning" @click="toggleChunk(asChunk(scope.row))">
                  {{ scope.row.isEnabled ? '禁用' : '启用' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="ui-pagination">
            <el-pagination
              :current-page="chunkPage"
              :page-size="chunkPageSize"
              :page-sizes="[10, 20, 50]"
              :total="chunkTotal"
              layout="total, prev, pager, next"
              @current-change="onChunkPageChange"
              @size-change="onChunkSizeChange"
            />
          </div>
        </section>
      </template>
    </div>

    <el-dialog
      v-model="chunkEditVisible"
      title="编辑切片正文"
      width="560px"
      :close-on-click-modal="false"
      append-to-body
    >
      <p class="ui-muted detail__edit-hint">
        改完切片后，资料会退回「已切块」，需要重新提交审核并重建索引才会生效。
      </p>
      <el-input
        v-model="chunkEditText"
        type="textarea"
        :rows="8"
        maxlength="4000"
        show-word-limit
      />
      <el-alert
        v-if="chunkEditError"
        class="detail__alert"
        type="error"
        :title="chunkEditError"
        show-icon
        :closable="false"
      />
      <template #footer>
        <el-button @click="chunkEditVisible = false">取消</el-button>
        <el-button type="primary" :loading="chunkSaving" @click="saveChunk">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-4);
  min-width: 0;
}

.detail__alert {
  width: 100%;
}

.detail__actions {
  display: flex;
  align-items: center;
  gap: var(--app-space-2);
  flex-wrap: wrap;
}

.detail__failure {
  color: var(--app-danger-text);
}

.detail__chunks {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-3);
  margin-top: var(--app-space-2);
}

.detail__edit-hint {
  margin: 0 0 var(--app-space-3);
  font-size: var(--app-fs-sm);
}

.detail__preview {
  padding: var(--app-space-3) var(--app-space-4);
}

.detail__preview-list {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: var(--app-space-1) var(--app-space-3);
  margin: var(--app-space-2) 0 0;
  font-size: var(--app-fs-sm);
}

.detail__preview-list dt {
  color: var(--app-text-faint);
}

.detail__preview-list dd {
  margin: 0;
  color: var(--app-text);
  word-break: break-word;
}

.detail__preview-note {
  margin: var(--app-space-2) 0 0;
  font-size: var(--app-fs-xs);
}
</style>
