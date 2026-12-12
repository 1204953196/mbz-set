<!--
  自主练习页占位（组长建骨架，组员1 填充实现）。
  页面结构：**只呈现本域功能清单**，不复制工作台的目录 —— 工作台是入口中枢，这里是功能承载页。
-->
<template>
  <div class="feature-page">
    <el-card shadow="never" class="feature-page__card">
      <template #header>
        <div class="feature-page__header">
          <span class="feature-page__title">自主练习</span>
          <el-tag type="info" size="small" effect="plain">组员1</el-tag>
        </div>
      </template>

      <p class="feature-page__intro">
        选课选视频 → 时长校验 → 出题 → 作答 → 判分 → 结果与回顾，全部在本页闭环完成。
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
        :image="'/images/empty-practice.jpg'"
        :image-size="168"
        description="练习闭环页面由组员1 交付（contexts/self_practice，接口 src/api/practice.ts）"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { featureDomains } from "@/config/features";

/**
 * 自主练习页占位（组长建骨架，组员1 填充实现）。
 *
 * 页面结构口径：
 * - 展示顺序固定：**功能清单 → 业务内容**，组员1 填充时把 el-empty 换成真实流程即可；
 * - 功能清单来自 config/features.ts（单一数据源），带 FR 编号，
 *   保证「这一页负责哪些需求」在界面上直接可见；
 * - 边界：本页只承载练习域，跨域内容（学情、课程目录）不在这里重复渲染。
 */
const features = computed(() => featureDomains.find((domain) => domain.key === "practice")?.items ?? []);
</script>

<!--
  样式：src/styles/feature-page.css（练习 / 考试 / 学情 三个占位页共用）。
  页面内不再重复定义，填充实现时沿用同一套类名。
-->
