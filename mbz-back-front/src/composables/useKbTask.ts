import { onBeforeUnmount, ref, type Ref } from 'vue'
import { fetchKbTask } from '@/api/kb'
import type { KbTask } from '@/types/admin'

/** 轮询间隔（毫秒）。 */
const POLL_INTERVAL = 1500

/** 连续失败上限，避免后端长时间不可用时无限轮询。 */
const MAX_ATTEMPTS = 120

export interface UseKbTask {
  /** 最近一次任务快照。 */
  task: Ref<KbTask | null>
  /** 是否正在轮询。 */
  running: Ref<boolean>
  /** 开始跟踪一个任务。 */
  start: (taskId: string) => void
  /** 停止轮询。 */
  stop: () => void
}

/**
 * 任务进度轮询。
 *
 * 解析、切块、向量化都是慢操作，后端返回 taskId 后由这里轮询进度；
 * 任务成功或失败即停止，由调用方决定刷新什么。
 */
export function useKbTask(onFinished?: (task: KbTask) => void): UseKbTask {
  const task = ref<KbTask | null>(null)
  const running = ref(false)
  let timer: number | null = null
  let failures = 0

  function stop() {
    if (timer !== null) {
      window.clearTimeout(timer)
      timer = null
    }
    running.value = false
  }

  async function poll(taskId: string) {
    try {
      const next = await fetchKbTask(taskId)
      failures = 0
      task.value = next
      if (next.status === 'succeeded' || next.status === 'failed') {
        stop()
        onFinished?.(next)
        return
      }
    } catch {
      // 单次轮询失败不打断流程：保留上一次的进度，下一轮继续。
      failures += 1
      if (failures >= MAX_ATTEMPTS) {
        stop()
        return
      }
    }
    timer = window.setTimeout(() => {
      void poll(taskId)
    }, POLL_INTERVAL)
  }

  function start(taskId: string) {
    stop()
    failures = 0
    running.value = true
    void poll(taskId)
  }

  onBeforeUnmount(stop)

  return { task, running, start, stop }
}
