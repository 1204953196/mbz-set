import { http } from '@/api/http'
import type { LeadItem, LeadQuery, PageResult } from '@/types/admin'

/**
 * 后台营销线索只读接口封装（D-18 M9）。
 *
 * 路径相对 axios baseURL（/api/v1），统一响应已在 http 拦截器解包；
 * 手机号与微信号由后端接口层脱敏，前端不做二次处理。
 */
const LEAD_BASE = '/admin/sales/leads'

/** 线索列表：服务端分页 + 状态 / 渠道 / 时间筛选。 */
export function fetchLeads(query: LeadQuery): Promise<PageResult<LeadItem>> {
  return http.get<PageResult<LeadItem>>(LEAD_BASE, {
    params: {
      status: query.status || undefined,
      channel: query.channel || undefined,
      startTime: query.startTime || undefined,
      endTime: query.endTime || undefined,
      page: query.page,
      pageSize: query.pageSize,
    },
  })
}
