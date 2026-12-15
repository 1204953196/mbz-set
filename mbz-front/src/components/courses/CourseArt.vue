<template>
  <div class="course-art" :class="{ more: tile > 3 }" aria-hidden="true"
    :style="{ backgroundPosition: (tile % 2 ? '100%' : '0') + ' ' + (tile % 4 >= 2 ? '100%' : '0') }"></div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ title: string }>();
const tile = computed(() => {
  const title = props.title;
  if (/人工智能|AI|Transformer|LangChain|Agent/i.test(title)) return 0;
  if (/JavaScript|HTML|CSS/i.test(title)) return 4;
  if (/Vue/i.test(title)) return 2;
  if (/MySQL|JDBC/i.test(title)) return 3;
  if (/微服务|SpringCloud|Docker|工程化|Linux|项目/i.test(title)) return 5;
  if (/算力|微调|Redis|Spring\s?Boot|C\+\+|Python/i.test(title)) return 6;
  if (/Java|JSP|Spring/i.test(title)) return 1;
  return 7;
});
</script>

<style scoped>
.course-art {
  width: 100%; aspect-ratio: 1.96; border-radius: inherit;
  background: #e8f6f2 url("/images/study/covers.webp") 0 0 / 201% 201% no-repeat;
}
.more { background-image: url("/images/study/more.webp"); }
</style>
