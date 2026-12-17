import { API_ROUTES } from './endpoints'
import { apiGetJson } from './hqOpsApi'
import type { DeepAnalyticsQuery, DeepAnalyticsResponse } from '../types/deepAnalytics'

/** Empty filters are left out, so the default call sends only `broker` (standard windows). */
export function deepAnalyticsParams(query: DeepAnalyticsQuery): URLSearchParams {
  const params = new URLSearchParams({ broker: query.broker || 'all' })
  if (query.from && query.to) {
    params.set('from', query.from)
    params.set('to', query.to)
  } else if (query.asOf) {
    params.set('as_of', query.asOf)
  }
  if (query.segments?.length) params.set('segments', query.segments.join(','))
  const strategyId = query.strategyId?.trim()
  if (strategyId) params.set('strategy_id', strategyId)
  return params
}

export function fetchDeepAnalytics(
  query: DeepAnalyticsQuery,
  signal?: AbortSignal,
): Promise<DeepAnalyticsResponse> {
  return apiGetJson<DeepAnalyticsResponse>(
    API_ROUTES.deepUserAnalytics,
    deepAnalyticsParams(query),
    signal,
  )
}
