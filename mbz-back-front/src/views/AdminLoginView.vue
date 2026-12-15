<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Hide, Lock, User, View } from '@element-plus/icons-vue'
import { loginAdmin } from '@/api/admin'
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from '@/constants/adminAccount'

/**
 * 管理后台登录页：未登录时的首页。
 *
 * 账号密码由后端校验（PBKDF2 口令哈希，账号在 admin_users 表里），
 * 登录成功后写入会话并进入管理界面。
 * 版式参考门户端登录页（左侧插画、右侧表单的卡片）。
 */
const router = useRouter()
const route = useRoute()

const form = reactive({ username: DEFAULT_ADMIN_USERNAME, password: '' })
const loading = ref(false)
const errorMessage = ref('')
const showPassword = ref(false)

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
    <section class="login__card">
      <div class="login__art" aria-hidden="true">
        <div class="login__art-brand">
          <img src="/mark.svg" width="34" height="34" alt="" />
          <span>码帮智</span>
        </div>
        <h2>管理后台</h2>
        <p>资料库 · 会话 · 账号<br />一处集中管理</p>
      </div>

      <form class="login__form" @submit.prevent="submit">
        <h1>登录管理后台</h1>
        <p class="login__hint">使用管理员账号登录，登录后进入管理界面。</p>

        <label for="admin-username">账号</label>
        <div class="login__field">
          <User />
          <input
            id="admin-username"
            v-model.trim="form.username"
            type="text"
            placeholder="请输入账号"
            autocomplete="username"
            :disabled="loading"
          />
        </div>

        <label for="admin-password">密码</label>
        <div class="login__field">
          <Lock />
          <input
            id="admin-password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="请输入密码"
            autocomplete="current-password"
            :disabled="loading"
          />
          <button
            type="button"
            class="login__eye"
            :aria-label="showPassword ? '隐藏密码' : '显示密码'"
            @click="showPassword = !showPassword"
          >
            <Hide v-if="showPassword" />
            <View v-else />
          </button>
        </div>

        <p class="login__error" role="alert">{{ errorMessage }}</p>

        <button class="login__submit" type="submit" :disabled="loading">
          {{ loading ? '正在登录…' : '登录' }}
        </button>

        <p class="login__default">
          本地开发默认账号 <code>{{ DEFAULT_ADMIN_USERNAME }}</code>，密码
          <code>{{ DEFAULT_ADMIN_PASSWORD }}</code>；生产部署请改用环境变量设置的口令。
        </p>
      </form>
    </section>
  </div>
</template>

<style scoped>
.login {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  padding: 32px clamp(16px, 4vw, 48px);
  overflow-y: auto;
  background: var(--app-bg);
}

.login__card {
  width: min(940px, 100%);
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  overflow: hidden;
  border: 1px solid var(--app-border-subtle);
  border-radius: 20px;
  background: var(--app-surface-1);
  box-shadow: 0 10px 52px rgba(24, 51, 71, 0.06);
}

.login__art {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 470px;
  padding: 36px 32px;
  background: #d8f7ef url('/images/study/hero.webp') 84% bottom / auto 88% no-repeat;
}

/* 左侧给文案留一层同色渐变，避免插画抢占标题与说明的对比度 */
.login__art::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    #d8f7ef 0%,
    rgba(216, 247, 239, 0.94) 30%,
    rgba(216, 247, 239, 0) 64%
  );
  pointer-events: none;
}

.login__art-brand,
.login__art h2,
.login__art p {
  position: relative;
  z-index: 1;
}

.login__art-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--app-text-strong);
}

.login__art h2 {
  max-width: 10em;
  margin: 26px 0 10px;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--app-text-strong);
}

.login__art p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--app-text-muted);
}

.login__form {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 46px clamp(28px, 4vw, 52px) 32px;
}

.login__form h1 {
  font-size: 27px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--app-text-strong);
}

.login__hint {
  margin: 8px 0 4px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--app-text-muted);
}

.login__form label {
  margin: 18px 0 7px;
  font-size: 13px;
  font-weight: 600;
  color: var(--app-text);
}

.login__field {
  display: flex;
  align-items: center;
  padding: 0 8px 0 13px;
  border: 1px solid var(--app-border);
  border-radius: 11px;
  color: var(--app-text-faint);
  transition: border-color var(--app-duration-fast) var(--app-ease),
    box-shadow var(--app-duration-fast) var(--app-ease);
}

.login__field:focus-within {
  border-color: var(--app-accent);
  box-shadow: var(--app-focus-ring);
}

.login__field > svg {
  width: 19px;
  height: 19px;
  flex-shrink: 0;
}

.login__field input {
  flex: 1;
  min-width: 0;
  height: 46px;
  padding: 0 9px;
  border: 0;
  outline: none;
  background: none;
  font-size: 15px;
  color: var(--app-text-strong);
}

.login__field input::placeholder {
  color: var(--app-text-faint);
}

.login__eye {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--app-text-faint);
  cursor: pointer;
}

.login__eye:hover {
  background: var(--app-surface-2);
  color: var(--app-text);
}

.login__eye svg {
  width: 17px;
  height: 17px;
}

.login__error {
  min-height: 34px;
  padding-top: 6px;
  margin: 0;
  font-size: 13px;
  color: var(--app-danger-text);
}

.login__submit {
  height: 46px;
  border: none;
  border-radius: 10px;
  background: var(--app-accent);
  color: var(--app-text-on-accent);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--app-duration-fast) var(--app-ease),
    box-shadow var(--app-duration-fast) var(--app-ease);
}

.login__submit:hover {
  background: var(--app-accent-hover);
}

.login__submit:focus-visible {
  outline: none;
  box-shadow: var(--app-focus-ring);
}

.login__submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.login__default {
  margin: 16px 0 0;
  font-size: var(--app-fs-xs);
  line-height: 1.7;
  color: var(--app-text-faint);
}

.login__default code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--app-surface-2);
  color: var(--app-text-muted);
}

@media (max-width: 840px) {
  .login {
    padding: 24px 16px;
  }

  .login__card {
    grid-template-columns: minmax(0, 1fr);
    max-width: 460px;
  }

  .login__art {
    min-height: 164px;
    padding: 22px 24px;
    background-position: right bottom;
    background-size: auto 86%;
  }

  .login__art h2 {
    margin: 14px 0 6px;
    font-size: 23px;
  }

  .login__form {
    padding: 24px;
  }

  .login__form h1 {
    font-size: 23px;
  }
}

@media (max-width: 480px) {
  .login__art p {
    display: none;
  }
}
</style>
