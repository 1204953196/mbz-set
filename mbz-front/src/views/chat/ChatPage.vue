<template>
  <section v-if="!portal.isLoggedIn" class="sheet chat-page__locked">
    <el-empty description="登录后就能和答疑助教一起查阅课件">
      <router-link class="action" to="/login?redirect=/chat">去登录</router-link>
    </el-empty>
  </section>
  <TeachingChatPanel v-else />
</template>
<script setup lang="ts">
import TeachingChatPanel from "./TeachingChatPanel.vue";
import { usePortalStore } from "@/stores/portal";
const portal = usePortalStore();
</script>
