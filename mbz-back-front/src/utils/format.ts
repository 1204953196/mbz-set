/**
 * 后端返回的时间是不带时区的本地时间字符串（如 "2026-12-01T20:52:41"，
 * 少数接口也可能是 "2026-12-01 20:52:41"）。
 * 这里只做展示用的格式化，统一成 "YYYY-MM-DD HH:mm:ss"。
 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const text = String(value).trim()
  // 空格分隔的日期时间在部分浏览器里解析不稳定，统一成 ISO 形式
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(text)
    ? text.replace(' ', 'T')
    : text
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return text

  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

/** 文件大小（字节）→ 人类可读文本。 */
export function formatFileSize(bytes: number | null | undefined): string {
  const size = Number(bytes)
  if (!Number.isFinite(size) || size <= 0) return '—'
  if (size < 1024) return size + ' B'
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB'
  return (size / 1024 / 1024).toFixed(1) + ' MB'
}
