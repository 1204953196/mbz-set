<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, User } from '@element-plus/icons-vue'
import { loginAdmin } from '@/api/admin'
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from '@/constants/adminAccount'

/**
 * 管理后台登录页：未登录时的首页。
 *
 * 账号密码由后端校验（PBKDF2 口令哈希，账号在 admin_users 表里），
 * 登录成功后写入会话并进入管理界面。
 */
const router = useRouter()
const route = useRoute()

const form = reactive({ username: DEFAULT_ADMIN_USERNAME, password: '' })
const loading = ref(false)
const errorMessage = ref('')

async function submit() {
  if (loading.value) return
  errorMessage.value = ''

  if (!form.username.trim() || !form.password) {
    errorMessage.value = '请输入账号和密码'
    return
  }

  loading.value = true
  try {
    await loginAdmin({ username: form.username, password: form.password })
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin'
    await router.replace(redirect)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login">
    <section class="login__card ui-panel">
      <header class="login__head">
        <span class="ui-page-eyebrow">码帮智 · 管理后台</span>
        <h1 class="ui-page-title">登录管理后台</h1>
        <p class="ui-page-desc">使用管理员账号登录，登录后进入管理界面。</p>
        <p class="login__hint">
          默认账号 {{ DEFAULT_ADMIN_USERNAME }}，默认密码 {{ DEFAULT_ADMIN_PASSWORD }}
        </p>
      </header>

      <el-form class="login__form" label-position="top" @submit.prevent="submit">
        <el-form-item label="账号">
          <el-input
            v-model="form.username"
            placeholder="请输入账号"
            autocomplete="username"
            :prefix-icon="User"
          />
        </el-form-item>

        <el-form-item label="密码">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="请输入密码"
            autocomplete="current-password"
            :prefix-icon="Lock"
            @keyup.enter="submit"
          />
        </el-form-item>

        <p v-if="errorMessage" class="login__error" role="alert">{{ errorMessage }}</p>

        <el-button
          class="login__submit"
          type="primary"
          native-type="submit"
          :loading="loading"
        >
          登录
        </el-button>
      </el-form>
    </section>
  </div>
</template>

<style scoped>
.login {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--app-space-6) var(--app-space-4);
  overflow-y: auto;
}

.login__card {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-5);
  width: min(420px, 100%);
  padding: var(--app-space-6);
}

.login__head {
  min-width: 0;
}

.login__hint {
  margin: var(--app-space-2) 0 0;
  font-size: var(--app-fs-xs);
  color: var(--app-text-muted);
}

.login__form {
  display: flex;
  flex-direction: column;
}

.login__error {
  margin: 0 0 var(--app-space-3);
  font-size: var(--app-fs-xs);
  color: var(--app-danger-text);
}

.login__submit {
  width: 100%;
}
</style>
