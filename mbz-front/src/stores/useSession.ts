/**
 * 跨域共享会话状态（组长维护）。
 * 只放真正的跨域共享量：当前 studentId 与对话会话 id。
 */

import { defineStore } from "pinia";
import { ref } from "vue";

export const useSessionStore = defineStore("session", () => {
  /** 当前登录学生 id（外部透传 ID，字符串） */
  const studentId = ref<string>("stu_1001");

  /** 对话会话 id（自建 ID，conv_ 前缀） */
  const conversationId = ref<string>("");

  function setStudentId(value: string): void {
    studentId.value = value;
  }

  function setConversationId(value: string): void {
    conversationId.value = value;
  }

  return { studentId, conversationId, setStudentId, setConversationId };
});

export default useSessionStore;
