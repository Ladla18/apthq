export type StrategyType = 'INDICATOR' | 'MANUAL' | 'SUBSCRIBED' | 'DUPLICATE' | 'NONE'

export type SegmentGroupId = 'live_traders' | 'paper_only' | 'built_never_traded' | 'never_built'

export interface PnlSplit {
  profitable: number
  loss_or_flat: number
  no_trades: number
}

export interface Combination {
  key: string
  count: number
}

export interface DeepSegment {
  id: string
  name: string
  group: SegmentGroupId | string
  applicable: boolean
  count: number
  pnl_split: PnlSplit
  type_counts: Partial<Record<StrategyType, number>>
  combinations: Combination[]
}

export interface DeepAnalyticsResponse {
  mode: 'default' | 'range'
  as_of: string | null
  range: { from: string; to: string } | null
  timezone: string
  total_in_scope: number
  segments: DeepSegment[]
  brokers: Record<string, string>
}

export interface DeepAnalyticsFilters {
  mode: 'default' | 'range'
  asOf: string
  range: { start: string; end: string }
  strategyId: string
  segments: string[]
}

export interface DeepAnalyticsQuery {
  broker: string
  asOf?: string
  from?: string
  to?: string
  segments?: string[]
  strategyId?: string
}
