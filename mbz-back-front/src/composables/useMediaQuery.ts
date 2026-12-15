import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * 订阅一个 CSS 媒体查询，返回「是否命中」的响应式 ref。
 *
 * 用于在桌面/移动端之间切换视图（例如记录表格 vs 卡片列表），
 * 而不是靠纯 CSS 隐藏元素——这样窄屏下不再渲染整张宽表格，体验更好。
 */
export function useMediaQuery(query: string): Ref<boolean> {
  const matches = ref(false)
  let mql: MediaQueryList | null = null

  const onChange = (event: MediaQueryListEvent) => {
    matches.value = event.matches
  }

  onMounted(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    mql = window.matchMedia(query)
    matches.value = mql.matches
    // addEventListener 比已废弃的 addListener 更通用；现代浏览器均支持。
    mql.addEventListener('change', onChange)
  })

  onBeforeUnmount(() => {
    mql?.removeEventListener('change', onChange)
  })

  return matches
}

/** 是否处于移动端宽度（≤ 900px，与管理端侧栏的收起断点一致）。 */
export function useIsMobile(): Ref<boolean> {
  return useMediaQuery('(max-width: 900px)')
}
