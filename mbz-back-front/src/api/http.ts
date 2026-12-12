import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { clearAdminToken, getAdminToken } from '@/utils/adminToken'

/**
 * 统一的 HTTP 客户端。
 *
 * 用相对路径（/api/v1），实际由 Vite dev server 代理或生产网关转发到后端，
 * 因此前端代码不需要知道后端主机名，也不涉及跨域。
 *
 * 鉴权（X-Admin-Token）与统一响应包裹（{code,message,data,traceId}）：
 * 响应拦截器把包裹拆开 —— code !== 0 抛 RequestError，成功时把 data 直接交给调用方。
 */

/** 后端统一响应包裹。 */
export interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
  traceId: string
}

/**
 * 不设全局 Content-Type：
 * JSON 请求由 axios 在 transformRequest 里自动补 application/json，
 * multipart 上传则由浏览器自己带 boundary，两条路互不干扰。
 */
const client = axios.create({
  baseURL: '/api/v1',
  // 向量化等接口可能偏慢，超时放宽。
  timeout: 60_000,
})

/** 后端错误响应体的最小形状，只取展示需要的字段。 */
interface ApiError {
  code?: string
  message?: string
}

/** 登录后所有请求都带上管理端令牌；未登录时不加头。 */
client.interceptors.request.use((config) => {
  const token = getAdminToken()
  if (token) config.headers.set('X-Admin-Token', token)
  // multipart 上传必须让浏览器自己带 Content-Type 边界，这里把任何预设值清掉。
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }
  return config
})

/**
 * 把后端返回的错误统一成一个可直接展示给用户的一句话。
 *
 * message 已经是不含技术细节的「人话」；拿不到时就退回到按状态码推断的通用提示。
 */
function toUserMessage(error: AxiosError): string {
  const data = error.response?.data as Partial<ApiError> | undefined
  if (data?.message) return data.message

  const status = error.response?.status
  if (status) {
    if (status >= 500) return '服务暂时不可用，请稍后再试。'
    if (status === 404) return '未找到对应的记录。'
    if (status === 409) return '操作与当前状态冲突，请刷新后重试。'
    if (status === 422) return '请求参数格式不正确，请检查后重试。'
    return `请求失败（${status}）。`
  }
  // 没有响应，通常是网络不通或后端未启动 / 超时。
  if (error.code === 'ECONNABORTED') return '请求超时，后端可能还在加载，请稍后重试。'
  return '无法连接后端服务，请确认服务已启动。'
}

/** 带用户可读信息的请求错误，页面层可直接取 message 提示。 */
export class RequestError extends Error {
  code: string
  status?: number

  constructor(message: string, code: string, status?: number) {
    super(message)
    this.name = 'RequestError'
    this.code = code
    this.status = status
  }
}

client.interceptors.response.use(
  (response: AxiosResponse) => {
    const body = response.data as ApiEnvelope<unknown> | null
    // 后端约定 HTTP 状态码真实；这里再兜一层「HTTP 200 但 code 不为 0」的业务错误。
    if (body && typeof body.code === 'number' && body.code !== 0) {
      if (response.status === 401) clearAdminToken()
      throw new RequestError(
        body.message || '请求失败，请稍后重试。',
        String(body.code),
        response.status,
      )
    }
    // 解包：调用方直接拿 data。
    return (body ? body.data : null) as unknown as AxiosResponse
  },
  (error: AxiosError) => {
    const data = error.response?.data as Partial<ApiError> | undefined
    // 令牌失效：清掉本地会话，路由守卫会把用户送回登录页。
    if (error.response?.status === 401) clearAdminToken()
    throw new RequestError(
      toUserMessage(error),
      data?.code ?? 'network_error',
      error.response?.status,
    )
  },
)

/**
 * 对外的客户端视图。
 *
 * 响应拦截器已经把 {code,message,data,traceId} 解包成 data，
 * 所以这里的方法直接返回业务数据，调用方拿到的就是 data。
 */
export interface AdminHttpClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
}

export const http = client as unknown as AdminHttpClient
