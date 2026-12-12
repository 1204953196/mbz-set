import { computed, ref } from 'vue'

/**
 * 主题状态：浅色 / 深色 / 跟随系统。
 *
 * 实现要点：
 * - **单一真源**是 <html> 上的 `dark` class——Element Plus 的深色变量与
 *   我们自己那套 `html.dark` 令牌都挂在它上面，改 class 即全站生效。
 * - **首帧不闪白**：`initTheme()` 在 createApp 之前同步执行（见 main.ts），
 *   不等 Vue 挂载。
 * - **跟随系统**时监听 prefers-color-scheme，系统切换即时生效。
 * - 选择写入 localStorage；隐私模式下写入失败也不影响本次会话。
 */

export type ThemeMode = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'healthcare.theme'

function readStored(): ThemeMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

const prefersDark =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

const mode = ref<ThemeMode>(readStored())
const systemDark = ref(prefersDark?.matches ?? false)

const isDark = computed(
  () => mode.value === 'dark' || (mode.value === 'system' && systemDark.value),
)

function apply(dark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  // 移动端浏览器地址栏跟随主题
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#070d16' : '#eef3f9')
}

function setMode(next: ThemeMode) {
  mode.value = next
  try {
    if (next === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* 隐私模式：只影响持久化，不影响当前主题 */
  }
  apply(isDark.value)
}

/** 在浅色与深色之间切换；当前是「跟随系统」时，按系统对立面落定。 */
function toggle() {
  setMode(isDark.value ? 'light' : 'dark')
}

/** 在 createApp 之前调用一次：同步根 class 并开始监听系统主题。 */
export function initTheme() {
  apply(isDark.value)
  prefersDark?.addEventListener?.('change', (event) => {
    systemDark.value = event.matches
    apply(isDark.value)
  })
}

export function useTheme() {
  return {
    mode,
    isDark,
    setMode,
    toggle,
  }
}
