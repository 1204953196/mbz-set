<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { fetchKbSettings, saveKbSettings } from '@/api/kb'
import { formatDateTime } from '@/utils/format'
import type { KbType } from '@/types/admin'

const props = defineProps<{
  /** 抽屉可见性。 */
  visible: boolean
  /** 所属知识库。 */
  kbType: KbType
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
}>()

/**
 * 兜底初值：仅用于「还没读到线上配置」的瞬间。
 * 各库默认阈值不同（营销 0.35 / 助教 0.45），读到接口值之前不允许保存，
 * 免得把占位值写进 kb_retrieval_settings。
 */
const FALLBACK_THRESHOLD = 0.35
const FALLBACK_TOP_K = 5
const threshold = ref(FALLBACK_THRESHOLD)
const topK = ref(FALLBACK_TOP_K)
const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const updatedBy = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const configLoaded = ref(false)

function onVisibleChange(value: boolean) {
  emit('update:visible', value)
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const settings = await fetchKbSettings(props.kbType)
    threshold.value = settings.threshold
    topK.value = settings.topK
    updatedBy.value = settings.updatedBy
    updatedAt.value = settings.updatedAt
    configLoaded.value = true
  } catch (error) {
    configLoaded.value = false
    errorMessage.value = error instanceof Error ? error.message : '检索配置加载失败'
  } finally {
    loading.value = false
  }
}

async function save() {
  if (saving.value) return
  saving.value = true
  errorMessage.value = ''
  try {
    const settings = await saveKbSettings(props.kbType, {
      threshold: threshold.value,
      topK: topK.value,
    })
    threshold.value = settings.threshold
    topK.value = settings.topK
    updatedBy.value = settings.updatedBy
    updatedAt.value = settings.updatedAt
    configLoaded.value = true
    ElMessage.success('检索配置已保存并生效')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '保存检索配置失败'
  } finally {
    saving.value = false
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
    title="检索配置"
    size="480px"
    @update:model-value="onVisibleChange"
  >
    <div class="settings" v-loading="loading">
      <p class="ui-muted">
        阈值与 topK 按知识库分别保存，保存后立即对线上检索生效。
      </p>

      <el-alert
        v-if="errorMessage"
        class="settings__alert"
        type="error"
        :title="errorMessage"
        show-icon
        :closable="false"
      />

      <el-form label-position="top">
        <el-form-item label="相似度阈值（0~1）">
          <el-input-number
            v-model="threshold"
            :min="0"
            :max="1"
            :step="0.05"
            :precision="2"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item label="返回条数 topK（1~20）">
          <el-input-number v-model="topK" :min="1" :max="20" :step="1" controls-position="right" />
        </el-form-item>
        <el-form-item label="最近修改">
          <span class="settings__meta">
            {{ updatedBy || '—' }} · {{ formatDateTime(updatedAt) }}
          </span>
        </el-form-item>
      </el-form>

      <el-button type="primary" :loading="saving" :disabled="!configLoaded" @click="save">
        保存并生效
      </el-button>
    </div>
  </el-drawer>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-4);
  min-width: 0;
}

.settings__alert {
  width: 100%;
}

.settings__meta {
  font-size: var(--app-fs-sm);
  color: var(--app-text-muted);
}
</style>
