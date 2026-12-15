/** JSON 解析前保留超出安全整数范围的雪花 ID。匹配完整字符串以避开教材原文。 */
export function parseCourseJson(raw: string): unknown {
  return JSON.parse(raw.replace(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, value =>
    /^-?\d+$/.test(value) && !Number.isSafeInteger(Number(value)) ? JSON.stringify(value) : value
  ));
}
