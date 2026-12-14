<template>
  <svg viewBox="0 0 740 210" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="sky" x2=".15" y2="1">
        <stop :stop-color="exam ? '#b0b6ff' : '#94d3ff'"/>
        <stop offset=".7" :stop-color="exam ? '#ffe2d4' : '#dbf4ff'"/>
      </linearGradient>
      <linearGradient id="ridge" x2=".2" y2="1">
        <stop :stop-color="exam ? '#706dc4' : '#4698db'"/>
        <stop offset="1" :stop-color="exam ? '#b6c0f9' : '#a9def5'"/>
      </linearGradient>
      <linearGradient id="pine" x2=".8" y2=".4">
        <stop :stop-color="exam ? '#8884d8' : '#499bdc'"/>
        <stop offset="1" :stop-color="exam ? '#36377e' : '#1255a4'"/>
      </linearGradient>
      <linearGradient id="wing" x2=".2" y2="1">
        <stop stop-color="#ffffff"/><stop offset="1" stop-color="#cfe7ff"/>
      </linearGradient>
      <path id="fir" d="M0 0 -5 13 -2 12 -9 24 -5 22 -12 36 -2 34 -2 39 2 39 2 34 12 36 5 22 9 24 5 12 5 13Z"/>
      <path id="cloud" d="M0 0q6-8 20-7c4-14 20-19 31-12 7-19 39-17 44 5Q115-16 121-5q18-2 23 5Z"/>
    </defs>
    <path fill="url(#sky)" d="M0 0H740V210H0Z"/>
    <circle :cx="exam ? 488 : 600" :cy="exam ? 96 : 81" :r="exam ? 59 : 39" fill="#fff9dc" opacity=".94"/>
    <g fill="white" opacity=".72">
      <use href="#cloud" transform="translate(602 51) scale(.72)"/>
      <use href="#cloud" transform="translate(207 77) scale(.85)"/>
      <use href="#cloud" transform="translate(353 113) scale(.4)"/>
      <use href="#cloud" transform="translate(542 99) scale(.46)"/>
    </g>
    <g stroke="#413f83" fill="none" opacity=".58" stroke-width="1.7" stroke-linecap="round">
      <path d="M635 76q6-1 10 4 2-6 9-7m-37-8q4-1 7 2 2-4 6-5m44 10q3-1 6 1 1-3 5-4"/>
    </g>
    <path d="M0 157 137 106 185 124 239 92 274 110 319 94 358 120 401 101 444 129 485 103 512 115 588 105 626 119 698 72 740 101V210H0Z" :fill="exam ? '#bab4ec' : '#a3d4f4'"/>
    <path d="M0 182 192 112 263 155 310 132 350 148 414 110 455 128 492 101 518 84 543 72 563 56 587 72 605 98 631 106 675 130 740 121V210H0Z" fill="url(#ridge)"/>
    <path d="M563 56 549 86 566 81 535 123 546 119 481 171 634 144 676 130 631 106 605 98 587 72Z" :fill="exam ? '#5857ac' : '#458bce'" opacity=".83"/>
    <path d="M492 101 518 84 543 72 563 56 587 72 605 98 582 85 585 98 564 75 560 89 550 81 533 98 537 86 506 106 517 94Z" fill="#f6faff"/>
    <path d="M563 56 587 72 605 98 582 85 585 98 564 75 560 89 550 81Z" fill="#d9e4ff"/>
    <path d="M0 210V134Q111 112 228 157T431 166Q513 135 611 155L740 93V210Z" :fill="exam ? '#8381cc' : '#6bb5df'"/>
    <path d="M0 210V158Q141 133 298 169T562 165Q669 143 740 112V210Z" fill="url(#pine)"/>
    <g v-for="(line, i) in forests" :key="i" :fill="i === 0 ? (exam ? '#494992' : '#206db2') : (exam ? '#302d72' : '#13468c')">
      <path :d="i === 0 ? 'M394 212Q614 159 740 139V212Z' : 'M530 212Q673 181 740 158V212Z'"/>
      <use v-for="([x,y,scale], j) in line" :key="j" href="#fir" :transform="'translate('+x+' '+y+') scale('+scale+')'"/>
    </g>
    <g v-if="exam">
      <path d="M563 57V21" stroke="#38386f" stroke-width="3"/>
      <path d="M564 21C581 14 589 30 608 21L599 34 608 41C590 51 580 35 564 42Z" fill="#f5554d"/>
      <path d="M293 182C312 154 387 170 389 145S455 107 470 86" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 7" stroke-linecap="round" fill="none"/>
      <circle cx="390" cy="144" r="5" fill="white"/><circle cx="470" cy="86" r="5" fill="white"/>
    </g>
    <g v-else>
      <path d="M121 137C223 103 299 205 371 134C434 72 317 52 345 111Q370 154 461 77" stroke="#fff" stroke-width="2.8" stroke-dasharray="5 8" stroke-linecap="round" fill="none"/>
      <g transform="translate(386 19) rotate(-6 79 49)">
        <path d="M6 46 153 12 67 67Z" fill="white"/>
        <path d="M67 67 153 12 72 100Z" fill="#4585df"/>
        <path d="M72 100 89 72 153 12Z" fill="#1f5cc4"/>
        <path d="M80 67 153 12 117 99Z" fill="url(#wing)"/>
        <path d="M6 46 153 12 62 59Z" fill="url(#wing)"/>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
defineProps<{ exam: boolean }>();
// 两层松林使用固定位置，避免切换标签时插图抖动。
const forests = [
  [[500,162,.6],[514,152,.78],[532,157,.5],[553,146,.8],[571,154,.45],[600,137,.85],[613,141,.67],[638,124,1],[651,134,.65],[678,116,1],[697,115,1],[718,94,1.5],[741,111,1.1]],
  [[569,181,.62],[592,159,1.05],[612,170,.72],[629,153,1.08],[651,163,.74],[667,145,1.14],[686,121,1.68],[703,139,1],[723,111,1.65],[743,125,1.3]]
];
</script>
