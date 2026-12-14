import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";

import { ApiError, ErrorCode } from "@/api/http";
import { practiceCatalog, type PurchasedCourse } from "@/api/practiceCatalog";
import { usePortalStore } from "@/stores/portal";
import { clearDrafts } from "@/views/practice/answerDraft";
import demo from "@/views/practice/demoCatalog.json";

/** 复用平台登录时同步拿到的上游 token，练习和考试不再重复登录。 */
export const usePracticeStore = defineStore("practice", () => {
  const token = ref("");
  const connectedStudent = ref("");
  const connectedCourses = ref<PurchasedCourse[]>([]);
  const portal = usePortalStore();
  // 真实数据模式在练习和考试之间共享，连接失败后仍停留在真实模式。
  const liveRequested = ref(false);
  const demoMode = computed(() =>
    import.meta.env.DEV && portal.account === "admin" && !liveRequested.value && !portal.token
  );
  const studentId = computed(() => demoMode.value ? demo.studentId : connectedStudent.value);
  const courses = computed(() => demoMode.value ? [demo.course] : connectedCourses.value);
  let revision = 0;

  function disconnect(): void {
    clearDrafts();
    revision++;
    token.value = "";
    connectedStudent.value = "";
    connectedCourses.value = [];
  }

  /** 使用门户登录时保存的上游 token，不再要求用户二次登录或粘贴 token。 */
  async function connect(value = portal.token): Promise<void> {
    if (!value.trim()) throw new ApiError(ErrorCode.UNAUTHORIZED, "登录会话缺失，请重新登录平台", "");
    const current = ++revision;
    const [student, purchased] = await Promise.all([
      practiceCatalog.session(value), practiceCatalog.courses(value)
    ]);
    if (current !== revision || !portal.isLoggedIn) return;
    if (connectedStudent.value && connectedStudent.value !== student) clearDrafts();
    token.value = value;
    connectedStudent.value = student;
    connectedCourses.value = purchased;
  }

  function requestLiveCourses(): void {
    liveRequested.value = true;
  }

  watch(() => portal.account, () => {
    disconnect();
    liveRequested.value = false;
  }, { flush: "sync" });
  watch(() => portal.token, () => {
    disconnect();
  }, { flush: "sync" });
  return { token, studentId, courses, demoMode, connect, disconnect, requestLiveCourses };
});

export default usePracticeStore;
