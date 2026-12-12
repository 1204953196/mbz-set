import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";

import { practiceCatalog, type PurchasedCourse } from "@/api/practiceCatalog";
import { usePortalStore } from "@/stores/portal";
import demo from "@/views/practice/demoCatalog.json";

/** 仅在本次工作台会话中保存课程 token，两个页面共享同一连接。 */
export const usePracticeStore = defineStore("practice", () => {
  const token = ref("");
  const connectedStudent = ref("");
  const connectedCourses = ref<PurchasedCourse[]>([]);
  const portal = usePortalStore();
  // 真实数据模式在练习和考试之间共享，连接失败后仍停留在真实模式。
  const liveRequested = ref(false);
  const demoMode = computed(() => import.meta.env.DEV && portal.account === "admin" && !liveRequested.value && !token.value);
  const studentId = computed(() => demoMode.value ? demo.studentId : connectedStudent.value);
  const courses = computed(() => demoMode.value ? [demo.course] : connectedCourses.value);
  let revision = 0;

  function disconnect(): void {
    revision++;
    token.value = "";
    connectedStudent.value = "";
    connectedCourses.value = [];
  }

  async function connect(value: string): Promise<void> {
    const current = ++revision;
    const [student, purchased] = await Promise.all([
      practiceCatalog.session(value), practiceCatalog.courses(value)
    ]);
    if (current !== revision || !portal.isLoggedIn) return;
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
  return { token, studentId, courses, demoMode, connect, disconnect, requestLiveCourses };
});

export default usePracticeStore;
