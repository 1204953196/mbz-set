/**
 * 门户咨询助手面板的开关状态（组长维护）
 * ------------------------------------------------------------------
 * 右下角咨询助手（ServiceWidget）挂在门户壳里，首页「立即咨询 / 访客咨询」
 * 都要**原地打开这个助手**，而不是跳到登录后的对话页 /chat。
 * 顶栏与页脚不挂咨询入口，访客从首页按钮或右下角浮窗进入。
 *
 * 因此面板开关不能只放在 ServiceWidget 组件内部：这里用一个模块级 ref
 * 做单一数据源，ServiceWidget 只读它并负责渲染，门户壳与首页只调用
 * openConsultPanel()。
 *
 * 会话内容（消息流、conversationId）仍由 ServiceWidget 自己维护，不放这里。
 */

import { ref } from "vue";

/** 面板是否展开（唯一写入口是下面三个函数） */
const consultPanelOpen = ref<boolean>(false);

/** 展开咨询助手 */
export function openConsultPanel(): void {
  consultPanelOpen.value = true;
}

/** 收起咨询助手（保留当前对话，误关不丢上下文） */
export function closeConsultPanel(): void {
  consultPanelOpen.value = false;
}

/** 展开 / 收起切换（右下角入口按钮用） */
export function toggleConsultPanel(): void {
  consultPanelOpen.value = !consultPanelOpen.value;
}

/** 复位为收起（测试用，避免用例之间互相影响） */
export function resetConsultPanel(): void {
  consultPanelOpen.value = false;
}

export { consultPanelOpen };
