<!--
  学情看板页占位（组长建骨架，组员4 填充实现）。
  页面结构：**只呈现本域功能清单**，不复制工作台的目录 —— 工作台是入口中枢，这里是功能承载页。
-->
<template>
  <div class="feature-page">
    <el-card shadow="never" class="feature-page__card">
      <template #header>
        <div class="feature-page__header">
          <span class="feature-page__title">学情看板</span>
          <el-tag type="info" size="small" effect="plain">组员4</el-tag>
        </div>
      </template>

      <p class="feature-page__intro">
        一次请求返回画像、趋势、薄弱点三块数据，前端渲染成画像卡片 + 折线图 + 薄弱点列表。
      </p>

      <ul class="feature-page__list">
        <li v-for="item in features" :key="item.fr" class="feature-page__item">
          <span class="feature-page__fr">{{ item.fr }}</span>
          <span class="feature-page__body">
            <span class="feature-page__name">{{ item.title }}</span>
            <span class="feature-page__desc">{{ item.desc }}</span>
          </span>
        </li>
      </ul>

      <el-empty
        :image="'/images/empty-analytics.jpg'"
        :image-size="168"
        description="学情看板页面由组员4 交付（contexts/learning_analytics，接口 src/api/analytics.ts）"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { featureDomains } from "@/config/features";

/**
 * 学情看板页占位（组长建骨架，组员4 填充实现）。
 *
 * 页面结构口径：
 * - 功能清单 → 业务内容，组员4 填充时把 el-empty 换成画像卡片 / 折线图 / 薄弱点列表；
 * - 功能清单来自 config/features.ts，带 FR 编号；
 * - 边界：本页只读消费练习域数据，不反向依赖；统计口径以后端为准，
 *   前端不做二次口径计算（无数据时显示"—"而不是 0）。
 */
const features = computed(() => featureDomains.find((domain) => domain.key === "analytics")?.items ?? []);
</script>

<!--
  样式：src/styles/feature-page.css（练习 / 考试 / 学情 三个占位页共用）。
  页面内不再重复定义，填充实现时沿用同一套类名。
-->
