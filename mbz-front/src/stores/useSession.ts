import { defineStore } from "pinia";
import { ref, watch } from "vue";
import { usePortalStore } from "./portal";
import { fetchMemberInfo } from "@/api/mbzEdu";

/** ID 只能来自登录资料，账号名和示例学员均不能作为查询身份。 */
export const useSessionStore = defineStore("session", () => {
  const portal = usePortalStore();
  const studentId = ref("");
  const conversationId = ref("");
  let revision = 0;
  let pending: Promise<string> | undefined;

  watch([() => portal.token, () => portal.account], () => {
    revision++;
    studentId.value = conversationId.value = "";
    pending = undefined;
  }, { flush: "sync" });

  function setStudentId(value: string) {
    if (studentId.value !== value) conversationId.value = "";
    studentId.value = value;
  }
  function setConversationId(value: string) {
    conversationId.value = value;
  }
  async function ensureStudent(): Promise<string> {
    if (studentId.value) return studentId.value;
    if (!portal.token) throw new Error("请重新登录以读取学习记录");
    const current = revision;
    pending ??= fetchMemberInfo(portal.token).then(profile => {
      if (current !== revision || !profile?.id) throw new Error("暂时无法读取学员信息");
      setStudentId(profile.id);
      return profile.id;
    }).finally(() => {
      if (current === revision) pending = undefined;
    });
    return pending;
  }
  return { studentId, conversationId, setStudentId, setConversationId, ensureStudent };
});

export default useSessionStore;
