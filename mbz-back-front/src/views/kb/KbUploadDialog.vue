<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { UploadFilled } from '@element-plus/icons-vue'
import type { UploadFile, UploadInstance, UploadRequestOptions } from 'element-plus'
import { uploadKbDocument } from '@/api/kb'
import { formatFileSize } from '@/utils/format'
import type { KbType, KbUploadResult } from '@/types/admin'

/** 允许上传的资料格式。 */
const ACCEPTED_EXTS = ['pdf', 'md', 'txt']

/** 单文件大小上限：50MB。 */
const MAX_SIZE = 50 * 1024 * 1024

/** el-upload 错误回调的参数类型（库未直接导出，从 onError 签名反推）。 */
type UploadError = Parameters<UploadRequestOptions['onError']>[0]

const props = defineProps<{
  /** 弹窗可见性。 */
  visible: boolean
  /** 目标知识库。 */
  kbType: KbType
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
  (event: 'uploaded', result: KbUploadResult): void
}>()

const uploadRef = ref<UploadInstance | null>(null)
const selected = ref<UploadFile | null>(null)
const title = ref('')
const courseId = ref('')
const chapterId = ref('')
const uploading = ref(false)
const errorMessage = ref('')

const isTeaching = computed(() => props.kbType === 'teaching')
const accept = ACCEPTED_EXTS.map((ext) => '.' + ext).join(',')
const sizeHint = computed(() => {
  const size = selected.value?.size ?? 0
  return size ? formatFileSize(size) : ''
})

function onVisibleChange(value: boolean) {
  emit('update:visible', value)
}

function handleChange(file: UploadFile) {
  // 只有排队中的文件才算「已选中」：上传成功 / 失败后 el-upload 也会回调 on-change。
  selected.value = file.status === 'ready' ? file : null
  errorMessage.value = ''
  if (selected.value && !title.value.trim()) {
    title.value = selected.value.name.replace(/\.[^.]+$/, '')
  }
}

function handleRemove() {
  selected.value = null
}

/** 上传前的本地校验，避免把明显不合规的文件发给后端。 */
function validate(): string {
  const file = selected.value
  if (!file || !file.raw) return '请先选择要上传的资料文件'
  const ext = (file.name.split('.').pop() ?? '').toLowerCase()
  if (!ACCEPTED_EXTS.includes(ext)) return '只支持 pdf / md / txt 格式的资料'
  if ((file.size ?? 0) > MAX_SIZE) return '单个文件不能超过 50MB'
  if (!title.value.trim()) return '请填写资料标题'
  return ''
}

/**
 * el-upload 的自定义请求：multipart 提交，字段名固定。
 *
 * Content-Type 交给浏览器自己带 boundary，http 拦截器会保证不写死。
 */
async function handleRequest(options: UploadRequestOptions) {
  const form = new FormData()
  form.append('file', options.file)
  form.append('kbType', props.kbType)
  form.append('title', title.value.trim())
  // 外部 ID 原样透传，不加工；只有助教库需要绑定课程章节。
  if (isTeaching.value) {
    if (courseId.value.trim()) form.append('courseId', courseId.value.trim())
    if (chapterId.value.trim()) form.append('chapterId', chapterId.value.trim())
  }

  try {
    const result = await uploadKbDocument(form)
    options.onSuccess(result)
    emit('uploaded', result)
    onVisibleChange(false)
  } catch (error) {
    const failure = error instanceof Error ? error : new Error('上传失败，请稍后重试')
    options.onError(failure as UploadError)
    errorMessage.value = failure.message
    selected.value = null
    uploadRef.value?.clearFiles()
  } finally {
    uploading.value = false
  }
}

function submitUpload() {
  if (uploading.value) return
  const message = validate()
  if (message) {
    errorMessage.value = message
    return
  }
  errorMessage.value = ''
  uploading.value = true
  uploadRef.value?.submit()
}

function reset() {
  selected.value = null
  title.value = ''
  courseId.value = ''
  chapterId.value = ''
  errorMessage.value = ''
  uploading.value = false
  uploadRef.value?.clearFiles()
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) reset()
  },
)
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="上传资料"
    width="560px"
    :close-on-click-modal="false"
    @update:model-value="onVisibleChange"
  >
    <div class="upload">
      <el-alert
        v-if="errorMessage"
        class="upload__alert"
        type="error"
        :title="errorMessage"
        show-icon
        :closable="false"
      />

      <el-form label-position="top" @submit.prevent="submitUpload">
        <el-form-item label="资料文件">
          <el-upload
            ref="uploadRef"
            class="upload__control"
            drag
            :auto-upload="false"
            :multiple="false"
            :limit="1"
            :accept="accept"
            :http-request="handleRequest"
            :on-change="handleChange"
            :on-remove="handleRemove"
          >
            <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
            <div class="el-upload__text">拖拽文件到此处，或<em>点击选择</em></div>
            <template #tip>
              <div class="upload__tip">
                支持 pdf / md / txt，单个文件不超过 50MB<span v-if="sizeHint"> · 当前 {{ sizeHint }}</span>
              </div>
            </template>
          </el-upload>
        </el-form-item>

        <el-form-item label="资料标题">
          <el-input v-model="title" placeholder="例如：2026 春季班招生手册" maxlength="120" />
        </el-form-item>

        <template v-if="isTeaching">
          <el-form-item label="课程 ID（可选）">
            <el-input v-model="courseId" placeholder="外部课程 ID，原样透传" />
          </el-form-item>
          <el-form-item label="章节 ID（可选）">
            <el-input v-model="chapterId" placeholder="外部章节 ID，原样透传" />
          </el-form-item>
        </template>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="onVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="uploading" @click="submitUpload">上传</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.upload {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-2);
}

.upload__alert {
  margin-bottom: var(--app-space-4);
}

.upload__control {
  width: 100%;
}

.upload__control :deep(.el-upload-dragger) {
  padding: var(--app-space-6) var(--app-space-4);
  border: 1px dashed var(--app-border-strong);
  border-radius: var(--app-radius-lg);
  background: var(--app-surface-2);
  transition: border-color var(--app-duration-fast) var(--app-ease),
    background-color var(--app-duration-fast) var(--app-ease);
}

.upload__control :deep(.el-upload-dragger:hover) {
  border-color: var(--app-accent);
  background: var(--app-accent-softer);
}

.upload__control :deep(.el-icon--upload) {
  margin-bottom: 10px;
  color: var(--app-accent);
}

.upload__tip {
  font-size: var(--app-fs-xs);
  color: var(--app-text-faint);
  line-height: 1.6;
}
</style>
