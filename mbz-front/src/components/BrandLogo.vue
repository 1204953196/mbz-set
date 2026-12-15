<template>
  <router-link class="brand" to="/" aria-label="码帮智首页">
    <img src="/mark.svg" alt="" width="39" height="39" />
    码帮智
  </router-link>
</template>
<style scoped>
.brand { display: inline-flex; flex-shrink: 0; gap: 9px; align-items: center; font-size: 24px; font-weight: 800; letter-spacing: .02em; color: var(--ink); white-space: nowrap; }
@media (max-width: 660px) { .brand { gap: 6px; font-size: 20px; } .brand img { width: 33px; height: 33px; } }
</style>
