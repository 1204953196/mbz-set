<script setup lang="ts">
import { ref, watch } from 'vue'
import { searchTestKb } from '@/api/kb'
import { fetchKbSettings } from '@/api/kb'
import type { KbSearchTestResult, KbType } from '@/types/admin'

/**
 * 兜底初值：仅用于「还没读到线上配置」的瞬间。
 * 真正的阈值 / topK 以接口返回为准（各库默认值不同，助教库是 0.45），
 * 所以读失败时必须提示，不能拿兜底值当线上口径去检索。
 */
const FALLBACK_TOP_K = 5
const FALLBACK_THRESHOLD = 0.35

const props = defineProps<{
  /** 抽屉可见性。 */
  visible: boolean
  /** 所属知识库。 */
  kbType: KbType
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
}>()

const query = ref('')
const topK = ref(FALLBACK_TOP_K)
const threshold = ref(FALLBACK_THRESHOLD)
const loading = ref(false)
const errorMessage = ref('')
const result = ref<KbSearchTestResult | null>(null)
const configLoaded = ref(false)

function onVisibleChange(value: boolean) {
  emit('update:visible', value)
}

/** 打开时用当前检索配置预填，方便对照线上参数。 */
async function loadDefaults() {
  try {
    const settings = await fetchKbSettings(props.kbType)
    topK.value = settings.topK
    threshold.value = settings.threshold
    configLoaded.value = true
  } catch (error) {
    // 读不到线上配置时不能拿兜底值冒充线上口径：明说，并要求先修好再检索。
    configLoaded.value = false
    errorMessage.value =
      error instanceof Error
        ? `读取线上检索配置失败，当前阈值 ${threshold.value} 只是占位值，不代表线上口径：${error.message}`
        : '读取线上检索配置失败，当前阈值只是占位值，不代表线上口径'
  }
}

async function run() {
  if (loading.value) return
  const text = query.value.trim()
  if (!text) {
    errorMessage.value = '请输入要检索的问题'
    return
  }
  if (!configLoaded.value) {
    errorMessage.value = '尚未读到线上检索配置，请先重试打开抽屉'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    result.value = await searchTestKb({
      kbType: props.kbType,
      query: text,
      topK: topK.value,
      threshold: threshold.value,
    })
  } catch (error) {
    result.value = null
    errorMessage.value = error instanceof Error ? error.message : '检索测试失败'
  } finally {
    loading.value = false
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return
    errorMessage.value = ''
    result.value = null
    void loadDefaults()
  },
)
</script>

<template>
  <el-drawer
    :model-value="visible"
    title="检索测试"
    size="720px"
    @update:model-value="onVisibleChange"
  >
    <div class="search">
      <p class="ui-muted search__hint">
        只做向量检索，不调用大模型；低于阈值的片段会被标为「未过阈值」。
      </p>

      <el-form label-position="top">
        <el-form-item label="问题">
          <el-input
            v-model="query"
            type="textarea"
            :rows="3"
            placeholder="例如：课程包含哪些章节？"
            maxlength="500"
          />
        </el-form-item>

        <div class="search__params">
          <el-form-item label="返回条数 topK">
            <el-input-number v-model="topK" :min="1" :max="20" :step="1" controls-position="right" />
          </el-form-item>
          <el-form-item label="相似度阈值">
            <el-input-number
              v-model="threshold"
              :min="0"
              :max="1"
              :step="0.05"
              :precision="2"
              controls-position="right"
            />
          </el-form-item>
          <el-form-item label=" ">
            <el-button type="primary" :loading="loading" :disabled="!configLoaded" @click="run">
              开始检索
            </el-button>
          </el-form-item>
        </div>
      </el-form>

      <el-alert
        v-if="errorMessage"
        class="search__alert"
        type="error"
        :title="errorMessage"
        show-icon
        :closable="false"
      />

      <template v-if="result">
        <div class="search__summary">
          命中 {{ result.hits.length }} 条 · 生效版本 v{{ result.activeVersionNo ?? '—' }} ·
          阈值 {{ result.threshold }} · topK {{ result.topK }}
        </div>

        <el-empty
          v-if="!result.hits.length"
          description="没有命中任何片段，线上会走固定兜底话术"
          :image-size="80"
        />

        <article v-for="hit in result.hits" :key="hit.chunkId" class="search__hit">
          <header class="search__hit-head">
            <span class="search__hit-title">{{ hit.title || '未命名资料' }}</span>
            <el-tag :type="hit.passed ? 'success' : 'info'" effect="light" size="small">
              {{ hit.passed ? '过阈值' : '未过阈值' }}
            </el-tag>
            <span class="search__hit-score">分数 {{ hit.score }}</span>
          </header>
          <div class="search__hit-meta">
            <span>{{ hit.headingPath || '未归属标题' }}</span>
            <span>页码 {{ hit.pageNo ?? '—' }}</span>
          </div>
          <p class="search__hit-text">{{ hit.text }}</p>
        </article>
      </template>
    </div>
  </el-drawer>
</template>

<style scoped>
.search {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-4);
  min-width: 0;
}

.search__hint {
  margin: 0;
}

.search__params {
  display: flex;
  align-items: flex-start;
  gap: var(--app-space-4);
  flex-wrap: wrap;
}

.search__params :deep(.el-form-item) {
  margin-bottom: var(--app-space-3);
}

.search__alert {
  width: 100%;
}

.search__summary {
  font-size: var(--app-fs-sm);
  color: var(--app-text-muted);
  font-variant-numeric: tabular-nums;
}

.search__hit {
  padding: var(--app-space-4);
  border: 1px solid var(--app-border-subtle);
  border-radius: var(--app-radius-lg);
  background: var(--app-surface-2);
}

.search__hit-head {
  display: flex;
  align-items: center;
  gap: var(--app-space-2);
  flex-wrap: wrap;
}

.search__hit-title {
  font-size: var(--app-fs-sm);
  font-weight: 600;
  color: var(--app-text-strong);
}

.search__hit-score {
  margin-left: auto;
  font-size: var(--app-fs-xs);
  color: var(--app-text-muted);
  font-variant-numeric: tabular-nums;
}

.search__hit-meta {
  display: flex;
  gap: var(--app-space-4);
  margin-top: 6px;
  font-size: var(--app-fs-xs);
  color: var(--app-text-faint);
}

.search__hit-text {
  margin-top: var(--app-space-3);
  font-size: var(--app-fs-sm);
  line-height: var(--app-lh-normal);
  color: var(--app-text);
  white-space: pre-wrap;
}
</style>
