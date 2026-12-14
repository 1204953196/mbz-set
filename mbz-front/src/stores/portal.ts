/**
 * portal 域 store（组长维护）
 * ------------------------------------------------------------------
 * 只存放门户官网自身的登录态，不承载业务逻辑：
 * - account / isLoggedIn：门户登录态（凭证来自码帮主学院线上账号体系，见 api/mbzEdu.ts）
 * - token：登录后拿到的凭证，供后续调用对方接口时带在 header 上
 *
 * 业务域 store 仍然是 sales / teaching / practice / analytics，
 * 本 store 不替代任何业务域 store。
 *
 * 注：门户官网右下角营销助手有自己的会话状态（在组件内维护），
 * 不放进本 store —— 本 store 只管门户登录态。
 */

import { defineStore } from "pinia";
import { computed, ref } from "vue";

import {
  clearSessionAccount,
  readSessionAccount,
  readSessionToken,
  writeSessionAccount,
  writeSessionToken
} from "@/utils/portalSession";
import { useSessionStore } from "@/stores/useSession";

export const usePortalStore = defineStore("portal", () => {
  /**
   * 当前登录账号（未登录为空串；取对方会员昵称，拿不到时用手机号）。
   * 初值从 sessionStorage 恢复：刷新页面后登录态仍在，
   * 应用内页面的登录守卫才不会把已登录用户弹回登录页。
   */
  const account = ref<string>(readSessionAccount());

  /** 登录凭证（未登录为空串） */
  const token = ref<string>(readSessionToken());

  /**
   * 是否已登录。
   * 与路由守卫同一口径（utils/portalSession.ts 的 isSessionAuthenticated）：
   * 凭证或账号名任一存在即视为已登录。
   */
  const isLoggedIn = computed<boolean>(() => account.value.length > 0 || token.value.length > 0);

  /**
   * 展示用账号名。
   * 旧版本登录曾把「昵称为空」写成空账号名，这类历史会话里只有 token 没有账号名，
   * 直接渲染 portal.account 会显示空白，这里统一兜底。
   */
  const displayName = computed<string>(() => (account.value.length > 0 ? account.value : "已登录"));

  /**
   * 记录登录账号、凭证与学员 ID（校验由登录页调用真实接口完成），并持久化。
   *
   * 答疑 / 学情等业务接口按 studentId 归属数据；登录时必须把真实学员 ID 写进
   * 跨域会话，否则页面虽已登录，请求仍会带空 studentId 被后端判为游客（400）。
   */
  function login(name: string, sessionToken = "", studentId = ""): void {
    account.value = name;
    token.value = sessionToken;
    writeSessionAccount(name);
    writeSessionToken(sessionToken);
    const session = useSessionStore();
    session.setStudentId(studentId);
    // 换账号后不能沿用上一个学员的会话 id
    session.setConversationId("");
  }

  /** 退出登录：清空内存态与 sessionStorage，并清掉跨域会话里的学员身份 */
  function logout(): void {
    account.value = "";
    token.value = "";
    clearSessionAccount();
    const session = useSessionStore();
    session.setStudentId("");
    session.setConversationId("");
  }

  return { account, token, isLoggedIn, displayName, login, logout };
});

export default usePortalStore;
