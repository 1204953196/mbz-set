<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { createConversation } from '@/api/conversation'
import type { AssistantType, ConversationRole, ConversationMessage } from '@/types/admin'

const props = defineProps<{
  visible: boolean
  assistantType: AssistantType
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  created: [message: ConversationMessage]
}>()

const submitting = ref(false)
const error = ref('')

const form = reactive<{
  role: ConversationRole
  message: string
  userId: string
}>({
  role: 'user',
  message: '',
  userId: '',
})

watch(
  () => props.visible,
  (open) => {
    if (open) {
      form.role = 'user'
      form.message = ''
      form.userId = ''
      error.value = ''
    }
  },
)

function close() {
  emit('update:visible', false)
}

async function submit() {
  if (submitting.value) return
  if (!form.message.trim()) {
    error.value = '消息正文不能为空'
    return
  }
  if (form.userId.trim() && !/^[\w-]{1,64}$/.test(form.userId.trim())) {
    error.value = '用户标识只能包含字母、数字、下划线或连字符'
    return
  }
  submitting.value = true
  error.value = ''
  try {
    const created = await createConversation({
      assistantType: props.assistantType,
      role: form.role,
      message: form.message.trim(),
      userId: form.userId.trim() || undefined,
    })
    ElMessage.success('会话已新增')
    emit('created', created)
    close()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '新增会话失败'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="新增会话"
    width="480px"
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', $event)"
  >
    <el-alert v-if="error" type="error" :title="error" show-icon :closable="false" class="conv__dialog-error" />
    <el-form label-width="88px" @submit.prevent="submit">
      <el-form-item label="助手类型">
        <el-tag :type="assistantType === 'sales' ? 'success' : 'primary'" effect="light">
          {{ assistantType === 'sales' ? '营销助手' : '智能助教' }}
        </el-tag>
      </el-form-item>
      <el-form-item label="消息角色">
        <el-radio-group v-model="form.role">
          <el-radio value="user">用户</el-radio>
          <el-radio value="assistant">助手</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="用户标识">
        <el-input
          v-model="form.userId"
          placeholder="可选，如 stu_1001；游客可留空"
          clearable
          maxlength="64"
        />
      </el-form-item>
      <el-form-item label="消息正文">
        <el-input
          v-model="form.message"
          type="textarea"
          :rows="4"
          placeholder="输入首条消息内容"
          maxlength="2000"
          show-word-limit
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">确定新增</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.conv__dialog-error {
  margin-bottom: 12px;
}
</style>
