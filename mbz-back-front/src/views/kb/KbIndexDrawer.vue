<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { activateKbIndex, fetchKbIndexes, rebuildKbIndex } from '@/api/kb'
import { useKbTask } from '@/composables/useKbTask'
import { taskStageLabel, taskStatusMeta } from '@/constants/kbStatus'
import { formatDateTime } from '@/utils/format'
import type { KbIndexVersion, KbType } from '@/types/admin'

const props = defineProps<{
  /** 抽屉可见性。 */
  visible: boolean
  /** 所属知识库。 */
  kbType: KbType
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
}>()

const versions = ref<KbIndexVersion[]>([])
const activeVersionNo = ref<number | null>(null)
const loading = ref(false)
const errorMessage = ref('')
const actingId = ref('')

function onVisibleChange(value: boolean) {
  emit('update:visible', value)
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await fetchKbIndexes(props.kbType)
    versions.value = result.items
    activeVersionNo.value = result.activeVersionNo
  } catch (error) {
    versions.value = []
    activeVersionNo.value = null
    errorMessage.value = error instanceof Error ? error.message : '索引版本加载失败'
  } finally {
    loading.value = false
  }
}

const { task, running: taskRunning, start: startTask } = useKbTask((finished) => {
  void load()
  if (finished.status === 'failed') {
    errorMessage.value = finished.errorMessage || '索引重建失败'
  } else {
    ElMessage.success('索引重建完成')
  }
})

async function rebuild() {
  if (taskRunning.value) return
  errorMessage.value = ''
  try {
    const result = await rebuildKbIndex(props.kbType)
    startTask(result.taskId)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '索引重建失败'
  }
}

/**
 * el-table 的行类型是 Element Plus 的 DefaultRow（索引签名），
 * 这里在边界上收口成索引版本契约类型。
 */
function asVersion(row: unknown): KbIndexVersion {
  return row as KbIndexVersion
}

async function activate(version: KbIndexVersion) {
  if (actingId.value) return
  actingId.value = version.versionId
  errorMessage.value = ''
  try {
    await activateKbIndex(version.versionId)
    ElMessage.success('已切换到版本 v' + version.versionNo)
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '切换版本失败'
  } finally {
    actingId.value = ''
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return
    errorMessage.value = ''
    void load()
  },
)
</script>

<template>
  <el-drawer
    :model-value="visible"
    title="索引版本"
    size="720px"
    @update:model-value="onVisibleChange"
  >
    <div class="versions" v-loading="loading">
      <div class="versions__bar">
        <span class="ui-muted">
          当前生效版本：<b class="versions__active">v{{ activeVersionNo ?? '—' }}</b>
        </span>
        <el-button type="primary" :loading="taskRunning" @click="rebuild">全量重建</el-button>
      </div>

      <el-alert
        v-if="errorMessage"
        class="versions__alert"
        type="error"
        :title="errorMessage"
        show-icon
        :closable="false"
      />

      <div v-if="task" class="versions__task">
        <span class="ui-dot ui-dot--pulse versions__dot" />
        <span>{{ taskStageLabel(task.stage) }}</span>
        <el-tag :type="taskStatusMeta(task.status).tag" effect="light" size="small">
          {{ taskStatusMeta(task.status).label }}
        </el-tag>
        <span class="versions__percent">{{ task.percent }}%</span>
      </div>

      <el-table :data="versions" size="small" empty-text="还没有索引版本">
        <el-table-column label="版本" width="90">
          <template #default="scope">
            <span class="versions__no">v{{ scope.row.versionNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="生效中" width="90">
          <template #default="scope">
            <el-tag v-if="scope.row.isActive" type="success" effect="light" size="small">生效中</el-tag>
            <span v-else class="ui-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="modelName" label="模型" min-width="180" show-overflow-tooltip />
        <el-table-column prop="dim" label="维度" width="80" align="right" />
        <el-table-column prop="chunkCount" label="切片数" width="90" align="right" />
        <el-table-column prop="docCount" label="资料数" width="90" align="right" />
        <el-table-column label="构建耗时" width="110" align="right">
          <template #default="scope">{{ scope.row.buildSeconds }} 秒</template>
        </el-table-column>
        <el-table-column label="构建时间" width="190">
          <template #default="scope">
            <span class="ui-nowrap">{{ formatDateTime(scope.row.builtAt) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="right">
          <template #default="scope">
            <el-button
              v-if="!scope.row.isActive"
              link
              type="primary"
              :loading="actingId === scope.row.versionId"
              @click="activate(asVersion(scope.row))"
            >
              切换到该版本
            </el-button>
            <span v-else class="ui-muted">当前生效</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </el-drawer>
</template>

<style scoped>
.versions {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-4);
  min-width: 0;
}

.versions__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--app-space-3);
  flex-wrap: wrap;
}

.versions__active {
  color: var(--app-text-strong);
}

.versions__alert {
  width: 100%;
}

.versions__task {
  display: flex;
  align-items: center;
  gap: var(--app-space-2);
  padding: var(--app-space-3) var(--app-space-4);
  border: 1px solid var(--app-border-subtle);
  border-radius: var(--app-radius-lg);
  background: var(--app-surface-2);
  font-size: var(--app-fs-sm);
  color: var(--app-text-muted);
}

.versions__dot {
  color: var(--app-accent);
}

.versions__percent {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.versions__no {
  font-family: var(--app-font-mono);
  font-size: var(--app-fs-xs);
  color: var(--app-text-strong);
}
</style>
