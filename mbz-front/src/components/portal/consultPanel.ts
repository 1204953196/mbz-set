import { ref } from "vue";

export const consultPanelOpen = ref(false);
export const consultationTopic = ref("");

/** 课程入口只预填问题，始终由用户决定是否发送。 */
export function openConsultPanel(topic = ""): void {
  consultationTopic.value = topic;
  consultPanelOpen.value = true;
}
export function closeConsultPanel(): void {
  consultPanelOpen.value = false;
  consultationTopic.value = "";
}
export function toggleConsultPanel(): void {
  if (consultPanelOpen.value) closeConsultPanel();
  else openConsultPanel();
}
export const resetConsultPanel = closeConsultPanel;
