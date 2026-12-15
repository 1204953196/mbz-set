<template>
  <main class="workspace">
    <header class="section-heading">
      <h1 class="page-heading">{{ greeting }}，{{ portal.displayName }}</h1>
      <span class="date"><Calendar /> {{ today }}</span>
    </header>
    <section v-if="!portal.token.trim() || expired || analytics.expired" class="sheet empty" role="alert">
      <p>当前登录状态已失效，请重新登录以读取学习进度。</p>
      <button class="text-link" @click="loginAgain">重新登录</button>
    </section>
    <div v-else class="workspace-layout">
      <div class="column">
        <section class="resume">
          <div v-if="loadingTask" class="resume-copy" aria-busy="true" aria-label="正在读取学习进度">
            <el-skeleton :rows="3" animated />
          </div>
          <div v-else class="resume-copy">
            <span>{{ pending ? '继续作答' : focus ? '建议复习' : primaryCourse ? '开始练习' : '今天学什么？' }}</span>
            <h2>{{ task.title }}</h2>
            <p>{{ task.desc }}</p>
            <router-link class="action" :to="task.to">{{ task.label }}<Right /></router-link>
            <router-link v-if="pendingPractice && pendingExam" class="text-link" to="/exam?resume=1">继续考试</router-link>
          </div>
        </section>
        <div v-if="pendingError" class="pending-warning" role="status">
          {{ pending ? '部分未交卷任务暂时无法读取。' : '暂时无法确认是否有未交卷的任务。' }}
          <button class="text-link" @click="loadPending">重试</button>
        </div>
        <section class="sheet panel materials">
          <header class="section-heading">
            <h2>我的课程</h2>
            <router-link class="text-link" to="/my-courses">查看全部 <ArrowRight /></router-link>
          </header>
          <el-skeleton v-if="loadingCourses" animated :rows="4" />
          <div v-else-if="courseError" class="empty">
            <p>暂时无法读取已购课程</p>
            <button class="text-link" @click="loadCourses">重试</button>
            <router-link to="/my-courses" class="text-link">查看我的课程</router-link>
          </div>
          <div v-else-if="!myCourses.length" class="empty">
            <p>还没有已购课程，可以先按方向挑一门。</p>
            <router-link class="text-link" to="/courses">浏览课程 <Right /></router-link>
          </div>
          <article v-for="item in myCourses" v-else :key="item.id" class="course">
            <CourseArt :title="courseTitle(item)" />
            <div class="course-copy">
              <h3>{{ courseTitle(item) }}</h3>
              <div class="course-actions">
                <button @click="askAbout(item.title)">问助教</button>
                <router-link :to="{path: '/exam', query: {course: item.id}}">章节考试</router-link>
              </div>
            </div>
            <router-link class="action action--small action--light" :to="{path: '/practice', query: {course: item.id}}">去练习</router-link>
          </article>
        </section>
        <section class="sheet panel records">
          <header class="section-heading">
            <h2>最近作答</h2>
            <router-link class="text-link" to="/practice?history=1">练习记录 <ArrowRight /></router-link>
          </header>
          <el-skeleton v-if="loadingRecords || loadingIdentity" animated :rows="2" />
          <div v-else-if="identityError" class="empty">
            <p>暂时无法确认学员身份</p>
            <button class="text-link" @click="loadProgress">重试</button>
          </div>
          <div v-else-if="!recent.length && !recordsError" class="empty">
            <p>完成练习或考试后，可以在这里回顾每道题。</p>
            <router-link class="text-link" to="/practice">开始练习 <Right /></router-link>
          </div>
          <router-link v-for="item in recent" :key="item.practiceId" class="record"
            :to="{ path: item.sessionType === 'chapter_exam' ? '/exam' : '/practice', query: { review: item.practiceId } }">
            <span class="record-icon"><DocumentChecked /></span>
            <div class="record-content">
              <h3>{{ item.courseTitle || '课程回顾' }}</h3>
              <p>{{ item.sessionType === 'chapter_exam' ? '章节考试' : '自主练习' }} · {{ item.questionCount }} 题
                <template v-if="item.submittedAt"> · {{ new Date(item.submittedAt).toLocaleDateString('zh-CN') }}</template></p>
            </div>
            <strong>{{ item.totalScore ?? '—' }} / {{ item.fullScore }}</strong><ArrowRight />
          </router-link>
          <div v-if="recordsError && !loadingRecords" class="empty">
            <p>{{ recent.length ? '部分记录暂时无法读取' : '暂时无法读取学习记录' }}</p>
            <button class="text-link" @click="loadRecords">重新加载</button>
          </div>
        </section>
      </div>
      <div class="column">
        <section class="sheet panel overview">
          <header class="section-heading">
            <h2>学习概况</h2>
            <router-link class="text-link" to="/analytics">学情报告 <ArrowRight /></router-link>
          </header>
          <el-skeleton v-if="analytics.loading || loadingIdentity" animated :rows="4" />
          <template v-else-if="analytics.profile">
            <div class="insights">
              <el-progress type="circle" :percentage="accuracy ?? 0" :width="102" :stroke-width="9" color="#0e9180">
                <strong>{{ accuracy === null ? '—' : accuracy + '%' }}</strong><span>正确率</span>
              </el-progress>
              <dl>
                <div><dt>有效作答</dt><dd>{{ analytics.sample.totalAnswers }} 题</dd></div>
                <div><dt>答对</dt><dd>{{ analytics.sample.correctAnswers }} 题</dd></div>
                <div><dt>已购课程</dt><dd>{{ analytics.profile.courseCount }} 门</dd></div>
              </dl>
            </div>
            <div v-if="focus" class="weak">
              <h3>{{ focus.chapterTitle }}</h3>
              <p>{{ focus.topics[0] || focus.reason }}</p>
              <button class="text-link" @click="askAbout(focus.topics[0] || focus.chapterTitle)">让助教讲讲 <Right /></button>
            </div>
            <p v-else-if="!analytics.sample.totalAnswers" class="quiet">完成首次作答后，就能查看掌握情况。</p>
          </template>
          <div v-else class="empty">
            <p>{{ analytics.error || identityError ? "暂时无法读取学情" : "还没有学情数据" }}</p>
            <button v-if="analytics.error || identityError" class="text-link" @click="retryAnalytics">重新加载</button>
            <router-link class="text-link" to="/analytics">查看报告 <Right /></router-link>
          </div>
        </section>
        <section class="sheet panel tutor">
          <header><img src="/mark.svg" width="40" height="40" alt="" /><h2>AI 答疑助教</h2></header>
          <p>遇到不懂的知识点？把问题带给助教。</p>
          <form @submit.prevent="ask">
            <textarea v-model="question" rows="3" aria-label="向助教提问" placeholder="例如，Java 里的多态怎么用？" @keydown.ctrl.enter.prevent="ask"></textarea>
            <button class="action action--small" type="submit">{{ question.trim() ? '带着问题去答疑' : '进入答疑' }}<Right /></button>
          </form>
        </section>
      </div>
    </div>
  </main>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ArrowRight, Calendar, DocumentChecked, Right } from "@element-plus/icons-vue";
import { fetchMyCourseList, type MbzEduCourseItem } from "@/api/mbzEdu";
import { practiceApi } from "@/api/practice";
import { courseTitle } from "@/views/portal/data";
import CourseArt from "@/components/courses/CourseArt.vue";
import { usePortalStore } from "@/stores/portal";
import { useSessionStore } from "@/stores/useSession";
import { useTeachingStore } from "@/stores/teaching";
import { isLearningSessionExpired, useAnalyticsStore } from "@/stores/analytics";
import type { PracticeHistoryItem } from "@/types/practice";

const router = useRouter();
const portal = usePortalStore();
const session = useSessionStore();
const teaching = useTeachingStore();
const analytics = useAnalyticsStore();
const now = new Date();
const today = now.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" });
const greeting = now.getHours() < 6 ? "夜深了" : now.getHours() < 12 ? "上午好" : now.getHours() < 18 ? "下午好" : "晚上好";
const myCourses = ref<MbzEduCourseItem[]>([]);
const loadingCourses = ref(true);
const loadingRecords = ref(false);
const loadingIdentity = ref(true);
const identityError = ref(false);
const courseError = ref(false);
const expired = ref(false);
const loadingPending = ref(false);
const pendingError = ref(false);
const recordsError = ref(false);
const pendingExam = ref(false);
const pendingPractice = ref(false);
const recent = ref<PracticeHistoryItem[]>([]);
const question = ref("");
const pending = computed(() => pendingPractice.value || pendingExam.value);
const primaryCourse = computed(() => myCourses.value[0]);
const focus = computed(() => analytics.weakPoints[0]);
const loadingTask = computed(() => loadingIdentity.value || loadingPending.value ||
  (!pending.value && !focus.value && (analytics.loading || loadingCourses.value)));
const accuracy = computed(() => analytics.profile?.overallAccuracy == null
  ? null : Math.round(analytics.profile.overallAccuracy * 100));
const task = computed(() => {
  if (pending.value) {
    const practice = pendingPractice.value;
    return { title: practice ? "还有一份练习未交卷" : "还有一份考试未交卷",
      desc: "接着上次的进度，完成剩下的题目。", label: practice ? "继续练习" : "继续考试",
      to: practice ? "/practice?resume=1" : "/exam?resume=1" };
  }
  if (focus.value) return { title: focus.value.chapterTitle, desc: "累计答对 " + focus.value.correctCount + " / " + focus.value.answerCount + " 题，看看哪些知识点还需要巩固。", label: "查看复习建议", to: "/analytics" };
  if (primaryCourse.value) return { title: courseTitle(primaryCourse.value), desc: "从学过的章节里选几个知识点，趁热练习。", label: "选择知识点", to: { path: "/practice", query: { course: primaryCourse.value.id } } };
  return { title: "从感兴趣的课程开始", desc: "挑选适合你的方向，和 AI 助教一起学。", label: "探索课程", to: "/courses" };
});
function loginAgain() {
  portal.logout();
  void router.replace({ path: "/login", query: { redirect: "/home" } });
}

// 账号改变时，旧请求既不能写入数据，也不能结束当前账号的加载状态。
let revision = 0;
async function loadCourses() {
  const current = revision;
  loadingCourses.value = true;
  courseError.value = false;
  try {
    const result = await fetchMyCourseList(1, 3, portal.token);
    if (current === revision) myCourses.value = result.items.slice(0, 3);
  } catch (error) {
    if (current !== revision) return;
    if (isLearningSessionExpired(error)) expired.value = true;
    courseError.value = true;
  } finally {
    if (current === revision) loadingCourses.value = false;
  }
}

async function loadProgress() {
  const current = revision;
  loadingIdentity.value = true;
  identityError.value = false;
  try {
    const id = await session.ensureStudent();
    if (current !== revision) return;
    void analytics.load(id, portal.token);
    void loadPending();
    void loadRecords();
  } catch (error) {
    if (current !== revision) return;
    if (isLearningSessionExpired(error)) expired.value = true;
    identityError.value = true;
  } finally {
    if (current === revision) loadingIdentity.value = false;
  }
}

function retryAnalytics() {
  if (!session.studentId) void loadProgress();
  else void analytics.load(session.studentId, portal.token);
}

function failed(results: PromiseSettledResult<unknown>[]) {
  const errors = results.filter(result => result.status === "rejected");
  if (errors.some(result => isLearningSessionExpired(result.reason))) expired.value = true;
  return errors.length > 0;
}

async function loadPending() {
  const current = revision;
  loadingPending.value = true;
  pendingError.value = false;
  const results = await Promise.allSettled([
    practiceApi.pending(session.studentId, "practice", portal.token),
    practiceApi.pending(session.studentId, "chapter_exam", portal.token)
  ]);
  if (current !== revision) return;
  const [practice, exam] = results;
  pendingPractice.value = practice.status === "fulfilled" && practice.value.hasPending;
  pendingExam.value = exam.status === "fulfilled" && exam.value.hasPending;
  pendingError.value = failed(results);
  loadingPending.value = false;
}

async function loadRecords() {
  const current = revision;
  loadingRecords.value = true;
  recordsError.value = false;
  const results = await Promise.allSettled([
    practiceApi.history(session.studentId, "practice", 1, portal.token),
    practiceApi.history(session.studentId, "chapter_exam", 1, portal.token)
  ]);
  if (current !== revision) return;
  recordsError.value = failed(results);
  recent.value = results.flatMap(result => result.status === "fulfilled" ? result.value.items : [])
    .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? "")).slice(0, 4);
  loadingRecords.value = false;
}
function askAbout(topic: string) {
  question.value = "请用一个具体的例子讲讲「" + topic + "」的核心知识点。";
  ask();
}
function ask() {
  if (question.value.trim()) teaching.prepare(question.value.trim(), "返回学习首页", "/home");
  void router.push("/chat?tab=teaching");
}
watch([() => portal.account, () => portal.token], () => {
  revision++;
  myCourses.value = [];
  recent.value = [];
  question.value = "";
  pendingPractice.value = pendingExam.value = false;
  loadingPending.value = loadingRecords.value = false;
  pendingError.value = recordsError.value = expired.value = false;
  if (!portal.token.trim()) return;
  void loadCourses();
  void loadProgress();
}, { immediate: true });
onBeforeUnmount(() => { revision++; });
</script>
<style scoped>
.workspace-layout { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(310px, 1fr); align-items: start; gap: 22px; margin-top: 26px; }
.column { display: grid; gap: 22px; min-width: 0; grid-template-columns: minmax(0,1fr); }
.date, .tutor header, .course, .record, .course-actions, .insights { display: flex; align-items: center; gap: 10px; }
.date { color: var(--ink-3); font-size: 14px; white-space: nowrap; }
.date svg, .record > svg { width: 17px; }
.page-heading { overflow-wrap: anywhere; }
.resume { min-height: 211px; border-radius: 18px; padding: 27px; position: relative; isolation: isolate; overflow: hidden; background: #d9f6ef; }
.resume::before { content: ""; position: absolute; inset: 0; z-index: -1; background: url('/images/study/hero.webp') right bottom / 91% auto no-repeat; mask-image: linear-gradient(to right,transparent 42%,black 65%); }
.resume-copy { width: 60%; }
.resume-copy[aria-busy] { padding-top: 12px; --el-skeleton-color: #cbece5; --el-skeleton-to-color: #e7fcf6; }
.resume-copy > span { font-size: 13px; font-weight: 650; color: var(--brand-dark); }
.resume h2 { font-size: clamp(20px, 1.9vw, 27px); margin: 10px 0; overflow-wrap: anywhere; }
.resume p { font-size: 14px; color: var(--ink-2); margin-bottom: 21px; }
.resume .text-link { margin-left: 12px; }
.pending-warning { margin-top: -8px; color: var(--ink-2); font-size: 14px; }
.panel { padding: 23px; }
.panel h2 { font-size: 18px; }
.panel .section-heading { margin-bottom: 12px; }
.panel .section-heading a { font-size: 13px; }
.course, .record { gap: 16px; padding-block: 16px; border-bottom: 1px solid var(--border-soft); }
.course:last-child, .record:last-child { border: 0; padding-bottom: 0; }
.course-art { width: 112px; border-radius: 9px; flex-shrink: 0; }
.course-copy, .record-content { flex: 1; min-width: 0; }
.course h3, .record h3 { font-size: 15px; overflow-wrap: anywhere; }
.course-actions { margin-top: 8px; gap: 14px; color: var(--link); font-size: 13px; }
.course-actions button:hover { text-decoration: underline; }
.record { color: var(--ink); font-size: 14px; }
.record:hover { color: var(--brand); }
.record p, .quiet { color: var(--ink-3); font-size: 13px; margin-top: 5px; }
.record-icon { width: 38px; height: 38px; border-radius: 10px; background: var(--tint); color: var(--brand); display: grid; place-items: center; }
.record-icon svg { width: 21px; }
.empty { text-align: center; color: var(--ink-3); padding-block: 25px; font-size: 14px; }
.empty .text-link { margin: 12px 6px 0; }
.insights { padding: 14px 0 6px; gap: 22px; }
.insights strong { display: block; color: var(--ink); font-size: 21px; margin-bottom: 7px; }
.insights span { font-size: 12px; color: var(--ink-3); }
dl { flex: 1; display: grid; gap: 11px; margin: 0; }
dl div { display: flex; justify-content: space-between; font-size: 14px; }
dt { color: var(--ink-3); }
dd { margin: 0; font-weight: 650; }
.weak { margin-top: 18px; padding: 14px; background: #fff7e3; border-radius: 12px; }
.weak h3 { font-size: 15px; }
.weak p, .tutor p { font-size: 14px; color: var(--ink-2); margin: 8px 0 12px; }
.tutor form { display: flex; flex-direction: column; padding: 10px; align-items: flex-end; gap: 10px; border: 1px solid var(--border); border-radius: 14px; }
.tutor form:focus-within { border-color: var(--brand); box-shadow: var(--focus-ring); }
textarea { width: 100%; padding: 4px; font-size: 14px; resize: none; border: none; outline: none; }
@media (max-width: 1180px) {
  .workspace-layout { grid-template-columns: minmax(0,1fr) 290px; gap: 16px; }
  .panel { padding: 18px; }
  .course-art { width: 80px; }
  .course { gap: 10px; }
  .resume { padding: 22px; }
  .resume::before { background-size: auto 72%; background-position: 85% bottom; }
}
@media (max-width: 999px) {
  .workspace-layout { display: flex; flex-direction: column; }
  .column { width: 100%; gap: 16px; }
  .resume::before { background-size: auto 100%; background-position: right bottom; }
}
@media (max-width: 600px) {
  .date, .record-icon { display: none; }
  .workspace-layout { margin-top: 16px; }
  .resume::before { background-size: auto 56%; background-position: 86% bottom; mask-image: linear-gradient(to right, transparent 51%, black 70%); }
  .resume-copy { width: 80%; }
  .resume p { max-width: 67%; }
  .resume .text-link { display: flex; width: fit-content; margin: 10px 0 0 4px; }
  .course { flex-wrap: wrap; }
  .course-actions { gap: 8px; flex-wrap: wrap; }
  .course-art { width: 66px; }
  .course > a { font-size: 13px; padding-inline: 10px; }
  .record { gap: 8px; }
  .record strong { font-size: 12px; white-space: nowrap; }
}
</style>
