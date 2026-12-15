<template>
  <div class="reply">
    <template v-for="(block, i) in blocks" :key="i">
      <div v-if="block.kind === 'code'" class="snippet">
        <header>
          <span>{{ block.language || "代码" }}</span>
          <button type="button" @click="copy(i, block.text)">
            <CopyDocument />{{ feedback[i] || "复制代码" }}
          </button>
        </header>
        <pre tabindex="0"><code>{{ block.text }}</code></pre>
      </div>
      <div v-else class="reply-text">
        <template v-for="(part, index) in block.parts" :key="index">
          <code v-if="part.startsWith('`') && part.endsWith('`') && part.length > 2">{{ part.slice(1, -1) }}</code>
          <strong v-else-if="part.startsWith('**') && part.endsWith('**') && part.length > 4">{{ part.slice(2, -2) }}</strong>
          <template v-else>{{ part }}</template>
        </template>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { CopyDocument } from "@element-plus/icons-vue";

const props = defineProps<{ content: string }>();
type Block = { kind: "code"; language: string; text: string } | { kind: "text"; parts: string[] };

// 只处理围栏代码、行内代码和强调，所有模型输出都作为文本渲染。
const blocks = computed(() => {
  const result: Block[] = [];
  let language: string | null = null;
  let lines: string[] = [];
  function flush() {
    const text = lines.join("\n");
    if (language !== null) {
      result.push({ kind: "code", language, text });
    } else if (text.trim()) {
      result.push({ kind: "text", parts: text.trim().split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g) });
    }
    lines = [];
  }
  for (const line of props.content.split(/\r?\n/)) {
    const fence = line.match(/^\s*```([\w#+.-]*)\s*$/);
    if (fence && (language === null || !fence[1])) {
      flush();
      language = language === null ? fence[1] : null;
    } else {
      lines.push(line);
    }
  }
  flush();
  return result;
});

const feedback = ref<Record<number, string>>({});
const timers = new Map<number, ReturnType<typeof setTimeout>>();
async function copy(index: number, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    feedback.value[index] = "已复制";
  } catch {
    feedback.value[index] = "请选中代码复制";
  }
  clearTimeout(timers.get(index));
  timers.set(index, setTimeout(() => { delete feedback.value[index]; }, 2200));
}
onBeforeUnmount(() => timers.forEach(timer => clearTimeout(timer)));
</script>

<style scoped>
.reply { min-width: 0; overflow-wrap: anywhere; }
.reply-text { white-space: pre-wrap; }
code { font-family: var(--font-mono); }
.reply-text code { padding: 2px 5px; color: var(--brand-dark); background: var(--tint); border-radius: 5px; font-size: .94em; }
.snippet { background: var(--dark); color: #eefbf8; border-radius: 12px; margin: 12px 0; overflow: hidden; }
header, button { display: flex; align-items: center; gap: 6px; }
header { justify-content: space-between; padding: 8px 14px; font-size: 12px; color: #bdd8d7; background: #203e49; }
button { font-size: 13px; color: white; }
button:hover { color: #92ecce; }
button svg { width: 15px; }
pre { max-width: 100%; overflow: auto; margin: 0; padding: 14px 16px; white-space: pre; line-height: 1.65; font-size: 14px; tab-size: 4; }
</style>
