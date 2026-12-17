import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchDeepAnalytics } from '../lib/deepAnalyticsApi'
import { deepAnalyticsKeys } from '../lib/queryKeys'
import type { DeepAnalyticsQuery } from '../types/deepAnalytics'

export function useDeepAnalytics(query: DeepAnalyticsQuery) {
  return useQuery({
    queryKey: deepAnalyticsKeys.query(query),
    queryFn: ({ signal }) => fetchDeepAnalytics(query, signal),
    staleTime: 300_000,
    placeholderData: keepPreviousData,
  })
}
