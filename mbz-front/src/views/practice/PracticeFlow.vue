<template>
  <main class="practice-flow" :class="{ exam: isExam, compact: phase !== 'setup' && tab === 'current' }">
    <header class="landscape">
      <StudyLandscape class="art" :exam="isExam" />
      <div class="intro">
        <h1>{{ heading }}</h1>
      </div>
    </header>

    <section v-if="!store.studentId && !store.demoMode" class="panel connect">
      <h2>{{ busy ? pendingLabel : '无法读取课程' }}</h2>
      <p class="hint">{{ busy ? '正在查找你的已购课程…' : error || '检查网络连接后再试一次。' }}</p>
      <el-button v-if="sessionExpired" @click="goLogin">重新登录平台</el-button>
      <el-button v-else :loading="busy" @click="loadSession">重新读取课程</el-button>
    </section>

    <el-tabs v-else v-model="tab" class="study-tabs">
      <el-tab-pane name="current" :disabled="busy && tab !== 'current'">
        <template #label><el-icon><EditPen /></el-icon>{{ phase === 'setup' ? '开始' + noun : phase === 'paper' ? '正在作答' : '批改结果' }}</template>
        <div v-if="phase === 'setup'" class="setup-grid">
          <div class="picker">
            <section class="panel courses" :class="{ 'has-course': store.courses.length && !store.demoMode }" aria-labelledby="course-step">
              <div class="inline spread">
                <h2 id="course-step"><span class="step">1</span>选择课程</h2>
                <div v-if="store.demoMode" class="inline hint">测试课程
                  <el-button link type="primary" :disabled="busy" @click="openLiveCourses">连接真实课程</el-button>
                </div>
              </div>
              <el-empty v-if="!store.courses.length" :image-size="70" description="当前账号暂无已购课程" />
              <div v-else-if="store.courses.length === 1" class="current-course">
                <el-icon><Reading /></el-icon>
                <span>{{ store.courses[0]?.title }}</span>
                <el-icon><CircleCheckFilled /></el-icon>
              </div>
              <el-select v-else class="course-picker" filterable
                :model-value="courseId" :disabled="busy" @change="chooseCourse"
                aria-label="选择课程" :placeholder="'搜索或选择课程（共 ' + store.courses.length + ' 门）'"
                no-match-text="没有匹配的课程">
                <template #prefix><el-icon><Search /></el-icon></template>
                <el-option v-for="course in store.courses" :key="course.id" :value="course.id" :label="course.title"
                  style="white-space:normal;height:auto;line-height:1.5;padding-block:9px;overflow-wrap:anywhere" />
              </el-select>
            </section>

            <section v-if="store.courses.length" class="panel range" :class="{ 'is-active': courseId && loadedCourseId === courseId }"
              aria-labelledby="material-step">
              <div class="inline spread">
                <h2 id="material-step"><span class="step">2</span>{{ isExam ? "确认考试范围" : "选择知识点" }}</h2>
                <el-button v-if="!isExam && (selected.length || fullChapterAvailable)" link type="primary"
                  :disabled="busy" @click="selectChapter">{{ selected.length ? "清空选择" : "全选本章" }}</el-button>
              </div>
              <template v-if="courseId && loadedCourseId === courseId">
                <el-select v-if="chapters.length > 1" v-model="chapterId" aria-label="章节"
                  class="course-select" :disabled="busy" @change="selected = []">
                  <el-option v-for="(chapter, index) in chapters" :key="chapter" :value="chapter"
                    :label="chapterLabel(chapter, index)" />
                </el-select>
                <template v-if="isExam">
                  <el-empty v-if="!examMaterials.length" :image-size="66" description="该章节暂无可考内容" />
                  <template v-else>
                    <p class="hint">本章包含以下 {{ examMaterials.length }} 个知识点，考试范围已自动选定。</p>
                    <ul class="material-list">
                      <template v-for="(material, index) in examMaterials" :key="material.videoId">
                        <li class="material-row" :title="material.title">
                          <span aria-hidden="true" class="ordinal" :data-index="serial(index)"></span>
                          <span class="topic-name">{{ displayTitle(material.title, index) }}</span>
                          <el-icon aria-hidden="true"><Check /></el-icon>
                        </li>
                      </template>
                    </ul>
                  </template>
                </template>
                <template v-else>
                  <el-empty v-if="!chapterMaterials.length" :image-size="66" description="本课程暂无可用课件" />
                  <template v-else>
                    <p class="hint">请在同一章节内连续选择课件，累计 45–120 分钟。</p>
                    <div v-if="selected.length" class="mobile-progress">
                      已选 {{ selected.length }} 项 · {{ durationLabel(seconds) }}
                      <el-button link type="primary" @click="showSummary">查看概览<el-icon><Right /></el-icon></el-button>
                    </div>
                    <el-checkbox-group v-model="selected" class="video-list" :disabled="busy" aria-label="练习知识点">
                      <template v-for="(material,index) in chapterMaterials" :key="material.videoId">
                        <el-checkbox :value="material.videoId"
                          :title="material.title" :aria-label="material.title"
                          @click.capture="guardMaterial(material, index, $event)"
                          @keydown.capture="guardMaterialKey(material, index, $event)">
                          <span class="ordinal" aria-hidden="true" :data-index="serial(index)"></span>
                          <span class="topic-name">{{ displayTitle(material.title, index) }}</span>
                          <span class="row-meta">
                            <small v-if="material.courseDocument.trim()" class="duration">
                              <el-icon><Clock /></el-icon>{{ durationLabel(material.durationSeconds) }}
                            </small>
                            <small v-else class="missing">缺少课件</small>
                          </span>
                        </el-checkbox>
                      </template>
                    </el-checkbox-group>
                    <p v-if="missingDocumentCount" class="hint missing-hint">
                      其中 {{ missingDocumentCount }} 个知识点在课程平台没有正文，标记为「缺少课件」，暂不能用于练习。
                    </p>
                  </template>
                </template>
              </template>
              <el-skeleton v-else-if="busy" animated :rows="3" />
              <div v-else class="waiting">
                <el-icon><Reading /></el-icon>
                <span>{{ courseId ? '课程素材加载失败' : '请先选择课程' }}</span>
                <el-button v-if="courseId && !sessionExpired" @click="loadCourse">重试加载素材</el-button>
                <el-button v-else-if="!courseId && store.courses.length === 1" @click="selectFirstCourse">选择这门课程</el-button>
              </div>
            </section>
          </div>

          <aside ref="summary" class="panel summary" :aria-label="noun + '概览'">
            <h2><el-icon><DataAnalysis /></el-icon>{{ noun }}概览</h2>
            <div class="metrics">
              <div><small>{{ isExam ? '覆盖知识点' : '已选知识点' }}</small>
                <strong>{{ isExam ? examMaterials.length : selectedRows.length }}</strong> 个</div>
              <div><small>{{ isExam ? '试卷满分' : '课件时长' }}</small>
                <strong>{{ isExam ? 100 : Math.floor(seconds / 60) }}</strong> {{ isExam ? '分' : '分钟' }}</div>
            </div>
            <div v-if="!isExam" class="meter" :class="{ exceeded: seconds > 7200, ready: canStart }">
              <div class="track"><i :style="{ width: Math.min(100, seconds / 72) + '%' }"></i></div>
              <div class="scale"><span>0</span><span>45</span><span>120 分钟</span></div>
              <p aria-live="polite">{{ selected.length ? durationMessage : '选择至少 45 分钟的课件即可开始' }}</p>
            </div>
            <div class="facts">
              <div v-if="isExam"><el-icon><Collection /></el-icon>考试范围<b>{{ chapterId && chapters.includes(chapterId) ? '第 ' + (chapters.indexOf(chapterId) + 1) + ' 章' : '待选择' }}</b></div>
              <div><el-icon><Calendar /></el-icon>每日上限<b>{{ isExam ? 1 : 2 }} 次</b></div>
              <div><el-icon><DocumentChecked /></el-icon>批改方式<b>交卷后自动批改</b></div>
            </div>
            <el-button class="primary-action" type="primary" :loading="busy" :disabled="!canStart" @click="start">
              {{ busy ? pendingLabel : isExam ? "生成试卷" : "生成练习" }}<el-icon v-if="!busy"><Right /></el-icon>
            </el-button>
            <el-button v-if="hasUnfinished" class="continue" :disabled="busy" @click="continuePaper">
              <el-icon><RefreshLeft /></el-icon>继续未交卷{{ noun }}
            </el-button>
            <div v-else-if="pendingFailed" class="hint" role="status">
              暂时无法确认有无待交卷记录。
              <el-button link type="primary" :disabled="busy" :loading="checkingPending" @click="refreshPending">重查未交卷{{ noun }}</el-button>
            </div>
          </aside>
        </div>

        <div v-else-if="phase === 'paper'" class="paper-layout">
          <div class="questions">
            <div v-if="busy" class="grading-banner" role="status">
              <el-icon class="is-loading"><Loading /></el-icon>
              {{ pendingLabel }}
            </div>
            <article v-for="(question, index) in publicQuestions" :id="'question-' + question.questionId"
              :key="question.questionId" class="panel question-card">
              <header class="inline">
                <strong>第 {{ index + 1 }} 题</strong>
                <span class="type-chip">{{ typeDifficulty(question) }}</span>
                <el-icon v-if="hasAnswer(answers[question.questionId])" aria-label="已答"><CircleCheckFilled /></el-icon>
              </header>
              <QuestionRenderer :question="question" :model-value="answers[question.questionId]" :readonly="busy"
                @update:model-value="answers[question.questionId] = $event" />
            </article>
            <el-button class="primary-action" type="primary" :loading="busy" :disabled="confirming" @click="submit">
              {{ busy ? pendingLabel : '提交作答' }}
            </el-button>
          </div>
          <aside class="panel answer-card" aria-label="答题卡">
            <div class="inline spread"><h2>答题卡</h2><b>作答 {{ answeredCount }} / {{ questions.length }} 题</b></div>
            <div class="track"><i :style="{width: answeredCount / questions.length * 100 + '%'}"></i></div>
            <p v-if="difficultySummary" class="hint">难度分布：{{ difficultySummary }}</p>
            <p class="hint draft" role="status">{{ draftMessage }}</p>
            <div class="answer-grid">
              <button v-for="(question, index) in questions" :key="question.questionId" type="button"
                :class="{ answered: hasAnswer(answers[question.questionId]) }"
                :aria-label="'第 ' + (index + 1) + ' 题，' + (hasAnswer(answers[question.questionId]) ? '已答' : '未答')"
                @click="revealQuestion(question.questionId)">{{ index + 1 }}</button>
            </div>
            <p class="hint">已答 {{ answeredCount }} 题 · 未答 {{ questions.length - answeredCount }} 题</p>
            <el-button class="primary-action" type="primary" :loading="busy" :disabled="confirming" @click="submit">
              {{ busy ? pendingLabel : '提交作答' }}
            </el-button>
          </aside>
        </div>
        <section v-else-if="result" class="results">
          <div class="panel results-head">
            <div class="inline spread">
              <h2 class="results-heading">
                <span class="results-heading__icon" aria-hidden="true"><el-icon><Trophy /></el-icon></span>
                成绩概览
              </h2>
              <div class="inline">
                <el-button @click="router?.push('/analytics')">查看学情报告</el-button>
                <el-button type="primary" class="back-course" :icon="RefreshLeft" @click="returnToCourses">返回选课</el-button>
              </div>
            </div>
            <div v-if="difficultyParts.length" class="difficulty-chips">
              <span class="difficulty-chips__label">难度分布</span>
              <span v-for="part in difficultyParts" :key="part.level" class="difficulty-chip" :data-level="part.level">
                {{ part.level }}<b>{{ part.count }}</b>
              </span>
            </div>
            <ResultPanel class="summary-only" :results="readableResults" :total-score="result.totalScore"
              :full-score="result.fullScore" :correct-count="result.correctCount" :question-count="result.questionCount" />
          </div>
          <div class="question-filter" role="group" aria-label="筛选批改结果">
            <button type="button" :aria-pressed="!missedResults" @click="missedResults = false">
              全部题目 <b>{{ resultItems.length }}</b>
            </button>
            <button type="button" :aria-pressed="missedResults" :disabled="!missedCount" @click="missedResults = true">
              未满分 <b>{{ missedCount }}</b>
            </button>
          </div>
          <article v-for="item in visibleResults" :key="item.question.questionId"
            class="panel question-card result-question"
            :class="'result-question--' + statusOf(item).tone">
            <header class="result-question__head">
              <div class="result-question__meta">
                <strong>第 {{ item.index + 1 }} 题</strong>
                <span class="type-chip">{{ typeDifficulty(item.question) }}</span>
              </div>
              <div class="result-question__verdict">
                <el-tag class="result-status" :type="statusOf(item).type" effect="light" round>
                  {{ statusOf(item).label }}
                </el-tag>
                <b class="result-question__score">{{ item.grade?.score ?? 0 }} 分</b>
              </div>
            </header>
            <QuestionRenderer :question="publicQuestion(item.question)" :model-value="item.answer" readonly
              :review="reviewState(item.question, item.answer, item.rawGrade)" />
            <div v-if="showFeedback(item) || item.grade?.explanation" class="result-note result-note--review">
              <div v-if="showFeedback(item)" class="result-note__section">
                <span class="result-note__label"><el-icon><ChatLineSquare /></el-icon>批改点评</span>
                <p>{{ item.grade?.feedback }}</p>
              </div>
              <div v-if="item.grade?.explanation" class="result-note__section">
                <span class="result-note__label"><el-icon><Reading /></el-icon>解析</span>
                <p>{{ item.grade.explanation }}</p>
              </div>
            </div>
            <div v-if="item.grade?.reference && (item.question.questionType !== 'multi_choice' || !referenceIndexes(item.question, item.rawGrade).length)" class="result-note result-note--answer">
              <span class="result-note__label"><el-icon><CircleCheckFilled /></el-icon>参考答案</span>
              <p>{{ item.grade.reference }}</p>
            </div>
            <button type="button" class="text-link ask-tutor" @click="explain(item.question, item.index, result?.practiceId)">
              <ChatLineSquare /> 请助教讲解这道题
            </button>
          </article>
        </section>
      </el-tab-pane>

      <el-tab-pane name="history" :disabled="busy && tab !== 'history'">
        <template #label><el-icon><Clock /></el-icon>{{ noun }}记录</template>
        <section class="panel records" v-loading="busy">
          <div class="inline spread"><h2>已提交的{{ noun }}</h2><small v-if="history">共 {{ history.total }} 份</small></div>
          <div v-for="row in history?.items" :key="row.practiceId" class="record">
            <span class="book"><el-icon><Document /></el-icon></span>
            <div><strong>{{ row.courseTitle || title }}</strong><small>{{ formatDate(row.submittedAt) }} · {{ row.questionCount }} 题</small></div>
            <span class="mark"><strong>{{ row.totalScore ?? '—' }}</strong> / {{ row.fullScore }}</span>
            <el-button text type="primary" @click="openReview(row.practiceId)">回顾<el-icon><ArrowRight /></el-icon></el-button>
          </div>
          <el-empty v-if="!history?.items.length && !busy" :image-size="96" :description="historyRetryPage ? '记录加载失败' : '暂无已提交记录'">
            <el-button v-if="historyRetryPage" @click="loadHistory(historyRetryPage)">重新加载</el-button>
            <el-button v-else @click="tab = 'current'">{{ phase === 'setup' ? '开始' + noun : '返回' + noun }}</el-button>
          </el-empty>
          <el-pagination v-if="history && history.total > history.pageSize" :current-page="history.page" :page-size="history.pageSize"
            :total="history.total" :pager-count="5" layout="prev, pager, next" @current-change="loadHistory" />
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="reviewVisible" title="逐题回顾" class="review-dialog" @opened="focusReview" width="min(860px, 94vw)" top="6vh" destroy-on-close>
      <template v-if="review">
        <div class="review-score inline spread"><strong>{{ review.courseTitle || title }}</strong><b>{{ review.totalScore ?? "—" }} / {{ review.fullScore }}</b></div>
        <div class="inline spread review-filter">
          <small>共 {{ reviewItems.length }} 题 · 未满分 {{ missedItems.length }} 题</small>
          <button type="button" class="review-toggle" :aria-pressed="onlyMissed" :disabled="!missedItems.length"
            @click="onlyMissed = !onlyMissed"><el-icon><Filter /></el-icon>{{ onlyMissed ? '查看全部' : '只看未满分' }}</button>
        </div>
        <p v-if="reviewDifficultySummary" class="hint review-levels">难度分布：{{ reviewDifficultySummary }}</p>
        <el-collapse v-model="expandedQuestions">
          <el-collapse-item v-for="item in onlyMissed ? missedItems : reviewItems" :key="item.question.questionId"
            :name="item.question.questionId" :data-review-item="item.index + 1">
            <template #title>
              <span class="review-title">
                <b>第 {{ item.index + 1 }} 题</b>
                <span class="review-stem" :title="item.question.stem">{{ item.question.stem }}</span>
                <span class="type-chip">{{ typeDifficulty(item.question) }}</span>
                <el-tag class="result-status" size="small" :type="statusOf(item).type" effect="light" round>
                  {{ statusOf(item).label }}
                </el-tag>
                <em :class="{ missed: statusOf(item).tone === 'wrong' || statusOf(item).tone === 'skipped' }">{{ item.grade?.score ?? 0 }} 分</em>
              </span>
            </template>
            <QuestionRenderer :question="publicQuestion(item.question)" :model-value="item.answer" readonly
              :review="reviewState(item.question, item.answer, item.rawGrade)" />
            <div v-if="showFeedback(item) || item.grade?.explanation" class="result-note result-note--review">
              <div v-if="showFeedback(item)" class="result-note__section">
                <span class="result-note__label"><el-icon><ChatLineSquare /></el-icon>批改点评</span>
                <p>{{ item.grade?.feedback }}</p>
              </div>
              <div v-if="item.grade?.explanation" class="result-note__section">
                <span class="result-note__label"><el-icon><Reading /></el-icon>解析</span>
                <p>{{ item.grade.explanation }}</p>
              </div>
            </div>
            <div v-if="item.grade?.reference && (item.question.questionType !== 'multi_choice' || !referenceIndexes(item.question, item.rawGrade).length)" class="result-note result-note--answer">
              <span class="result-note__label"><el-icon><CircleCheckFilled /></el-icon>参考答案</span>
              <p>{{ item.grade.reference }}</p>
            </div>
            <button type="button" class="text-link ask-tutor" @click="explain(item.question, item.index, review.practiceId)">
              <ChatLineSquare /> 请助教讲解这道题
            </button>
          </el-collapse-item>
        </el-collapse>
      </template>
    </el-dialog>
  </main>
</template>

<script setup lang="ts">
import { isAxiosError } from "axios";
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { routerKey } from "vue-router";
import { useTeachingStore } from "@/stores/teaching";
import StudyLandscape from "./StudyLandscape.vue";
import { ArrowRight, Calendar, ChatLineSquare, Check, CircleCheckFilled, Clock, Collection, DataAnalysis,
  Document, DocumentChecked, EditPen, Filter, Loading, Reading, RefreshLeft, Right, Search, Trophy } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { ApiError, ErrorCode } from "@/api/http";

import { practiceApi } from "@/api/practice";
import { practiceCatalog, type CourseMaterial } from "@/api/practiceCatalog";
import QuestionRenderer from "@/components/QuestionRenderer.vue";
import ResultPanel from "@/components/ResultPanel.vue";
import { usePortalStore } from "@/stores/portal";
import { usePracticeStore } from "@/stores/practice";
import type { AnswerValue, GradeResult, Question } from "@/types";
import type {
  PracticeDetailResponse, PracticeHistoryResponse, PracticeStartResponse, PracticeSubmitResponse
} from "@/types/practice";
import { durationAllowed, publicQuestion, readableGrade, tutorQuestion } from "./practiceReview";
import { clearDrafts, draftKey, loadDraft, saveDraft } from "./answerDraft";
import demo from "./demoCatalog.json";

const props = defineProps<{ mode: "practice" | "chapter_exam" }>();
const router = inject(routerKey, null);
const store = usePracticeStore();
const teaching = useTeachingStore();

function explain(question: Question, index: number, id?: string) {
  const path = isExam.value ? "/exam" : "/practice";
  teaching.prepare(tutorQuestion(question), "返回第 " + (index + 1) + " 题", {
    path,
    query: id ? { review: id, item: String(index + 1) } : { history: "1" }
  });
  void router?.push("/chat?tab=teaching");
}
const portal = usePortalStore();
const sessionExpired = ref(false);
const isExam = computed(() => props.mode === "chapter_exam");
const summary = ref<HTMLElement>();
function showSummary(): void {
  summary.value?.scrollIntoView({ block: "end" });
}
const title = computed(() => isExam.value ? "章节考试" : "自主练习");
const typeLabels = { multi_choice: "不定项选择", short_answer: "论述", code_fill: "代码填空", scenario: "场景分析" };
const courseId = ref("");
const loadedCourseId = ref("");
const chapterId = ref("");
const tab = ref("current");
const phase = ref<"setup" | "paper" | "result">("setup");
const noun = computed(() => isExam.value ? "考试" : "练习");
const heading = computed(() => {
  if (tab.value === "history") return noun.value + "记录";
  if (phase.value === "paper") return title.value + " · 作答中";
  if (phase.value === "result") return noun.value + "已完成";
  return isExam.value ? "检验章节掌握度" : "定制你的练习";
});
const serial = (index: number) => String(index + 1).padStart(2, "0");
function displayTitle(value: string, index: number): string {
  return value.trim().replace(/^\d+\s*、\s*/, "") || "知识点 " + (index + 1);
}
const catalogRows = ref<CourseMaterial[]>([]);
const availableDurations = ref<Record<string, number>>({});
const selected = ref<string[]>([]);
const busy = ref(false);
const confirming = ref(false);
const hasUnfinished = ref(false);
const pendingFailed = ref(false);
const checkingPending = ref(false);
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
const pendingLabel = ref("");
const error = ref("");
const practiceId = ref("");
const questions = ref<Question[]>([]);
const answers = ref<Record<string, AnswerValue>>({});
const draftMessage = ref("");
let activeDraft = "";
function openPaper(paper: Pick<PracticeStartResponse, "practiceId" | "questions" | "difficultyDistribution">): void {
  practiceId.value = paper.practiceId;
  questions.value = paper.questions;
  difficultyDistribution.value = paper.difficultyDistribution ?? {};
  activeDraft = draftKey(store.studentId, props.mode, paper.practiceId);
  const restored = loadDraft(activeDraft, publicQuestions.value);
  answers.value = {
    ...Object.fromEntries(publicQuestions.value.filter(q => q.questionType === "code_fill")
      .map(q => [q.questionId, [...(q.blanks ?? [])]])),
    ...restored
  };
  draftMessage.value = Object.keys(restored).length
    ? "已恢复本标签页草稿，请核对后提交。"
    : "作答草稿仅在本标签页保留，12 小时内可恢复。";
  phase.value = "paper";
}

function persistDraft(): void {
  if (phase.value !== "paper" || !activeDraft ||
      activeDraft !== draftKey(store.studentId, props.mode, practiceId.value)) return;
  if (!saveDraft(activeDraft, answers.value)) draftMessage.value = "草稿保存失败，请勿刷新或关闭页面。";
}
watch(answers, persistDraft, { deep: true, flush: "sync" });
watch(() => store.studentId, () => resetSession(), { flush: "sync" });
const result = ref<PracticeSubmitResponse>();
const history = ref<PracticeHistoryResponse>();
const historyRetryPage = ref<number>();
const review = ref<PracticeDetailResponse>();
const missedResults = ref(false);
const reviewVisible = ref(false);
const expandedQuestions = ref<string[]>([]);
let focusIndex = 0;
function focusReview() {
  if (focusIndex) {
    document.querySelector<HTMLElement>(`[data-review-item="${focusIndex}"]`)?.scrollIntoView?.({ block: "nearest" });
    focusIndex = 0;
  }
}
const onlyMissed = ref(false);
const difficultyDistribution = ref<Record<string, number>>({});
const difficultyParts = computed(() =>
  Object.entries(difficultyDistribution.value)
    .filter(([level, count]) => count > 0 && level !== "未知")
    .map(([level, count]) => ({ level, count }))
);
const difficultySummary = computed(() =>
  difficultyParts.value.map(part => part.level + " " + part.count).join(" · ")
);
const reviewDifficultySummary = computed(() => {
  const distribution = review.value?.difficultyDistribution ?? {};
  return Object.entries(distribution)
    .filter(([level, count]) => count > 0 && level !== "未知")
    .map(([level, count]) => level + " " + count)
    .join(" · ");
});
const eligible = computed(() => catalogRows.value.flatMap(row =>
  Object.hasOwn(availableDurations.value, row.videoId)
    ? [{ ...row, durationSeconds: availableDurations.value[row.videoId]! }] : []
));
const chapterSources = computed(() => isExam.value ? catalogRows.value : eligible.value);
const chapters = computed(() => [...new Set(chapterSources.value.map(row => row.chapterId).filter(Boolean))]);
function chapterLabel(id: string, index: number): string {
  const firstTitle = chapterSources.value.find(row => row.chapterId === id)?.title;
  return "章节 " + (index + 1) + (firstTitle ? " · " + firstTitle : "");
}
const chapterMaterials = computed(() => eligible.value.filter(row => row.chapterId === chapterId.value));
const missingDocumentCount = computed(() =>
  chapterMaterials.value.filter(row => !row.courseDocument.trim()).length
);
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
const examMaterials = computed(() => catalogRows.value.filter(row =>
  row.chapterId === chapterId.value && row.summary.trim()
));

const canStart = computed(() => !!courseId.value && loadedCourseId.value === courseId.value && (isExam.value
  ? examMaterials.value.length > 0 && !!chapterId.value
  : continuousSelection.value && durationAllowed(seconds.value)));
const durationMessage = computed(() => {
  const prefix = "已选 " + durationLabel(seconds.value);
  if (durationAllowed(seconds.value)) return prefix + "，可以生成练习";
  const tooShort = seconds.value < 2700;
  const difference = tooShort ? 2700 - seconds.value : seconds.value - 7200;
  const amount = difference < 60 ? "不到 1 分钟" : durationLabel(Math.ceil(difference));
  return prefix + (tooShort ? "，还差 " : "，超出 ") + amount;
});
const publicQuestions = computed(() => questions.value.map(publicQuestion));
const answeredCount = computed(() => questions.value.filter(item => hasAnswer(answers.value[item.questionId])).length);
const readableResults = computed(() => (result.value?.results ?? []).map(grade =>
  readableGrade(grade, questions.value.find(question => question.questionId === grade.questionId))
));
const resultItems = computed(() => questions.value.map((question, index) => {
  const rawGrade = result.value?.results.find(item => item.questionId === question.questionId);
  return {
    index,
    question,
    answer: answers.value[question.questionId] ?? null,
    grade: rawGrade ? readableGrade(rawGrade, question) : undefined,
    rawGrade
  };
}));
const missedQuestions = computed(() => resultItems.value.filter(item => !item.grade?.isCorrect));
const missedCount = computed(() => missedQuestions.value.length);
const visibleResults = computed(() => missedResults.value ? missedQuestions.value : resultItems.value);
const reviewItems = computed(() => (review.value?.questions ?? []).map((question, index) => {
  const row = review.value?.answers.find(answer => answer.questionId === question.questionId);
  return {
    index,
    question,
    answer: row?.answer ?? null,
    grade: row ? readableGrade(row, question) : undefined,
    rawGrade: row
  };
}));

const missedItems = computed(() => reviewItems.value.filter(item => !item.grade?.isCorrect));

function durationLabel(value: number): string {
  const total = Math.floor(value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return seconds ? `${minutes}分${seconds}秒` : `${minutes}分钟`;
}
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

/** 同一时间只显示一条原因提示，重复点击不叠加，也不显示计数角标。 */
let materialNoticeOpen = false;
function showMaterialNotice(message: string): void {
  if (materialNoticeOpen) return;
  materialNoticeOpen = true;
  ElMessage({
    type: "warning",
    duration: 1600,
    message,
    onClose: () => { materialNoticeOpen = false; }
  });
}

function guardMaterial(material: CourseMaterial, index: number, event: Event): void {
  if (canToggleMaterial(material, index)) return;
  event.preventDefault();
  event.stopPropagation();
  showMaterialNotice(
    material.courseDocument.trim() ? "请在同一章节内连续选择课件" : "缺少课件，无法选择该知识点"
  );
}

function guardMaterialKey(material: CourseMaterial, index: number, event: KeyboardEvent): void {
  if (event.key === " " || event.key === "Enter") guardMaterial(material, index, event);
}
function revealQuestion(id: string): void { document.getElementById("question-" + id)?.scrollIntoView({ block: "start" }); }
function hasAnswer(value?: AnswerValue | null): boolean {
  if (typeof value === "string") return !!value.trim();
  return Array.isArray(value) && value.some(item => typeof item === "number" || !!item.trim());
}

/** 客观题判分反馈只有固定短语，用状态标签表达，正文不再重复一遍。 */
const GENERIC_FEEDBACK = new Set(["回答正确", "回答错误", "未作答", "批改未完成，请重新提交"]);
function statusOf(item: { grade?: GradeResult; answer?: AnswerValue | null }): {
  label: string;
  type: "success" | "warning" | "danger" | "info";
  tone: "correct" | "partial" | "wrong" | "skipped";
} {
  if (!item.grade) return { label: "未批改", type: "info", tone: "skipped" };
  if (!hasAnswer(item.answer)) return { label: "未作答", type: "info", tone: "skipped" };
  if (item.grade.isCorrect) return { label: "回答正确", type: "success", tone: "correct" };
  if (item.grade.score > 0) return { label: "部分正确", type: "warning", tone: "partial" };
  return { label: "回答错误", type: "danger", tone: "wrong" };
}

/** 题型与难度合并成一个标签，避免两个标签并排占宽。 */
function typeDifficulty(question: Question): string {
  const label = typeLabels[question.questionType];
  const level = question.difficulty;
  return level && level !== "未知" ? label + " · " + level : label;
}

function showFeedback(item: { grade?: GradeResult }): boolean {
  const text = item.grade?.feedback?.trim();
  return !!text && !GENERIC_FEEDBACK.has(text);
}

/** 发卷时题面不返回答案，正确下标优先取题面，其次解析判分器返回的 JSON。 */
function referenceIndexes(question: Question, grade?: GradeResult): number[] {
  if (question.referenceAnswer?.indexes?.length) return question.referenceAnswer.indexes;
  if (!grade?.reference) return [];
  try {
    return (JSON.parse(grade.reference) as { indexes?: number[] }).indexes ?? [];
  } catch {
    return [];
  }
}

/** 回顾态交给公共渲染组件：正确选项标绿、学生错选的选项标红。 */
function reviewState(question: Question, answer?: AnswerValue | null, grade?: GradeResult): {
  selected: number[];
  correct: number[];
  answered: boolean;
} | undefined {
  const correct = referenceIndexes(question, grade);
  if (!correct.length) return undefined;
  const selected = Array.isArray(answer) && answer.every(item => typeof item === "number")
    ? [...answer] as number[] : [];
  return { selected, correct, answered: hasAnswer(answer) };
}
function formatDate(value?: string | null): string { return value ? new Date(value).toLocaleString("zh-CN") : "—"; }

/** 网络失败时保留当前试卷与作答，允许用户重试。 */
async function run(label: string, work: () => Promise<void>): Promise<void> {
  if (disposed || busy.value) return;
  const token = portal.token;
  const account = portal.account;
  busy.value = true;
  pendingLabel.value = label;
  error.value = "";
  sessionExpired.value = false;
  try { await work(); } catch (cause) {
    if (disposed || token !== portal.token || account !== portal.account) return;
    const response = isAxiosError(cause) ? cause.response : undefined;
    const message = response?.data?.message || (cause instanceof Error ? cause.message : "");
    if (response?.status === 401 || response?.data?.code === ErrorCode.UNAUTHORIZED ||
        (cause instanceof ApiError && cause.code === ErrorCode.UNAUTHORIZED)) {
      error.value = "登录会话已失效，请重新登录平台";
      sessionExpired.value = true;
      void ElMessageBox.confirm(error.value, "提示", {
        confirmButtonText: "重新登录平台",
        showCancelButton: false,
        closeOnClickModal: false,
        closeOnPressEscape: false
      }).then(() => {
        if (!disposed && token === portal.token && account === portal.account) goLogin();
      }).catch(() => {});
    } else {
      // 代理误连到不提供练习路由的服务时，框架只会返回通用的 Not Found。
      if (message === "Not Found" || (response?.status === 404 && !response.data?.message)) {
        error.value = "练习服务暂不可用，请稍后重试或联系管理员检查服务配置";
      } else if (isAxiosError(cause) && !response?.data?.message) {
        error.value = "服务暂时不可用，请稍后重试";
      } else error.value = message || "操作失败，请重试";
      showErrorToast(error.value);
    }
  } finally { busy.value = false; }
}

function showErrorToast(message: string): void {
  ElMessage({ type: "error", message, duration: 4000, showClose: true });
}

function goLogin(): void {
  const current = window.location.pathname + window.location.search;
  portal.logout();
  window.location.assign("/login?redirect=" + encodeURIComponent(current));
}

/** 直接复用平台登录时拿到的上游 token，不再重复登录课程平台。 */
async function refreshPending(): Promise<void> {
  const student = store.studentId;
  if (disposed || checkingPending.value) return;
  if (!student) {
    hasUnfinished.value = false;
    return;
  }
  checkingPending.value = true;
  try {
    const status = await practiceApi.pending(store.studentId, props.mode, store.token);
    if (student !== store.studentId || phase.value !== "setup") return;
    hasUnfinished.value = status.hasPending;
    pendingFailed.value = false;
  } catch {
    if (student === store.studentId && phase.value === "setup") pendingFailed.value = true;
  } finally {
    checkingPending.value = false;
  }
}

async function loadSession(): Promise<void> {
  await run("正在读取课程平台会话", async () => {
    await store.connect();
  });
  if (!disposed && !error.value && store.studentId) await initializeTask();
}
function resetPaper(): void {
  activeDraft = "";
  practiceId.value = "";
  questions.value = [];
  answers.value = {};
  difficultyDistribution.value = {};
  result.value = undefined;
  missedResults.value = false;
  phase.value = "setup";
}
function returnToCourses(): void {
  resetPaper();
  // 从学习首页续答时没有经过选课步骤，或原卷与上次加载的课程不同。
  if (!store.courses.some(course => course.id === courseId.value)) courseId.value = "";
  if (!courseId.value) selectFirstCourse();
  else if (loadedCourseId.value !== courseId.value) void loadCourse();
}
async function openLiveCourses(): Promise<void> {
  store.requestLiveCourses();
  disconnect();
  await loadSession();
}

function disconnect(): void {
  store.disconnect();
  resetSession();
}
function resetSession(): void {
  resetPaper();
  hasUnfinished.value = false;
  pendingFailed.value = false;
  courseId.value = "";
  loadedCourseId.value = "";
  catalogRows.value = [];
  availableDurations.value = {};
  selected.value = [];
  history.value = undefined;
  historyRetryPage.value = undefined;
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
  const student = store.studentId;
  await run("正在加载课程素材", async () => {
    const [materials, availability] = await Promise.all([
      store.demoMode && id === demo.course.id ? Promise.resolve(demo.materials)
        : practiceCatalog.materials(id, store.token),
      isExam.value ? Promise.resolve({ videos: [] }) : practiceApi.available(store.studentId, id, store.token)
    ]);
    if (student !== store.studentId || courseId.value !== id) return;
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
  const detail = await practiceApi.current(student, props.mode, token);
  const paper = detail?.status === "in_progress" && detail.questions.length
    ? detail : await practiceApi.pendingPaper(student, props.mode, token);
  if (!paper?.questions.length || phase.value !== "setup" ||
      store.studentId !== student || store.token !== token) return false;
  courseId.value = detail?.courseId ?? courseId.value;
  openPaper(paper);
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
        ? await practiceApi.exam({ ...data, chapterId: chapterId.value, videos: examMaterials.value.map(
          ({ videoId, title, summary }) => ({ videoId, title, summary })) }, store.token)
        : await practiceApi.start({ ...data, courseDocument: selectedRows.value.map(row => row.courseDocument).join("\n"),
          videos: selectedRows.value.map(row => ({ videoId: row.videoId })) }, store.token);
    } catch (error) {
      // 考试冲突可能来自另一个章节，仅在用户主动继续时恢复原卷。
      const conflict = (error instanceof ApiError && error.code === ErrorCode.CONFLICT) ||
        (isAxiosError(error) && error.response?.status === 409);
      if (conflict && store.studentId === data.studentId && !disposed) {
        if (!isExam.value && await resumeCurrent()) return;
        void refreshPending();
      }
      throw error;
    }
    if (store.studentId !== data.studentId) return;
    if (!paper.questions.length) throw new Error("未生成有效题目，请刷新素材后重试");
    openPaper(paper);
  });
}

async function continuePaper(): Promise<void> {
  await run("正在查找未交卷试卷，请稍候", async () => {
    if (!await resumeCurrent()) hasUnfinished.value = false;
  });
}
async function submit(): Promise<void> {
  if (busy.value || confirming.value || !practiceId.value) return;
  const student = store.studentId;
  const paperId = practiceId.value;
  const unfilled = questions.value.length - answeredCount.value;
  if (unfilled) {
    confirming.value = true;
    try { await ElMessageBox.confirm("还有 " + unfilled + " 题未答，确定提交？", "提交确认"); }
    catch { return; }
    finally { confirming.value = false; }
  }
  if (student !== store.studentId || paperId !== practiceId.value) return;
  await run("正在批改，请稍候", async () => {
    const id = practiceId.value;
    persistDraft();
    const submittedDraft = activeDraft;
    try {
      const graded = await practiceApi.submit({ practiceId: id, answers: questions.value.map(question => ({
        questionId: question.questionId,
        answer: hasAnswer(answers.value[question.questionId]) ? (answers.value[question.questionId] ?? null) : null
      })) }, student, store.token);
      if (student !== store.studentId || submittedDraft !== activeDraft) return;
      result.value = graded;
    } catch (error) {
      // 请求可能已提交成功。只读查询原卷，避免因响应丢失再次触发批改。
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const ambiguous = (isAxiosError(error) && (status === undefined || [409, 502, 504].includes(status))) ||
        (error instanceof ApiError && error.code === ErrorCode.CONFLICT);
      if (student !== store.studentId) return;
      if (!ambiguous) throw error;
      const detail = await practiceApi.detail(id, store.studentId, store.token).catch(() => undefined);
      if (student !== store.studentId || submittedDraft !== activeDraft) return;
      if (!detail || detail.status !== "submitted" || detail.totalScore === null) throw error;
      questions.value = detail.questions;
      // 相同试卷可能已经在另一标签页交卷，回顾以最终保存的答案为准。
      const submittedAnswers: Record<string, AnswerValue> = {};
      for (const row of detail.answers) {
        if (row.answer != null) submittedAnswers[row.questionId] = row.answer;
      }
      answers.value = submittedAnswers;
      result.value = {
        practiceId: id,
        totalScore: detail.totalScore,
        fullScore: detail.fullScore,
        correctCount: detail.answers.filter(answer => answer.isCorrect).length,
        questionCount: detail.questions.length,
        results: detail.answers
      };
    }
    clearDrafts(submittedDraft);
    if (submittedDraft !== activeDraft) return;
    activeDraft = "";
    hasUnfinished.value = false;
    pendingFailed.value = false;
    phase.value = "result";
  });
}
async function loadHistory(page = 1): Promise<void> {
  await run("正在加载记录", async () => {
    const student = store.studentId;
    try {
      const records = await practiceApi.history(student, props.mode, page, store.token);
      if (student !== store.studentId) return;
      history.value = records;
      historyRetryPage.value = undefined;
    } catch (cause) {
      // 列表和回顾详情分别获取。详情成功不能清掉列表失败的重试入口。
      if (student !== store.studentId) return;
      history.value = undefined;
      historyRetryPage.value = page;
      throw cause;
    }
  });
}
let openedFromHome = false;
watch(tab, async (value) => {
  if (!sessionExpired.value) error.value = "";
  if (value === "history") {
    await loadHistory();
    const id = router?.currentRoute.value.query.review;
    if (!openedFromHome && typeof id === "string" && id && !sessionExpired.value && store.studentId) {
      openedFromHome = true;
      await openReview(id, Number(router?.currentRoute.value.query.item));
    }
  } else if (phase.value === "setup") {
    selectFirstCourse();
    void refreshPending();
  }
});
function selectFirstCourse() {
  const [first] = store.courses;
  if (first && !courseId.value) chooseCourse(first.id);
}

/** 首页可以带来课程、未交卷任务或某次复盘。课程必须在当前登录者的已购列表里。 */
async function initializeTask() {
  const query = router?.currentRoute.value.query ?? {};
  if (query.resume === "1") {
    await continuePaper();
    if (disposed || phase.value === "paper" || sessionExpired.value) return;
  }
  if (query.history === "1" || typeof query.review === "string") {
    tab.value = "history";
    return;
  }
  const chosen = store.courses.find(course => course.id === query.course);
  if (chosen) chooseCourse(chosen.id);
  else if (query.course) {
    error.value = "没有找到这门已购课程，请重新选择。";
    showErrorToast(error.value);
  } else selectFirstCourse();
  await refreshPending();
}
onMounted(() => {
  if (!store.studentId && !store.demoMode) void loadSession();
  else void initializeTask();
});
watch(phase, () => {
  window.scrollTo(0, 0);
}, { flush: "post" });
async function openReview(id: string, item = 0): Promise<void> {
  await run("正在加载回顾", async () => {
    const student = store.studentId;
    const detail = await practiceApi.detail(id, student, store.token);
    if (student !== store.studentId) return;
    if (detail.studentId !== student || detail.practiceId !== id || detail.sessionType !== props.mode) {
      throw new Error("这份试卷不在当前记录中，请从列表重新选择");
    }
    if (detail.status !== "submitted") throw new Error("这份试卷尚未交卷，请先继续作答");
    onlyMissed.value = false;
    focusIndex = Number.isInteger(item) && item > 0 && item <= detail.questions.length ? item : 0;
    expandedQuestions.value = focusIndex ? [detail.questions[focusIndex - 1].questionId] : [];
    review.value = detail;
    reviewVisible.value = true;
  });
}
</script>

<style scoped src="./practiceFlow.css"></style>
