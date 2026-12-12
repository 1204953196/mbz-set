<!--
  对话页 · 营销标签（组员2 拥有实现）。
  组长只建槽位与契约，**业务内容由组员2 在本文件内填充**。
-->
<template>
  <div class="chat-panel">
    <el-empty
      :image="'/images/empty-chat.jpg'"
      :image-size="168"
      description="营销客服标签由组员2 交付（contexts/sales_assistant，接口 src/api/sales.ts）"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 营销标签槽位（owner：组员2）。
 *
 * 页面结构口径：
 * - 唯一实现位置：营销对话只有这里一处（门户官网的「在线咨询」跳到本页）；
 * - 访客可用（FR-006 允许游客 userId 为空），conversationId 由前端在打开时生成，
 *   同窗口多轮共用，关闭重开换新；
 * - 消息流复用公共组件 ChatWindow，课程卡片不展示价格与学习路径（话术红线）；
 * - 三态齐全：loading / empty / error（错误提示由 axios 拦截器统一弹出）。
 */
</script>

<style scoped>
.chat-panel {
  min-height: 320px;
}
</style>
