import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/**
 * 表格最小高度：再挤也留这么高，否则一行都看不到。
 * 与原先 clamp(320px, 62vh, 640px) 的下限保持一致。
 */
const MIN_HEIGHT = 320

/**
 * 首帧先按视口比例给一个高度，挂载后再按实际剩余空间校正，
 * 避免从「无上限」跳到真实高度时出现明显的跳动。
 */
function initialHeight(): number {
  if (typeof window === 'undefined') return 480
  return Math.min(640, Math.max(320, Math.round(window.innerHeight * 0.62)))
}

/**
 * 管理后台表格的高度自适应 + 底部渐隐。
 *
 * 之前的表格一律写死 max-height: 62vh，带来三个问题：
 * 1. 页面本身要滚一层、表格内部又滚一层，形成内外双滚动；
 * 2. 页面内容一多，底部分页被顶到视口之外；
 * 3. 表格底部把最后一行拦腰切一半，看起来像渲染坏了。
 *
 * 这里改成按工作区剩余空间定高：
 * - 表格高度 = 视口里还放得下的高度，页面因此刚好一屏，分页始终可见；
 * - 内容不足时表格仍按内容高度收缩，不会留出大片空白；
 * - 内容超出时表格内部滚动，底部叠一层渐隐提示「下面还有」，不再硬切。
 *
 * @param container 包住表格的元素，底边即表格底边
 * @param tail      表格下方的分页栏；不传时在容器内找 .ui-pagination--tail
 */
export function useTableHeight(
  container: Ref<HTMLElement | null>,
  tail?: Ref<HTMLElement | null>,
) {
  /** 传给 el-table 的 max-height（像素）。 */
  const tableHeight = ref(initialHeight())

  let observer: ResizeObserver | null = null
  let scrollHost: HTMLElement | null = null

  function resolveTail(el: HTMLElement): HTMLElement | null {
    if (tail?.value) return tail.value
    const inner = el.querySelector<HTMLElement>('.ui-pagination--tail')
    if (inner) return inner
    const next = el.nextElementSibling
    return next instanceof HTMLElement && next.classList.contains('ui-pagination') ? next : null
  }

  /** 内容还能往下滚、且没滚到底时，底部才需要渐隐。 */
  function updateShadow() {
    const el = container.value
    if (!el) return
    const host = el.querySelector<HTMLElement>('.el-table__body-wrapper .el-scrollbar__wrap')
    if (!host) {
      el.classList.remove('ui-table-panel--shadow')
      return
    }
    const scrollable = host.scrollHeight - host.clientHeight > 1
    const atBottom = host.scrollTop + host.clientHeight >= host.scrollHeight - 1
    el.classList.toggle('ui-table-panel--shadow', scrollable && !atBottom)
  }

  function bindScrollHost() {
    const el = container.value
    if (!el) return
    const host = el.querySelector<HTMLElement>('.el-table__body-wrapper .el-scrollbar__wrap')
    if (host === scrollHost) return
    scrollHost?.removeEventListener('scroll', onScroll)
    scrollHost = host
    scrollHost?.addEventListener('scroll', onScroll, { passive: true })
    if (scrollHost) observer?.observe(scrollHost)
  }

  function onScroll() {
    updateShadow()
  }

  function measure() {
    const el = container.value
    if (!el) return
    const workspace = el.closest<HTMLElement>('.workspace')
    if (!workspace) return

    const style = getComputedStyle(workspace)
    const padTop = parseFloat(style.paddingTop) || 0
    const padBottom = parseFloat(style.paddingBottom) || 0
    const contentHeight = workspace.clientHeight - padTop - padBottom

    const workspaceRect = workspace.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    // 容器还没显示出来（隐藏的标签页）：这时量到的全是 0，量了反而会写坏高度。
    // 等它真正显示、尺寸变化时 ResizeObserver 会再触发一次。
    if (!elRect.height) return
    // 表格上方已被页头 / 工具栏 / 上传区占掉的高度。
    // 换算到内容坐标，工作区滚动后这个值依然成立。
    const usedAbove = elRect.top - workspaceRect.top + workspace.scrollTop - padTop

    const tailEl = resolveTail(el)
    const tailHeight = tailEl ? tailEl.getBoundingClientRect().height : 0

    // 面板自身上下边框各 1px
    const available = contentHeight - usedAbove - tailHeight - 2
    const next = Math.max(MIN_HEIGHT, Math.floor(available))
    if (next !== tableHeight.value) tableHeight.value = next

    bindScrollHost()
    updateShadow()
  }

  /** 容器出现或消失时重新接管：标签页切换、v-if 渲染都要靠它。 */
  watch(
    container,
    (el, previous) => {
      if (previous) observer?.unobserve(previous)
      if (!el) return
      observer?.observe(el)
      const workspace = el.closest<HTMLElement>('.workspace')
      if (workspace) observer?.observe(workspace)
      measure()
    },
    { flush: 'post' },
  )

  onMounted(() => {
    observer = new ResizeObserver(() => measure())
    window.addEventListener('resize', measure)
    measure()
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
    scrollHost?.removeEventListener('scroll', onScroll)
    scrollHost = null
    window.removeEventListener('resize', measure)
  })

  return { tableHeight }
}
