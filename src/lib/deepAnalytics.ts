import type {
  Combination,
  DeepAnalyticsFilters,
  DeepAnalyticsQuery,
  DeepAnalyticsResponse,
  DeepSegment,
  SegmentGroupId,
  StrategyType,
} from '../types/deepAnalytics'

export const DEFAULT_VISIBLE_COMBINATIONS = 5

export const SEGMENT_IDS = [
  'L1', 'L2', 'L3', 'L4', 'L5',
  'V1', 'V2', 'V3', 'V4',
  'S1', 'S2', 'S3',
  'N1', 'N2', 'N3', 'N4', 'N5', 'N6',
]

export const SEGMENT_GROUPS: {
  id: SegmentGroupId
  label: string
  hint: string
  variant: 'live' | 'prac' | 'base' | 'user'
}[] = [
  { id: 'live_traders', label: 'Live traders', hint: 'L1–L5', variant: 'live' },
  { id: 'paper_only', label: 'Paper-only', hint: 'V1–V4', variant: 'prac' },
  { id: 'built_never_traded', label: 'Built, never traded', hint: 'S1–S3', variant: 'base' },
  { id: 'never_built', label: 'Never built', hint: 'N1–N6', variant: 'user' },
]

/** One-line meaning of each segment, shown in the card's info tooltip. */
export const SEGMENT_INFO: Record<string, string> = {
  L1: 'Has made a real live trade, and the latest one was in the last 14 days.',
  L2: 'Made live trades before, but none in the last 14 days. Net live P&L is positive.',
  L3: 'Same as L2, but net live P&L is zero or negative.',
  L4: 'Tried live trading (orders or positions) but has no successful or closed live trade.',
  L5: 'Has a live strategy switched on but no live order or position yet.',
  V1: 'Paper trades only. Net paper P&L is positive and logged in during the last 14 days.',
  V2: 'Paper trades only. Net paper P&L is positive but no login in the last 14 days.',
  V3: 'Paper trades only. Net paper P&L is zero or negative and logged in during the last 14 days.',
  V4: 'Paper trades only. Net paper P&L is zero or negative and no login in the last 14 days.',
  S1: 'Created a strategy, but it never ran or fired a signal.',
  S2: 'Has a strategy whose signals fired, but no trade followed.',
  S3: 'Built strategies, then deleted all of them. Never traded.',
  N1: 'Signed up in the last 14 days and has not built a strategy yet.',
  N2: 'No strategy, but logged in on 4 or more different days in the last 14 days.',
  N3: 'No strategy, but used the AI builder or ran a backtest.',
  N4: 'No strategy. Logged in on 2 or more days, latest login in the last 14 days.',
  N5: 'No strategy. Logged in on 2 or more days, but none in the last 14 days.',
  N6: 'No strategy. Visited on a single day only.',
}

/** Wording that differs in a custom range (N1 and N2 look at the whole range, not the last 14 days). */
export const SEGMENT_INFO_RANGE: Record<string, string> = {
  N1: 'Signed up inside the range and has not built a strategy yet.',
  N2: 'No strategy, but logged in on 4 or more different days inside the range.',
}

export const STRATEGY_TYPE_META: Record<StrategyType, { label: string; color: string }> = {
  INDICATOR: { label: 'Indicator', color: '#3b82f6' },
  MANUAL: { label: 'Manual', color: '#22c55e' },
  SUBSCRIBED: { label: 'Subscribed', color: '#8b5cf6' },
  DUPLICATE: { label: 'Duplicate', color: '#f59e0b' },
  NONE: { label: 'No strategy', color: '#6b7280' },
}

export const STRATEGY_TYPE_ORDER: StrategyType[] = [
  'INDICATOR',
  'MANUAL',
  'SUBSCRIBED',
  'DUPLICATE',
  'NONE',
]

export const PNL_META = {
  profitable: { label: 'Profitable', color: 'var(--live)' },
  loss_or_flat: { label: 'Loss / flat', color: 'var(--red)' },
  no_trades: { label: 'No trades', color: 'var(--text3)' },
} as const

/** Standard mode sends no date at all unless "as of" is set; range mode sends from/to. */
export function buildDeepAnalyticsQuery(
  broker: string,
  filters: DeepAnalyticsFilters,
): DeepAnalyticsQuery {
  const query: DeepAnalyticsQuery = { broker }
  if (filters.mode === 'range') {
    query.from = filters.range.start
    query.to = filters.range.end
  } else if (filters.asOf) {
    query.asOf = filters.asOf
  }
  if (filters.segments.length) query.segments = [...filters.segments]
  return query
}

export function percent(part: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.round((part / total) * 1000) / 10
}

/** Never shows "0%" for a non-zero count, so tiny slices stay visible in text. */
export function formatPercent(part: number, total: number): string {
  if (!total || total <= 0) return '—'
  const value = percent(part, total)
  if (part > 0 && value === 0) return '<0.1%'
  return `${value}%`
}

export function formatCount(value: number): string {
  return value.toLocaleString('en-IN')
}

/** `INDICATOR+MANUAL` -> `Indicator + Manual` */
export function combinationLabel(key: string): string {
  return key
    .split('+')
    .map((part) => STRATEGY_TYPE_META[part as StrategyType]?.label ?? part)
    .join(' + ')
}

export function combinationTypes(key: string): StrategyType[] {
  return key.split('+').filter((part): part is StrategyType => part in STRATEGY_TYPE_META)
}

export function splitCombinations(
  combinations: Combination[],
  limit = DEFAULT_VISIBLE_COMBINATIONS,
): { visible: Combination[]; hidden: Combination[]; hiddenCount: number } {
  const visible = combinations.slice(0, limit)
  const hidden = combinations.slice(limit)
  return { visible, hidden, hiddenCount: hidden.reduce((sum, c) => sum + c.count, 0) }
}

/** Every user in this segment has no strategy, so a strategy mix would be a single 100% bar. */
export function hasStrategyMix(segment: DeepSegment): boolean {
  return segment.combinations.some((c) => c.key !== 'NONE' && c.count > 0)
}

/** Only "no trades" users, so a profit split would be a single 100% bar. */
export function hasPnlSplit(segment: DeepSegment): boolean {
  return segment.pnl_split.profitable + segment.pnl_split.loss_or_flat > 0
}

export function groupSegments(segments: DeepSegment[]) {
  return SEGMENT_GROUPS.map((group) => {
    const items = segments.filter((s) => s.group === group.id)
    return { ...group, segments: items, total: items.reduce((sum, s) => sum + s.count, 0) }
  }).filter((group) => group.segments.length > 0)
}

export function failedBrokers(brokers: DeepAnalyticsResponse['brokers']): string[] {
  return Object.entries(brokers)
    .filter(([, status]) => status !== 'ok')
    .map(([slug]) => slug)
}

export function scopeLabel(data: DeepAnalyticsResponse): string {
  if (data.mode === 'range' && data.range) {
    return `Custom range ${data.range.from} → ${data.range.to} (IST, both days included)`
  }
  return `Standard windows as of ${data.as_of ?? 'today'}`
}
