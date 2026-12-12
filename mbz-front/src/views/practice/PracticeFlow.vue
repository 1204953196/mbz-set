<template>
  <main class="practice-flow">
    <header class="practice-heading">
      <div>
        <h1>{{ title }}</h1>
        <p>{{ isExam ? "按课程知识点生成考试，提交后回看成绩和解析。" : "选择课程课件，生成练习并查看逐题反馈。" }}</p>
      </div>
      <div v-if="store.demoMode">
        <el-tag effect="plain">测试课程</el-tag>
        <el-button text :disabled="busy" @click="openLiveCourses">连接真实课程</el-button>
      </div>
      <el-button v-else-if="store.studentId" text :disabled="busy" @click="disconnect">断开课程连接</el-button>
    </header>

    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon role="alert" />
    <el-alert v-if="phase === 'paper' && questions.some(question => question.reviewDegraded)"
      title="核题服务暂不可用，本次练习含未完成独立核题的题目。"
      type="warning" :closable="false" show-icon role="status" />
    <el-card v-if="!store.studentId" shadow="never">
      <template #header><strong>连接课程平台</strong></template>
      <form v-if="canUseCourseLogin && !useExistingSession" class="inline" @submit.prevent="signIn">
        <el-input v-model="mobile" aria-label="课程平台手机号" placeholder="课程平台手机号" autocomplete="username" />
        <el-input v-model="password" type="password" aria-label="课程平台密码" placeholder="课程平台密码" autocomplete="current-password" />
        <el-button type="primary" native-type="submit" :loading="busy" :disabled="busy || !mobile.trim() || !password">登录并读取课程</el-button>
      </form>
      <form v-else class="inline" @submit.prevent="connect">
        <el-input v-model="tokenInput" type="password" aria-label="课程平台 token" placeholder="课程平台 token" autocomplete="off" />
        <el-button type="primary" native-type="submit" :loading="busy" :disabled="!tokenInput.trim()">连接</el-button>
      </form>
      <el-button v-if="canUseCourseLogin" text :disabled="busy" @click="useExistingSession = !useExistingSession">
        {{ useExistingSession ? "使用账号登录" : "使用已有会话" }}
      </el-button>
    </el-card>

    <el-tabs v-else v-model="tab">
      <el-tab-pane :label="isExam ? '开始考试' : '开始练习'" name="current" :disabled="busy && tab !== 'current'">
        <div v-if="phase === 'setup'" class="setup-grid">
          <section class="flow-panel" aria-labelledby="course-step">
            <div class="step-header">
              <span class="step-number" aria-hidden="true">1</span>
              <h2 id="course-step">选择课程</h2>
            </div>
            <el-empty v-if="!store.courses.length" description="当前账号暂无已购课程" />
            <div v-else class="course-cards">
              <button v-for="course in store.courses" :key="course.id" type="button"
                class="course-card" :class="{ 'course-card--selected': courseId === course.id }"
                :aria-pressed="courseId === course.id" :disabled="busy" @click="chooseCourse(course.id)">
                <span class="course-card__icon" aria-hidden="true"><el-icon><Reading /></el-icon></span>
                <span class="course-card__title">{{ course.title }}</span>
                <el-icon v-if="courseId === course.id" class="course-card__check" aria-hidden="true"><CircleCheckFilled /></el-icon>
              </button>
            </div>
          </section>

          <section class="flow-panel" aria-labelledby="material-step">
            <div class="step-header">
              <span class="step-number" aria-hidden="true">2</span>
              <h2 id="material-step">{{ isExam ? "确认考试范围" : "选择知识点" }}</h2>
            </div>
            <el-empty v-if="!courseId" :image-size="76" description="请先选择课程" />
            <template v-if="courseId && loadedCourseId === courseId">
              <template v-if="isExam">
                <p class="hint" role="status">可用于出题的摘要 {{ examMaterials.length }} 条。每日可发起 1 次考试。</p>
                <el-empty v-if="!examMaterials.length" description="该课程暂无可考内容" />
                <el-alert v-else-if="!examChapter" title="该课程的视频章节信息不一致，无法发起考试。" type="warning" :closable="false" />
                <ul v-else class="material-list">
                  <li v-for="material in examMaterials" :key="material.videoId">
                    <el-icon aria-hidden="true"><Document /></el-icon>{{ material.title }}
                  </li>
                </ul>
              </template>
              <template v-else>
                <p class="hint">请在同一章节内连续选择课件，累计 45–120 分钟。</p>
                <el-empty v-if="!eligible.length" description="本课程暂无可用课件" />
                <template v-else>
                  <el-select v-if="chapters.length > 1" v-model="chapterId" aria-label="章节" class="course-select" :disabled="busy" @change="selected = []">
                    <el-option v-for="(chapter, index) in chapters" :key="chapter" :value="chapter" :label="'章节 ' + (index + 1)" />
                  </el-select>
                  <div class="inline spread">
                    <span class="hint">本章可选 {{ selectableIds.length }} 个知识点</span>
                    <el-button v-if="selected.length || fullChapterAvailable" text :disabled="busy" @click="selectChapter">
                      {{ selected.length ? "清空选择" : "选择本章可用素材" }}
                    </el-button>
                  </div>
                  <el-checkbox-group v-model="selected" class="video-list" :disabled="busy">
                    <el-checkbox v-for="(material, index) in chapterMaterials" :key="material.videoId" :value="material.videoId" :disabled="!canToggleMaterial(material, index)">
                      {{ material.title }} · {{ minutes(material.durationSeconds) }} 分钟
                      <span v-if="!material.courseDocument.trim()">（缺少课件）</span>
                    </el-checkbox>
                  </el-checkbox-group>
                  <p class="hint" role="status">{{ durationMessage }}</p>
                </template>
              </template>
            </template>
            <p v-if="busy" class="hint" role="status">{{ pendingLabel }}</p>
            <el-button v-if="courseId && !busy && loadedCourseId !== courseId" @click="loadCourse">重试加载素材</el-button>
            <footer class="step-actions">
              <el-button :disabled="busy" @click="continuePaper">继续未交卷{{ isExam ? "考试" : "练习" }}</el-button>
              <span v-if="!isExam && selectedRows.length" class="hint">已选 {{ selectedRows.length }} 项</span>
              <el-button type="primary" :loading="busy" :disabled="!canStart" @click="start">
                {{ isExam ? "生成试卷" : "生成练习" }}
              </el-button>
            </footer>
          </section>
        </div>

        <template v-else-if="phase === 'paper'">
          <el-card shadow="never">
            <div class="inline spread">
              <strong>作答 {{ answeredCount }} / {{ questions.length }} 题</strong>
            <el-button type="primary" :loading="busy" :disabled="confirming" @click="submit">提交作答</el-button>
            </div>
          </el-card>
          <div class="paper-layout">
            <div>
              <el-card v-for="(question, index) in publicQuestions" :id="'question-' + question.questionId"
                :key="question.questionId" shadow="never" class="question-card">
                <template #header>第 {{ index + 1 }} 题 · {{ typeLabels[question.questionType] }}</template>
                <QuestionRenderer :question="question" :model-value="answers[question.questionId]" :readonly="busy"
                  @update:model-value="answers[question.questionId] = $event" />
              </el-card>
              <el-button type="primary" :loading="busy" :disabled="confirming" @click="submit">提交作答</el-button>
            </div>
            <aside class="flow-panel answer-card" aria-label="答题卡">
              <h2>答题卡</h2>
              <div class="answer-grid">
                <button v-for="(question, index) in questions" :key="question.questionId" type="button"
                  :class="{ answered: hasAnswer(answers[question.questionId]) }"
                  :aria-label="'第 ' + (index + 1) + ' 题，' + (hasAnswer(answers[question.questionId]) ? '已答' : '未答')"
                  @click="revealQuestion(question.questionId)">{{ index + 1 }}</button>
              </div>
              <p class="hint">已答 {{ answeredCount }} 题 · 未答 {{ questions.length - answeredCount }} 题</p>
            </aside>
          </div>
        </template>

        <el-card v-else-if="result" shadow="never">
          <template #header>
            <div class="inline spread"><strong>批改结果</strong><el-button @click="resetPaper">返回选课</el-button></div>
          </template>
          <ResultPanel :results="readableResults" :total-score="result.totalScore" :full-score="result.fullScore"
            :correct-count="result.correctCount" :question-count="result.questionCount" />
          <el-button class="review-button" :loading="busy" @click="openReview(result.practiceId)">查看逐题回顾</el-button>
        </el-card>
      </el-tab-pane>

      <el-tab-pane :label="isExam ? '考试记录' : '练习记录'" name="history" :disabled="busy && tab !== 'history'">
        <el-card shadow="never" v-loading="busy">
          <el-table v-if="history?.items.length" :data="history.items" row-key="practiceId">
            <el-table-column prop="courseTitle" label="课程" min-width="140" />
            <el-table-column label="提交时间" min-width="160">
              <template #default="{ row }">{{ formatDate(row.submittedAt) }}</template>
            </el-table-column>
            <el-table-column label="成绩" width="110">
              <template #default="{ row }">{{ row.totalScore ?? "—" }} / {{ row.fullScore }}</template>
            </el-table-column>
            <el-table-column label="操作" width="84">
              <template #default="{ row }"><el-button text type="primary" @click="openReview(row.practiceId)">回顾</el-button></template>
            </el-table-column>
          </el-table>
          <el-empty v-else-if="!busy" :description="error ? '记录加载失败' : '暂无已提交记录'" />
          <el-button v-if="error" :disabled="busy" @click="loadHistory(history?.page ?? 1)">重新加载</el-button>
          <el-pagination v-if="history && history.total > history.pageSize" :current-page="history.page" :page-size="history.pageSize"
            :total="history.total" layout="prev, pager, next" @current-change="loadHistory" />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="reviewVisible" title="逐题回顾" width="min(860px, 94vw)" destroy-on-close>
      <template v-if="review">
        <p>成绩 {{ review.totalScore ?? "—" }} / {{ review.fullScore }}</p>
        <el-collapse>
          <el-collapse-item v-for="(item, index) in reviewItems" :key="item.question.questionId" :title="'第 ' + (index + 1) + ' 题 · ' + (item.grade?.score ?? 0) + ' 分'">
            <QuestionRenderer :question="publicQuestion(item.question)" :model-value="item.answer" readonly />
            <p v-if="!hasAnswer(item.answer)" class="hint">未作答</p>
            <p v-if="item.grade?.feedback">{{ item.grade.feedback }}</p>
            <p v-if="item.grade?.reference" class="hint">参考答案：{{ item.grade.reference }}</p>
            <p v-if="item.grade?.explanation" class="hint">解析：{{ item.grade.explanation }}</p>
          </el-collapse-item>
        </el-collapse>
      </template>
    </el-dialog>
  </main>
</template>

<script setup lang="ts">
import { isAxiosError } from "axios";
import { computed, onMounted, ref, watch } from "vue";
import { CircleCheckFilled, Document, Reading } from "@element-plus/icons-vue";
import { ElMessageBox } from "element-plus";
import { ApiError, ErrorCode } from "@/api/http";

import { practiceApi } from "@/api/practice";
import { practiceCatalog, type CourseMaterial } from "@/api/practiceCatalog";
import QuestionRenderer from "@/components/QuestionRenderer.vue";
import ResultPanel from "@/components/ResultPanel.vue";
import { usePracticeStore } from "@/stores/practice";
import type { AnswerValue, Question } from "@/types";
import type {
  PracticeDetailResponse, PracticeHistoryResponse, PracticeStartResponse, PracticeSubmitResponse
} from "@/types/practice";
import { durationAllowed, publicQuestion, readableGrade } from "./practiceReview";
import demo from "./demoCatalog.json";

const props = defineProps<{ mode: "practice" | "chapter_exam" }>();
const store = usePracticeStore();
const isExam = computed(() => props.mode === "chapter_exam");
const title = computed(() => isExam.value ? "章节考试" : "自主练习");
const typeLabels = { multi_choice: "不定项选择", short_answer: "论述", code_fill: "代码填空", scenario: "场景分析" };
const tokenInput = ref("");
const mobile = ref("");
const password = ref("");
const useExistingSession = ref(false);
// 直接登录仅用于本地联调。部署环境仍使用集成方提供的课程会话。
const canUseCourseLogin = import.meta.env.DEV;
const courseId = ref("");
const loadedCourseId = ref("");
const chapterId = ref("");
const tab = ref("current");
const phase = ref<"setup" | "paper" | "result">("setup");
const catalogRows = ref<CourseMaterial[]>([]);
const availableDurations = ref<Record<string, number>>({});
const selected = ref<string[]>([]);
const busy = ref(false);
const confirming = ref(false);
const pendingLabel = ref("");
const error = ref("");
const practiceId = ref("");
const questions = ref<Question[]>([]);
const answers = ref<Record<string, AnswerValue>>({});
const result = ref<PracticeSubmitResponse>();
const history = ref<PracticeHistoryResponse>();
const review = ref<PracticeDetailResponse>();
const reviewVisible = ref(false);
const eligible = computed(() => catalogRows.value.flatMap(row =>
  Object.hasOwn(availableDurations.value, row.videoId)
    ? [{ ...row, durationSeconds: availableDurations.value[row.videoId]! }] : []
));
const chapters = computed(() => [...new Set(eligible.value.map(row => row.chapterId))]);
const chapterMaterials = computed(() => eligible.value.filter(row => row.chapterId === chapterId.value));
const selectableIds = computed(() => chapterMaterials.value.filter(row => row.courseDocument.trim()).map(row => row.videoId));
const fullChapterAvailable = computed(() => selectableIds.value.length > 0 && selectableIds.value.length === chapterMaterials.value.length);
const selectedPositions = computed(() => chapterMaterials.value.flatMap((row, index) =>
  selected.value.includes(row.videoId) ? [index] : []
));
const continuousSelection = computed(() => {
  const positions = selectedPositions.value;
  return positions.length > 0 && positions.length === selected.value.length &&
    positions.at(-1)! - positions[0]! + 1 === positions.length;
});
const selectedRows = computed(() => chapterMaterials.value.filter(row => selected.value.includes(row.videoId)));
const seconds = computed(() => selectedRows.value.reduce((sum, row) => sum + row.durationSeconds, 0));
const examMaterials = computed(() => catalogRows.value.filter(row => row.summary.trim()));
const examChapter = computed(() => {
  const ids = new Set(catalogRows.value.map(row => row.chapterId));
  return ids.size === 1 ? (ids.values().next().value ?? "") : "";
});
const canStart = computed(() => !!courseId.value && loadedCourseId.value === courseId.value && (isExam.value
  ? examMaterials.value.length > 0 && !!examChapter.value
  : continuousSelection.value && durationAllowed(seconds.value)));
const durationMessage = computed(() => {
  const prefix = "已选 " + minutes(seconds.value) + " 分钟";
  if (durationAllowed(seconds.value)) return prefix + "，可以生成练习";
  const tooShort = seconds.value < 2700;
  const difference = tooShort ? 2700 - seconds.value : seconds.value - 7200;
  const amount = difference < 60 ? "不到 1 分钟" : minutes(difference) + " 分钟";
  return prefix + (tooShort ? "，还差 " : "，超出 ") + amount;
});
const publicQuestions = computed(() => questions.value.map(publicQuestion));
const answeredCount = computed(() => questions.value.filter(item => hasAnswer(answers.value[item.questionId])).length);
const readableResults = computed(() => (result.value?.results ?? []).map(grade =>
  readableGrade(grade, questions.value.find(question => question.questionId === grade.questionId))
));
const reviewItems = computed(() => (review.value?.questions ?? []).map(question => {
  const row = review.value?.answers.find(answer => answer.questionId === question.questionId);
  return { question, answer: row?.answer ?? null, grade: row ? readableGrade(row, question) : undefined };
}));

function minutes(value: number): number { return Math.floor(value / 60); }
function selectChapter(): void { selected.value = selected.value.length ? [] : [...selectableIds.value]; }

/** 只能向两端扩展或从两端缩短，章节内部不得形成断点。 */
function canToggleMaterial(material: CourseMaterial, index: number): boolean {
  if (!material.courseDocument.trim()) return false;
  const positions = selectedPositions.value;
  if (!positions.length) return true;
  const first = positions[0]!;
  const last = positions.at(-1)!;
  return index === first || index === last || index === first - 1 || index === last + 1;
}
function revealQuestion(id: string): void { document.getElementById("question-" + id)?.scrollIntoView({ block: "start" }); }
function hasAnswer(value?: AnswerValue | null): boolean {
  if (typeof value === "string") return !!value.trim();
  return Array.isArray(value) && value.some(item => typeof item === "number" || !!item.trim());
}
function formatDate(value?: string): string { return value ? new Date(value).toLocaleString("zh-CN") : "—"; }

/** 网络失败时保留当前试卷与作答，允许用户重试。 */
async function run(label: string, work: () => Promise<void>): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  pendingLabel.value = label;
  error.value = "";
  try { await work(); } catch (cause) {
    const failure = cause as { message?: string; response?: { data?: { message?: string } } };
    error.value = failure.response?.data?.message || failure.message || "操作失败，请重试";
  } finally { busy.value = false; }
}

async function connect(): Promise<void> {
  await run("正在连接课程平台", async () => {
    await store.connect(tokenInput.value.trim());
    tokenInput.value = "";
  });
}

async function signIn(): Promise<void> {
  if (busy.value || !mobile.value.trim() || !password.value) return;
  await run("正在登录课程平台并读取课程", async () => {
    let session: string;
    try {
      session = await practiceCatalog.login(mobile.value.trim(), password.value);
    } finally {
      password.value = "";
    }
    // 已拿到会话时，即使后续课程读取失败，也可用同一会话重连。
    try {
      await store.connect(session);
    } catch (error) {
      tokenInput.value = session;
      useExistingSession.value = true;
      throw error;
    }
  });
}
function resetPaper(): void {
  practiceId.value = "";
  questions.value = [];
  answers.value = {};
  result.value = undefined;
  phase.value = "setup";
}
function openLiveCourses(): void {
  store.requestLiveCourses();
  disconnect();
}

function disconnect(): void {
  store.disconnect();
  resetPaper();
  courseId.value = "";
  loadedCourseId.value = "";
  catalogRows.value = [];
  availableDurations.value = {};
  selected.value = [];
  history.value = undefined;
  review.value = undefined;
  reviewVisible.value = false;
  tab.value = "current";
}
async function loadCourse(): Promise<void> {
  const id = courseId.value;
  if (!id) return;
  loadedCourseId.value = "";
  catalogRows.value = [];
  availableDurations.value = {};
  selected.value = [];
  await run("正在加载课程素材", async () => {
    const [materials, availability] = await Promise.all([
      store.demoMode && id === demo.course.id ? Promise.resolve(demo.materials)
        : practiceCatalog.materials(id, store.token),
      isExam.value ? Promise.resolve({ videos: [] }) : practiceApi.available(store.studentId, id, store.token)
    ]);
    availableDurations.value = Object.fromEntries(availability.videos
      .map(row => [row.videoId, row.durationSeconds]));
    catalogRows.value = materials;
    chapterId.value = chapters.value[0] ?? "";
    loadedCourseId.value = id;
  });
}
function chooseCourse(id: string): void {
  if (busy.value || id === loadedCourseId.value) return;
  courseId.value = id;
  void loadCourse();
}
/** 只在用户主动继续，或主动出题遇到已有试卷时恢复。 */
async function resumeCurrent(): Promise<boolean> {
  if (phase.value !== "setup" || !store.studentId) return false;
  const student = store.studentId;
  const token = store.token;
  const detail = await practiceApi.current(student, props.mode, token).catch(() => null);
  const paper = detail?.status === "in_progress" && detail.questions.length
    ? detail : await practiceApi.pendingPaper(student, props.mode, token).catch(() => null);
  if (!paper?.questions.length || phase.value !== "setup" ||
      store.studentId !== student || store.token !== token) return false;
  courseId.value = detail?.courseId ?? courseId.value;
  practiceId.value = paper.practiceId;
  questions.value = paper.questions;
  answers.value = Object.fromEntries(publicQuestions.value.filter(q => q.questionType === "code_fill")
    .map(q => [q.questionId, [...(q.blanks ?? [])]]));
  phase.value = "paper";
  tab.value = "current";
  return true;
}

async function start(): Promise<void> {
  if (!canStart.value) return;
  await run("正在生成题目，请稍候", async () => {
    const data = { studentId: store.studentId, courseId: courseId.value,
      courseTitle: store.courses.find(course => course.id === courseId.value)?.title };
    let paper: PracticeStartResponse;
    try {
      paper = isExam.value
        ? await practiceApi.exam({ ...data, chapterId: examChapter.value, videos: examMaterials.value.map(
          ({ videoId, title, summary }) => ({ videoId, title, summary })) }, store.token)
        : await practiceApi.start({ ...data, courseDocument: selectedRows.value.map(row => row.courseDocument).join("\n"),
          videos: selectedRows.value.map(row => ({ videoId: row.videoId })) }, store.token);
    } catch (error) {
      // 同课程已有未交卷试卷时，后端返回 409；直接切回原卷而不是重复出题。
      if (error instanceof ApiError && error.code === ErrorCode.CONFLICT && await resumeCurrent()) return;
      throw error;
    }
    if (!paper.questions.length) throw new Error("未生成有效题目，请刷新素材后重试");
    practiceId.value = paper.practiceId;
    questions.value = paper.questions;
    answers.value = Object.fromEntries(publicQuestions.value.filter(q => q.questionType === "code_fill")
      .map(q => [q.questionId, [...(q.blanks ?? [])]]));
    phase.value = "paper";
  });
}

async function continuePaper(): Promise<void> {
  await run("正在查找未交卷试卷，请稍候", async () => {
    if (!await resumeCurrent()) throw new Error("暂未找到可继续的试卷");
  });
}
async function submit(): Promise<void> {
  if (busy.value || confirming.value || !practiceId.value) return;
  const unfilled = questions.value.length - answeredCount.value;
  if (unfilled) {
    confirming.value = true;
    try { await ElMessageBox.confirm("还有 " + unfilled + " 题未答，确定提交？", "提交确认"); }
    catch { return; }
    finally { confirming.value = false; }
  }
  await run("正在批改，请稍候", async () => {
    const id = practiceId.value;
    try {
      result.value = await practiceApi.submit({ practiceId: id, answers: questions.value.map(question => ({
        questionId: question.questionId,
        answer: hasAnswer(answers.value[question.questionId]) ? (answers.value[question.questionId] ?? null) : null
      })) }, store.studentId, store.token);
    } catch (error) {
      // 请求可能已提交成功。只读查询原卷，避免因响应丢失再次触发批改。
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const ambiguous = (isAxiosError(error) && (status === undefined || [409, 502, 504].includes(status))) ||
        (error instanceof ApiError && error.code === ErrorCode.CONFLICT);
      if (!ambiguous) throw error;
      const detail = await practiceApi.detail(id, store.studentId, store.token).catch(() => undefined);
      if (!detail || detail.status !== "submitted" || detail.totalScore === null) throw error;
      questions.value = detail.questions;
      result.value = {
        practiceId: id,
        totalScore: detail.totalScore,
        fullScore: detail.fullScore,
        correctCount: detail.answers.filter(answer => answer.isCorrect).length,
        questionCount: detail.questions.length,
        results: detail.answers
      };
    }
    phase.value = "result";
  });
}
async function loadHistory(page = 1): Promise<void> {
  await run("正在加载记录", async () => {
    history.value = await practiceApi.history(store.studentId, props.mode, page, store.token);
  });
}
watch(tab, (value) => {
  if (value === "history") void loadHistory();
});
onMounted(() => {
  if (store.demoMode) {
    courseId.value = demo.course.id;
    void loadCourse();
  }
});
async function openReview(id: string): Promise<void> {
  await run("正在加载回顾", async () => {
    review.value = await practiceApi.detail(id, store.studentId, store.token);
    reviewVisible.value = true;
  });
}
</script>

<style scoped>
.practice-flow { width: min(100%, 1110px); margin: 0 auto; display: grid; gap: var(--space-4); }
.practice-heading, .inline { display: flex; align-items: center; gap: var(--space-3); }
.practice-heading, .spread { justify-content: space-between; }
.practice-heading h1 { margin: 0; font-size: clamp(26px, 4vw, 38px); letter-spacing: -.03em; }
.practice-heading p, .hint { color: var(--ink-2); line-height: 1.6; }
.course-select { width: min(100%, 430px); margin-bottom: var(--space-3); }
.setup-grid, .paper-layout { display: grid; gap: 18px; align-items: start; }
.setup-grid { grid-template-columns: minmax(220px, .82fr) minmax(0, 1.4fr); }
.paper-layout { grid-template-columns: minmax(0, 1fr) 230px; margin-top: 16px; }
.flow-panel { min-width: 0; padding: clamp(16px, 2.2vw, 26px); border: 1px solid var(--border-soft);
  border-radius: var(--radius-card); background: var(--surface); }
.step-header { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; }
.step-header h2, .answer-card h2 { margin: 0; font-size: 17px; }
.step-number { display: grid; place-items: center; flex: 0 0 28px; height: 28px; border-radius: 50%;
  background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 650; }
.course-cards { display: grid; gap: 10px; }
.course-card { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; align-items: center; gap: 10px;
  text-align: left; font: inherit; color: var(--ink); background: var(--surface-2); border: 1px solid transparent;
  border-radius: var(--radius-control); padding: 12px; cursor: pointer; }
.course-card:hover, .course-card--selected { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.course-card__icon { display: grid; place-items: center; height: 38px; border-radius: 8px;
  color: var(--el-color-primary); background: var(--surface); font-size: 19px; }
.course-card__title { line-height: 1.45; font-weight: 600; overflow-wrap: anywhere; }
.course-card__check { color: var(--el-color-primary); }
.step-actions { display: flex; align-items: center; justify-content: flex-end; gap: 14px;
  border-top: 1px solid var(--border-soft); padding-top: 16px; margin-top: 20px; }
.video-list { display: grid; gap: 8px; margin-block: 12px; }
.video-list :deep(.el-checkbox) { height: auto; min-height: 40px; margin-right: 0; padding: 0 10px;
  border-radius: var(--radius-control); background: var(--surface-2); white-space: normal; }
/* 区间中间的课件不可单独取消，仍与两端使用相同的已选颜色。 */
.video-list :deep(.el-checkbox.is-checked) {
  --el-checkbox-disabled-checked-input-fill: var(--el-checkbox-checked-bg-color);
  --el-checkbox-disabled-checked-input-border-color: var(--el-checkbox-checked-input-border-color);
  --el-checkbox-disabled-checked-icon-color: var(--el-checkbox-checked-icon-color);
}
.video-list :deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
  color: var(--el-checkbox-checked-text-color);
}
.material-list { list-style: none; margin: 12px 0; padding: 0; color: var(--ink-2); }
.material-list li { display: flex; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--border-soft); }
.question-card { margin-bottom: var(--space-4); scroll-margin-top: 20px; }
.answer-card { position: sticky; top: 16px; }
.answer-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 14px; }
.answer-grid button { padding: 5px 0; border: 1px solid var(--border-soft); border-radius: 6px;
  color: var(--ink); background: var(--surface-2); cursor: pointer; }
.answer-grid button.answered { color: var(--el-color-primary); background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-5); }
.review-button { margin-top: var(--space-4); }
.el-pagination { margin-top: var(--space-4); }
@media (max-width: 760px) {
  .setup-grid, .paper-layout { grid-template-columns: minmax(0, 1fr); }
  .answer-card { position: static; grid-row: 1; }
}
@media (max-width: 560px) { .practice-heading { align-items: flex-start; } .inline { flex-wrap: wrap; } }
</style>
