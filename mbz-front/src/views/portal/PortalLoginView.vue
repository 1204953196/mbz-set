<template>
  <div class="sign-in">
    <section class="sign-card">
      <div class="illustration" aria-hidden="true"></div>
      <form class="portal-sign__form" @submit.prevent="handleSubmit">
        <h1>欢迎回来</h1>
        <p class="hint">使用码帮主学院账号登录，{{ destination }}</p>
        <label for="phone">手机号</label>
        <div class="field">
          <Iphone />
          <input id="phone" class="portal-sign__input" v-model.trim="mobile" type="tel" inputmode="tel"
            placeholder="请输入手机号" autocomplete="username" :disabled="submitting" />
        </div>
        <label for="password">密码</label>
        <div class="field">
          <Lock />
          <input id="password" class="portal-sign__input" v-model="password" :type="visible ? 'text' : 'password'"
            placeholder="请输入密码" autocomplete="current-password" :disabled="submitting" />
          <button class="icon-button" type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible">
            <Hide v-if="visible" /><View v-else />
          </button>
        </div>
        <p role="alert" class="error">{{ error }}</p>
        <button class="action submit" type="submit" :disabled="submitting">{{ submitting ? "正在登录…" : "登录" }}</button>
        <router-link class="text-link back" to="/"><Back /> 返回首页</router-link>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Back, Hide, Iphone, Lock, View } from "@element-plus/icons-vue";
import { fetchMemberInfo, loginWithMobile, MbzEduAuthError } from "@/api/mbzEdu";
import { appNavItems } from "@/config/navigation";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import { maskMobile } from "@/utils/privacy";
import { resolveAccountName } from "@/utils/portalSession";
import { closeConsultPanel } from "@/components/portal/consultPanel";

const router = useRouter();
const route = useRoute();
const portal = usePortalStore();
const session = useSessionStore();
const mobile = ref("");
const password = ref("");
const visible = ref(false);
const submitting = ref(false);
const error = ref("");

const target = computed(() => {
  const raw = route.query.redirect;
  return typeof raw === "string" && appNavItems.some(item => item.path === raw.split(/[?#]/)[0]) ? raw : "/home";
});
const destination = computed(() => target.value === "/home" ? "继续学习" :
  "前往" + appNavItems.find(item => item.path === target.value.split(/[?#]/)[0])?.label);

async function handleSubmit() {
  if (submitting.value) return;
  const account = mobile.value.trim();
  if (!account || !password.value) {
    error.value = "请输入手机号与密码";
    return;
  }
  error.value = "";
  submitting.value = true;
  try {
    const token = await loginWithMobile(account, password.value);
    const profile = await fetchMemberInfo(token);
    if (route.path !== "/login") return;
    closeConsultPanel();
    portal.login(maskMobile(resolveAccountName(profile?.nickname, account)), token);
    if (profile?.id) session.setStudentId(profile.id);
    await router.replace(target.value);
  } catch (reason) {
    error.value = reason instanceof MbzEduAuthError ? reason.message : "暂时无法登录，请检查网络后重试";
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.sign-in { min-height: calc(100dvh - var(--nav-height) - 90px); display: grid; place-items: center; padding: 44px 5%; background: var(--surface-2); }
.sign-card { width: min(980px, 100%); background: white; display: grid; grid-template-columns: 1.1fr 1fr; overflow: hidden; border-radius: 22px; box-shadow: 0 10px 52px #1833470e; }
.illustration { background: #d8f7ef url('/images/study/hero.webp') 86% bottom / auto 100% no-repeat; }
form { padding: 58px clamp(32px, 5vw, 64px) 42px; display: flex; flex-direction: column; }
h1 { font-size: 30px; }
.hint { color: var(--ink-3); margin: 10px 0 12px; font-size: 14px; }
label { margin: 22px 0 8px; font-size: 14px; font-weight: 600; }
.field { display: flex; align-items: center; padding: 0 8px 0 14px; border: 1px solid var(--border); border-radius: 11px; color: var(--ink-3); }
.field:focus-within { border-color: var(--brand); box-shadow: var(--focus-ring); }
.field > svg { width: 20px; }
input { font-size: 16px; min-width: 0; height: 48px; padding: 0 10px; flex: 1; outline: none; background: none; border: 0; color: var(--ink); }
.error { min-height: 36px; padding-top: 6px; color: var(--red-ink); font-size: 13px; }
.submit { height: 48px; font-size: 16px; }
.back { margin-top: 24px; color: var(--ink-3); font-weight: 400; }
@media (max-width: 840px) {
  .sign-in { padding: 24px 16px; }
  .sign-card { grid-template-columns: minmax(0,1fr); max-width: 456px; }
  .illustration { height: 154px; background-position: right bottom; }
  form { padding: 24px; }
  h1 { font-size: 25px; }
}
</style>
