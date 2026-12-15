<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  appendConversationMessage,
  deleteConversationMessage,
  fetchConversationMessages,
} from '@/api/conversation'
import { formatDateTime } from '@/utils/format'
import type {
  AssistantType,
  Conversation,
  ConversationMessage,
  ConversationRole,
} from '@/types/admin'

const props = defineProps<{
  visible: boolean
  conversation: Conversation | null
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  changed: []
}>()

const messages = ref<ConversationMessage[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(50)
const loading = ref(false)
const error = ref('')
const acting = ref(false)

const appendVisible = ref(false)
const appendRole = ref<ConversationRole>('assistant')
const appendText = ref('')
const appendError = ref('')

function load() {
  if (!props.conversation) return
  loading.value = true
  error.value = ''
  fetchConversationMessages(
    props.conversation.assistantType,
    props.conversation.conversationId,
    page.value,
    pageSize.value,
  )
    .then((result) => {
      messages.value = result.items
      total.value = result.total
    })
    .catch((err: unknown) => {
      messages.value = []
      total.value = 0
      error.value = err instanceof Error ? err.message : '会话消息加载失败'
    })
    .finally(() => {
      loading.value = false
    })
}

watch(
  () => [props.visible, props.conversation?.conversationId] as const,
  ([open]) => {
    if (open && props.conversation) {
      page.value = 1
      load()
    } else {
      messages.value = []
      error.value = ''
    }
  },
)

async function doAppend() {
  if (!props.conversation || acting.value) return
  if (!appendText.value.trim()) {
    appendError.value = '消息正文不能为空'
    return
  }
  acting.value = true
  appendError.value = ''
  try {
    await appendConversationMessage(
      props.conversation.assistantType,
      props.conversation.conversationId,
      { role: appendRole.value, message: appendText.value.trim() },
    )
    ElMessage.success('消息已追加')
    appendVisible.value = false
    appendText.value = ''
    load()
    emit('changed')
  } catch (err) {
    appendError.value = err instanceof Error ? err.message : '追加消息失败'
  } finally {
    acting.value = false
  }
}

async function removeMessage(message: ConversationMessage) {
  if (acting.value) return
  try {
    await ElMessageBox.confirm('确定删除这条消息吗？此操作不可撤销。', '删除消息', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  acting.value = true
  try {
    await deleteConversationMessage(
      message.assistantType,
      message.messageId,
    )
    ElMessage.success('消息已删除')
    load()
    emit('changed')
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除消息失败'
  } finally {
    acting.value = false
  }
}

function onPageChange(value: number) {
  page.value = value
  load()
}

function openAppend() {
  appendRole.value = 'assistant'
  appendText.value = ''
  appendError.value = ''
  appendVisible.value = true
}

const assistantLabel = (type: AssistantType) => (type === 'sales' ? '营销助手' : '智能助教')
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="conversation ? `会话详情 · ${conversation.conversationId}` : '会话详情'"
    size="560px"
    @update:model-value="emit('update:visible', $event)"
  >
    <template v-if="conversation">
      <div class="conv__detail-meta">
        <el-tag :type="conversation.assistantType === 'sales' ? 'success' : 'primary'" effect="light" size="small">
          {{ assistantLabel(conversation.assistantType) }}
        </el-tag>
        <span class="ui-muted">用户：{{ conversation.userId || '游客' }}</span>
        <span class="ui-muted">{{ conversation.messageCount }} 条消息</span>
        <span class="ui-muted">最近活跃 {{ formatDateTime(conversation.lastActiveAt) }}</span>
      </div>

      <div class="conv__detail-actions">
        <el-button type="primary" size="small" @click="openAppend">追加消息</el-button>
      </div>

      <el-alert v-if="error" type="error" :title="error" show-icon :closable="false" />

      <div v-else v-loading="loading" class="conv__timeline">
        <div v-for="message in messages" :key="message.messageId" class="conv__bubble-row" :class="`conv__bubble-row--${message.role}`">
          <div class="conv__bubble-wrap">
            <div class="conv__bubble-head">
              <el-tag :type="message.role === 'user' ? 'info' : 'success'" effect="plain" size="small">
                {{ message.role === 'user' ? '用户' : '助手' }}
              </el-tag>
              <span class="conv__bubble-time">{{ formatDateTime(message.createdAt) }}</span>
              <el-button link type="danger" size="small" :loading="acting" @click="removeMessage(message)">删除</el-button>
            </div>
            <div class="conv__bubble">
              <div class="conv__bubble-text">{{ message.message }}</div>
            </div>
            <div v-if="message.sources && message.sources.length" class="conv__bubble-sources">
              <el-collapse>
                <el-collapse-item :title="`引用来源（${message.sources.length}）`">
                  <pre>{{ JSON.stringify(message.sources, null, 2) }}</pre>
                </el-collapse-item>
              </el-collapse>
            </div>
          </div>
        </div>
        <el-empty v-if="!loading && !messages.length" description="该会话暂无消息" :image-size="72" />
      </div>

      <div class="conv__detail-pagination">
        <el-pagination
          :current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="onPageChange"
        />
      </div>
    </template>

    <el-dialog
      v-model="appendVisible"
      title="追加消息"
      width="440px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-alert v-if="appendError" type="error" :title="appendError" show-icon :closable="false" />
      <el-form label-width="72px">
        <el-form-item label="角色">
          <el-radio-group v-model="appendRole">
            <el-radio value="user">用户</el-radio>
            <el-radio value="assistant">助手</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="内容">
          <el-input v-model="appendText" type="textarea" :rows="4" maxlength="2000" show-word-limit placeholder="输入消息内容" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="appendVisible = false">取消</el-button>
        <el-button type="primary" :loading="acting" @click="doAppend">确定追加</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<style scoped>
.conv__detail-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
}
.conv__detail-actions {
  margin-bottom: 12px;
}
.conv__timeline {
  min-height: 260px;
}
.conv__bubble-row {
  display: flex;
  margin-bottom: 16px;
}
.conv__bubble-row--user {
  justify-content: flex-end;
}
.conv__bubble-row--assistant {
  justify-content: flex-start;
}
.conv__bubble-wrap {
  display: flex;
  flex-direction: column;
  max-width: 88%;
  min-width: 0;
}
.conv__bubble-row--user .conv__bubble-wrap {
  align-items: flex-end;
}
.conv__bubble-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.conv__bubble-row--user .conv__bubble-head {
  justify-content: flex-end;
}
.conv__bubble {
  padding: 10px 14px;
  border-radius: var(--app-radius-xl);
  border-bottom-left-radius: var(--app-radius-xs);
  background: var(--app-surface-2);
  color: var(--app-text);
}
.conv__bubble-row--user .conv__bubble {
  border-bottom-left-radius: var(--app-radius-xl);
  border-bottom-right-radius: var(--app-radius-xs);
  background: var(--app-accent);
  color: var(--app-text-on-accent);
}
.conv__bubble-time {
  font-size: var(--app-fs-2xs);
  color: var(--app-text-faint);
  white-space: nowrap;
}
.conv__bubble-text {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: var(--app-fs-sm);
  line-height: 1.65;
}
.conv__bubble-sources {
  width: 100%;
  margin-top: 6px;
  font-size: var(--app-fs-xs);
  text-align: left;
}
.conv__bubble-sources :deep(.el-collapse-item__header) {
  height: 34px;
  line-height: 34px;
  background: transparent;
  color: var(--app-text-muted);
}
.conv__bubble-sources pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--app-text-muted);
}
.conv__detail-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
