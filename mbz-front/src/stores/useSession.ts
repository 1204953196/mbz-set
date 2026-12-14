/**
 * 跨域共享会话状态（组长维护）。
 * 只放真正的跨域共享量：当前 studentId 与对话会话 id。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

import { readSessionStudentId, writeSessionStudentId } from "@/utils/portalSession";

export const useSessionStore = defineStore("session", () => {
  /**
   * 当前登录学生 id（外部透传 ID，字符串）。
   * 未登录时为空串，由登录流程写入真实学号，不预设任何占位学员。
   * 初值从 sessionStorage 恢复：刷新页面后答疑/学情等页面仍能拿到当前学员。
   */
  const studentId = ref<string>(readSessionStudentId());

  /** 对话会话 id（自建 ID，conv_ 前缀） */
  const conversationId = ref<string>("");

  function setStudentId(value: string): void {
    studentId.value = value;
    writeSessionStudentId(value);
  }

  function setConversationId(value: string): void {
    conversationId.value = value;
  }

  return { studentId, conversationId, setStudentId, setConversationId };
});

export default useSessionStore;
