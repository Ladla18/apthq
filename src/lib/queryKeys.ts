import type { BrokerKey, DateRange } from '../types/dashboard'

export type DashboardFilters = {
  broker: BrokerKey
  startDate: string
  endDate: string
}

export const dashboardKeys = {
  all: ['dashboard'] as const,
  mainActivity: (f: DashboardFilters) =>
    [...dashboardKeys.all, 'main-activity', f] as const,
  users: (f: DashboardFilters) => [...dashboardKeys.all, 'users', f] as const,
  liveTrading: (f: DashboardFilters) =>
    [...dashboardKeys.all, 'live-trading', f] as const,
  paperTrading: (f: DashboardFilters) =>
    [...dashboardKeys.all, 'paper-trading', f] as const,
  strategies: (f: DashboardFilters) =>
    [...dashboardKeys.all, 'strategies', f] as const,
  health: () => [...dashboardKeys.all, 'health'] as const,
}

export function filtersFrom(
  broker: BrokerKey,
  range: DateRange,
): DashboardFilters {
  return { broker, startDate: range.start, endDate: range.end }
}

export const healthKeys = {
  all: ['health-check'] as const,
  ltp: () => [...healthKeys.all, 'ltp-service'] as const,
  indicator: () => [...healthKeys.all, 'indicator-service'] as const,
  position: (id: string) => [...healthKeys.all, 'position', id] as const,
  orderPlacement: () => [...healthKeys.all, 'order-placement-service'] as const,
}

export const hqOpsKeys = {
  all: ['hq-ops'] as const,
  webhookSignals: (q: {
    message: string
    startDatetime: string
    endDatetime: string
    includeLogs: boolean
  }) => [...hqOpsKeys.all, 'webhook-signals', q] as const,
  orphanDiagnosis: (q: { strategyId: string; includeLogs: boolean }) =>
    [...hqOpsKeys.all, 'orphan-diagnosis', q] as const,
}

export const deepAnalyticsKeys = {
  all: ['deep-analytics'] as const,
  query: (q: {
    broker: string
    asOf?: string
    from?: string
    to?: string
    segments?: string[]
    strategyId?: string
  }) => [...deepAnalyticsKeys.all, q] as const,
}

export const brandMediaKeys = {
  all: ['brand-media'] as const,
  brokers: () => [...brandMediaKeys.all, 'brokers'] as const,
  list: (broker: string, path: string, page: string) =>
    [...brandMediaKeys.all, 'list', broker, path, page] as const,
}

export const brandConfigKeys = {
  all: ['brand-config'] as const,
  one: (broker: string) => [...brandConfigKeys.all, 'one', broker] as const,
  every: (configType?: string) =>
    [...brandConfigKeys.all, 'every', configType ?? ''] as const,
  history: (broker: string) => [...brandConfigKeys.all, 'history', broker] as const,
}

export const healthV3Keys = {
  all: ['health-check-v3'] as const,
  positionService: (broker: string, brokerScope: string, fetchUrl: string) =>
    [...healthV3Keys.all, 'position-service', broker, brokerScope, fetchUrl] as const,
}

export const debugStrategyKeys = {
  all: ['debug-strategy'] as const,
  aptdemo: ['debug-strategy', 'aptdemo'] as const,
}
