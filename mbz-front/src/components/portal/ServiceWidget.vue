<template>
  <div class="service-widget">
    <section v-show="open" id="service-panel" ref="panelRef" class="service-panel"
      role="dialog" aria-label="课程咨询" @keydown.esc="minimize">
      <header class="service-panel__head">
        <img src="/mark.svg" alt="" width="39" height="39" />
        <div class="identity"><h2>课程顾问</h2><p>选课、学习路线和报名咨询</p></div>
        <button v-if="messages.length" class="service-panel__link text-link" @click="startNew">新对话</button>
        <button class="icon-button" aria-label="收起咨询窗口" title="收起对话" @click="minimize"><Minus /></button>
        <button class="icon-button" aria-label="结束咨询" title="结束本次对话" @click="end"><Close /></button>
      </header>
      <ChatWindow ref="chat" :messages="messages" :disabled="sending" :prefill="consultationTopic"
        placeholder="想了解什么课程？" @send="send">
        <template #empty>
          <div class="service-welcome">
            <img src="/mark.svg" width="58" height="58" alt="" />
            <h3>你好，我是课程顾问</h3>
            <p>聊聊你的基础和目标，我来帮你选课。</p>
            <button v-for="question in starterQuestions" :key="question" class="service-panel__starter"
              :disabled="sending" @click="send(question)">{{ question }}<Right /></button>
          </div>
        </template>
        <template #after-message="{ message }">
          <div v-if="menus[message.id]?.choices.length" class="directions" role="group"
            :aria-label="menus[message.id].category ? '选择学习方向' : '选择课程分类'">
            <button v-for="label in menus[message.id].choices" :key="label" :disabled="sending"
              @click="send(label)">{{ label }}<Right /></button>
          </div>
          <div v-if="menus[message.id]?.courses.length" class="options">
            <details v-for="course in menus[message.id].courses" :key="course.courseId">
              <summary>
                <img v-if="course.coverUrl?.startsWith('https://gjblog.oss-cn-shenzhen.aliyuncs.com/') && !brokenCovers[course.courseId]"
                  :src="course.coverUrl" alt="" loading="lazy" referrerpolicy="no-referrer"
                  @error="brokenCovers[course.courseId] = true" />
                <CourseArt v-else :title="course.courseName" />
                <span>{{ course.courseName }}
                  <small v-if="course.durationMinutes">{{ durationText(course.durationMinutes) }}</small>
                </span>
                <ArrowDown />
              </summary>
              <p v-if="course.intro">{{ maskContact(course.intro) }}</p>
              <div class="course-actions">
                <button class="text-link" :disabled="sending" @click="send('请介绍一下《' + course.courseName + '》')">了解课程 <Right /></button>
                <button v-if="!captured" class="text-link" :disabled="sending" @click="reserve(course.courseName)">预约咨询</button>
              </div>
            </details>
          </div>
          <div v-if="menus[message.id]?.category" class="change-direction">
            <button v-if="menus[message.id].courses.length" class="text-link" :disabled="sending"
              @click="send(menus[message.id].category)">换个方向</button>
            <button class="text-link" :disabled="sending" @click="send('换个分类')">换个分类</button>
          </div>
        </template>
        <template #status>
          <p v-if="sending" class="service-panel__note" role="status">正在回复…</p>
          <p v-else-if="failedText" class="service-panel__note service-panel__note--error" role="alert">
            消息未发送成功 <button class="service-panel__link text-link" @click="retry">重试</button>
          </p>
        </template>
      </ChatWindow>
      <div v-if="captured" class="booked" role="status"><CircleCheck /> 已登记联系方式</div>
      <form v-else-if="reserving" class="reservation" @submit.prevent="book">
        <div class="res-head">
          <strong>预约课程咨询</strong>
          <button type="button" class="icon-button" aria-label="取消预约" @click="cancel"><Close /></button>
        </div>
        <select v-model="interest" aria-label="意向课程">
          <option value="">暂未确定课程</option>
          <option v-if="interest && !options.some(item => item.name === interest)" :value="interest">{{ interest }}</option>
          <optgroup v-for="group in categories" :key="group" :label="group">
            <option v-for="item in options.filter(course => course.category === group)" :key="item.id" :value="item.name">{{ item.title }}</option>
          </optgroup>
        </select>
        <input v-model.trim="phone" aria-label="联系电话" type="tel" inputmode="tel" placeholder="本人手机号" maxlength="11" />
        <input v-model.trim="wechat" aria-label="微信号" type="text" inputmode="text" placeholder="微信号（选填，不填则同手机号）" maxlength="64" />
        <label><input v-model="agreed" type="checkbox" /> 同意课程老师通过手机号或微信号联系我</label>
        <button type="submit" class="action action--small" :disabled="!canBook">确认预约</button>
      </form>
      <button v-else class="appointment" :disabled="sending" @click="reserve()"><Phone />预约老师联系</button>
    </section>
    <button ref="entry" class="service-entry" :aria-expanded="open" aria-controls="service-panel"
      :aria-label="open ? '收起咨询窗口' : '在线咨询'" @click="toggleConsultPanel">
      <ArrowDown v-if="open"/><Service v-else/>
      <span>{{ open ? "收起" : "咨询" }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ArrowDown, CircleCheck, Close, Minus, Phone, Right, Service } from "@element-plus/icons-vue";
import ChatWindow from "@/components/ChatWindow.vue";
import CourseArt from "@/components/courses/CourseArt.vue";
import { closeConsultPanel, consultPanelOpen as open, consultationTopic, toggleConsultPanel } from "./consultPanel";
import { newConversationId, newMessageId, sendSalesMessage } from "./salesConsult";
import { courses as options, categories, durationText } from "@/views/portal/data";
import { maskContact } from "@/utils/privacy";
import type { ChatMessage, SalesCourse } from "@/types";

const starterQuestions = ["零基础能学吗", "帮我推荐课程", "报名流程是怎样的"];
const messages = ref<ChatMessage[]>([]);
const menus = ref<Record<string, { choices: string[]; category: string; courses: SalesCourse[] }>>({});
const brokenCovers = ref<Record<string, boolean>>({});
const sending = ref(false);
const failedText = ref("");
const panelRef = ref<HTMLElement>();
const entry = ref<HTMLButtonElement>();
const chat = ref<InstanceType<typeof ChatWindow>>();
const interest = ref("");
const activeCourse = ref("");
const directions = [...new Set([...categories, ...options.map(item => item.direction)])].filter(Boolean);
const phone = ref("");
const wechat = ref("");
const agreed = ref(false);
const reserving = ref(false);
const captured = ref(false);
const canBook = computed(() => agreed.value && /^1[3-9]\d{9}$/.test(phone.value) && !sending.value);
let conversationId = "";

function cancel() {
  reserving.value = agreed.value = false;
  phone.value = wechat.value = interest.value = "";
}
function reserve(courseName?: string) {
  interest.value = courseName ?? activeCourse.value;
  reserving.value = true;
}
function book() {
  if (!canBook.value) return;
  activeCourse.value = interest.value;
  const course = options.find(item => item.name === interest.value);
  // 后端从独立的意向句抽取方向，课程原名通过备注传递，避免只登记到手机号。
  const goal = course ? "我想学" + course.category + "。" : "";
  const note = interest.value ? "备注：意向课程《" + interest.value + "》。" : "";
  const wechatText = wechat.value ? "微信号：" + wechat.value + "。" : "";
  void send(goal + note + "我同意老师联系我，电话：" + phone.value + "。" + wechatText);
  cancel();
}
function minimize() {
  closeConsultPanel();
  entry.value?.focus();
}
function startNew() {
  conversationId = "";
  messages.value = [];
  menus.value = {};
  activeCourse.value = failedText.value = consultationTopic.value = "";
  sending.value = captured.value = false;
  chat.value?.resetDraft();
  cancel();
}
function end() {
  startNew();
  minimize();
}
async function send(text: string) {
  const content = text.trim();
  if (!content || sending.value) return;
  if (!reserving.value) {
    const match = options.find(item => content.includes(item.name));
    if (match) activeCourse.value = match.name;
    else if (directions.includes(content)) activeCourse.value = "";
  }
  messages.value.push({ id: newMessageId(), role: "user", content: maskContact(content) });
  consultationTopic.value = "";
  chat.value?.resetDraft();
  await request(content);
}
async function retry() {
  if (!failedText.value || sending.value) return;
  await request(failedText.value);
}
async function request(content: string) {
  conversationId ||= newConversationId();
  const current = conversationId;
  failedText.value = "";
  sending.value = true;
  try {
    const reply = await sendSalesMessage({ conversationId: current, message: content, context: {} });
    // 旧请求只属于发出它的窗口，结束或新开会话后不再接受结果。
    if (current !== conversationId) return;
    const id = newMessageId();
    const text = maskContact(reply?.reply?.trim() || "这次没收到回复，换个说法再问一次。");
    const courses = reply?.courses ?? [];
    const category = reply?.subject?.subjectName ?? "";
    const [prompt, ...lines] = text.split("\n");
    const guide = reply?.intent === "direction_guide" || reply?.intent === "course_intro";
    // 仅将分类回复的完整列表转成按钮，保留旧版客服的纯文本回复。
    const list = guide && !courses.length && lines.length && lines.every(line => /^- \S.{0,59}$/.test(line));
    const choices = list ? lines.map(line => line.slice(2))
      : guide && !courses.length ? directions.filter(label =>
          text.includes(label) && !content.includes(label) && (!text.includes("课程目录") || categories.includes(label)))
        : [];
    messages.value.push({ id, role: "assistant", content: list ? prompt : text });
    if (choices.length || courses.length) {
      menus.value[id] = { choices, category: category.startsWith("未列名") ? "" : category, courses };
      activeCourse.value = courses.length === 1 ? courses[0].courseName : "";
    }
    if (reply?.leadCaptured) {
      captured.value = true;
      cancel();
    }
  } catch {
    if (current === conversationId) failedText.value = content;
  } finally {
    if (current === conversationId) sending.value = false;
  }
}
function body() { return panelRef.value?.querySelector<HTMLElement>(".chat-window__body"); }
let pinned = true;
let observer: ResizeObserver | undefined;
function scrollEnd() {
  const el = body();
  if (el) {
    el.scrollTop = el.scrollHeight;
    // 长推荐先露出顾问的说明和第一门课，不直接跳到列表末尾。
    const last = el.querySelector(".chat-window__item--assistant:last-child");
    if (last && last.clientHeight > el.clientHeight) {
      el.scrollTop += last.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;
    }
  }
  pinned = true;
}
function onScroll() {
  const el = body();
  if (el) pinned = el.scrollHeight - el.clientHeight - el.scrollTop < 6;
}
watch([() => messages.value.length, open, sending, reserving], async () => {
  await nextTick();
  scrollEnd();
});
watch([open, consultationTopic], async ([shown, topic]) => {
  if (!shown) { cancel(); return; }
  if (topic) {
    cancel();
    activeCourse.value = options.find(course => topic.includes(course.name))?.name ?? "";
  }
  await nextTick();
  if (window.matchMedia?.("(pointer: fine)").matches) panelRef.value?.querySelector("textarea")?.focus();
}, { immediate: true });
onMounted(() => {
  const el = body();
  if (!el) return;
  el.addEventListener("scroll", onScroll, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => { if (pinned) scrollEnd(); });
    observer.observe(el);
  }
});
onBeforeUnmount(() => {
  conversationId = "";
  observer?.disconnect();
  body()?.removeEventListener("scroll", onScroll);
  closeConsultPanel();
});
</script>

<style scoped>
.service-panel {
  position: fixed; z-index: 1200; right: 22px; bottom: 96px; display: flex; flex-direction: column;
  width: min(calc(100vw - 32px),410px); height: min(620px, calc(100dvh - 115px)); background: white;
  border-radius: 20px; overflow: hidden; box-shadow: var(--shadow-float); border: 1px solid var(--border-soft);
}
.service-panel__head { display: flex; align-items: center; padding: 15px 10px 15px 18px; background: #ebf9f6; }
.identity { flex: 1; padding-left: 10px; }
.identity h2 { font-size: 16px; }
.identity p, .service-welcome p { color: var(--ink-3); font-size: 12px; }
.service-panel__head .text-link { font-size: 13px; padding: 6px; }
.service-panel :deep(.chat-window) { padding: 0 16px; flex: 1; overflow: hidden; }
.service-panel :deep(.chat-window__bubble) { font-size: 14px; }
.service-welcome { width: min(100%, 285px); text-align: center; padding-block: 8px; }
.service-welcome h3 { font-size: 18px; margin: 9px auto 6px; }
.service-welcome p { font-size: 14px; margin-bottom: 20px; }
.service-panel__starter { border-radius: 10px; background: var(--surface-2); color: var(--ink-2); width: 100%; display: flex; justify-content: space-between; align-items: center; font-size: 14px; padding: 10px 14px; margin-top: 8px; }
.service-panel__starter svg, .appointment svg, .booked svg { width: 16px; color: var(--brand); }
.service-panel__starter:hover, .directions button:hover { background: var(--tint); color: var(--brand); }
.service-panel__note { color: var(--ink-3); font-size: 13px; }
.service-panel__note--error { color: var(--red-ink); }
.options details { font-size: 14px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; margin-top: 8px; overflow-wrap: anywhere; }
.options summary { display: flex; gap: 10px; align-items: center; cursor: pointer; font-weight: 600; }
.options summary::-webkit-details-marker { display: none; }
.options summary > img, .options summary > .course-art {
  flex: 0 0 74px; width: 74px; height: 42px; border-radius: 6px; object-fit: cover;
}
.options summary > span { flex: 1; min-width: 0; line-height: 1.4; }
.options summary small { display: block; color: var(--ink-3); font-weight: 400; margin-top: 2px; }
.options summary svg { width: 14px; color: var(--ink-3); }
.options details[open] { border-color: var(--brand); }
.options details[open] summary svg { transform: rotate(180deg); }
.options .course-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; margin-top: 10px; }
.service-panel button:disabled { opacity: .6; }
.options p { font-size: 13px; color: var(--ink-2); margin: 7px 0; }
.directions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(148px, 100%), 1fr)); gap: 7px; margin-top: 9px; }
.directions button {
  display: flex; align-items: center; justify-content: space-between; gap: 4px; text-align: left;
  font-size: 13px; font-weight: 600; color: var(--brand-dark); background: #f4fbfa;
  padding: 10px 11px; border-radius: 10px; border: 1px solid #d3eee8; overflow-wrap: anywhere;
}
.directions svg { flex: 0 0 14px; width: 14px; }
.change-direction { display: flex; gap: 16px; margin: 8px 0 0 3px; font-size: 13px; }
.appointment, .booked { color: var(--ink-2); font-size: 13px; padding: 12px; display: flex; align-items: center; justify-content: center; gap: 6px; }
.reservation { display: grid; grid-template-columns: minmax(0,1fr); gap: 9px; padding: 8px 18px 16px; font-size: 14px; overflow: auto; }
.reservation input, .reservation select { min-width: 0; padding: 6px; border: 1px solid var(--border); border-radius: 8px; accent-color: var(--brand); }
.reservation label { display: flex; align-items: center; gap: 5px; font-size: 13px; }
.res-head { display: flex; align-items: center; justify-content: space-between; }
.service-panel:has(.reservation) { height: auto; max-height: calc(100dvh - 115px); }
.service-panel:has(.reservation) :deep(.chat-window) { display: none; }
.service-entry { position: fixed; z-index: 1100; right: 17px; bottom: 24px; width: 56px; height: 56px; background: var(--brand); color: white; font-size: 11px; line-height: 1.1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 50%; box-shadow: var(--shadow-entry); }
.service-entry svg { width: 23px; }
.service-entry:hover { transform: translateY(-3px); background: var(--brand-dark); }
@media (max-width: 620px), (max-height: 510px) {
  .service-panel { bottom: 12px; left: 12px; width: calc(100vw - 24px); height: min(600px, calc(100dvh - 24px)); }
  .service-panel:has(.reservation) { max-height: calc(100dvh - 24px); }
  .identity p { display: none; }
  .service-panel__head { padding: 12px; }
  .service-panel__head .icon-button { width: 32px; }
  .service-panel__head .text-link { padding-inline: 4px; }
  .service-entry { width: 48px; height: 48px; right: 12px; bottom: 16px; }
  .service-entry svg { width: 19px; }
}
</style>
