import { describe, expect, it } from 'vitest'
import {
  buildDeepAnalyticsQuery,
  combinationLabel,
  combinationTypes,
  failedBrokers,
  formatPercent,
  groupSegments,
  hasPnlSplit,
  hasStrategyMix,
  percent,
  scopeLabel,
  SEGMENT_IDS,
  SEGMENT_INFO,
  SEGMENT_INFO_RANGE,
  splitCombinations,
} from './deepAnalytics'
import type {
  DeepAnalyticsFilters,
  DeepAnalyticsResponse,
  DeepSegment,
} from '../types/deepAnalytics'

function segment(overrides: Partial<DeepSegment> = {}): DeepSegment {
  return {
    id: 'L1',
    name: 'Live trader, active',
    group: 'live_traders',
    applicable: true,
    count: 10,
    pnl_split: { profitable: 4, loss_or_flat: 5, no_trades: 1 },
    type_counts: { INDICATOR: 6, MANUAL: 4 },
    combinations: [
      { key: 'INDICATOR', count: 6 },
      { key: 'MANUAL', count: 4 },
    ],
    ...overrides,
  }
}

const filters: DeepAnalyticsFilters = {
  mode: 'default',
  asOf: '',
  range: { start: '2026-12-01', end: '2026-12-05' },
  segments: [],
}

describe('segment info', () => {
  it('has a short description for every segment', () => {
    for (const id of SEGMENT_IDS) {
      expect(SEGMENT_INFO[id], id).toBeTruthy()
      expect(SEGMENT_INFO[id].length, id).toBeLessThan(110)
    }
  })

  it('keeps the range wording for N1 and N2 short too', () => {
    for (const text of Object.values(SEGMENT_INFO_RANGE)) {
      expect(text.length).toBeLessThan(110)
    }
  })
})

describe('percent helpers', () => {
  it('rounds to one decimal and guards a zero total', () => {
    expect(percent(1, 3)).toBe(33.3)
    expect(percent(5, 0)).toBe(0)
  })

  it('never shows 0% for a non-zero count', () => {
    expect(formatPercent(1, 100000)).toBe('<0.1%')
    expect(formatPercent(0, 100)).toBe('0%')
    expect(formatPercent(5, 0)).toBe('—')
    expect(formatPercent(50, 800)).toBe('6.3%')
  })
})

describe('combinations', () => {
  it('labels a combination key', () => {
    expect(combinationLabel('INDICATOR+MANUAL+SUBSCRIBED')).toBe('Indicator + Manual + Subscribed')
    expect(combinationLabel('NONE')).toBe('No strategy')
  })

  it('lists known types only', () => {
    expect(combinationTypes('INDICATOR+DUPLICATE')).toEqual(['INDICATOR', 'DUPLICATE'])
  })

  it('splits the top N and counts the hidden users', () => {
    const combos = Array.from({ length: 8 }, (_, i) => ({ key: `K${i}`, count: 8 - i }))
    const { visible, hidden, hiddenCount } = splitCombinations(combos, 5)
    expect(visible).toHaveLength(5)
    expect(hidden).toHaveLength(3)
    expect(hiddenCount).toBe(3 + 2 + 1)
  })

  it('shows everything when there are fewer than the limit', () => {
    const { visible, hidden } = splitCombinations([{ key: 'A', count: 1 }], 5)
    expect(visible).toHaveLength(1)
    expect(hidden).toHaveLength(0)
  })
})

describe('segment display rules', () => {
  it('hides the strategy mix when every user has no strategy', () => {
    expect(hasStrategyMix(segment({ combinations: [{ key: 'NONE', count: 800 }] }))).toBe(false)
    expect(hasStrategyMix(segment())).toBe(true)
  })

  it('hides the profit split when nobody traded', () => {
    expect(hasPnlSplit(segment({ pnl_split: { profitable: 0, loss_or_flat: 0, no_trades: 800 } }))).toBe(false)
    expect(hasPnlSplit(segment())).toBe(true)
  })

  it('groups segments in display order and totals them', () => {
    const groups = groupSegments([
      segment({ id: 'N6', group: 'never_built', count: 800 }),
      segment({ id: 'L1', group: 'live_traders', count: 10 }),
      segment({ id: 'L2', group: 'live_traders', count: 5 }),
    ])
    expect(groups.map((g) => g.id)).toEqual(['live_traders', 'never_built'])
    expect(groups[0].total).toBe(15)
    expect(groups[1].total).toBe(800)
  })
})

describe('buildDeepAnalyticsQuery', () => {
  it('standard mode with no as-of sends no date', () => {
    expect(buildDeepAnalyticsQuery('all', filters)).toEqual({ broker: 'all' })
  })

  it('standard mode with as-of', () => {
    expect(buildDeepAnalyticsQuery('smc', { ...filters, asOf: '2026-12-10' })).toEqual({
      broker: 'smc',
      asOf: '2026-12-10',
    })
  })

  it('range mode sends from/to and ignores a stale as-of', () => {
    expect(
      buildDeepAnalyticsQuery('all', { ...filters, mode: 'range', asOf: '2026-12-10' }),
    ).toEqual({ broker: 'all', from: '2026-12-01', to: '2026-12-05' })
  })

  it('adds the selected segments', () => {
    expect(buildDeepAnalyticsQuery('all', { ...filters, segments: ['L1'] })).toEqual({
      broker: 'all',
      segments: ['L1'],
    })
  })
})

describe('response helpers', () => {
  const base: DeepAnalyticsResponse = {
    mode: 'default',
    as_of: '2026-12-16',
    range: null,
    timezone: 'Asia/Kolkata',
    total_in_scope: 0,
    segments: [],
    brokers: { smc: 'ok', navia: 'failed' },
  }

  it('lists failed brokers', () => {
    expect(failedBrokers(base.brokers)).toEqual(['navia'])
  })

  it('describes the scope', () => {
    expect(scopeLabel(base)).toBe('Standard windows as of 2026-12-16')
    expect(
      scopeLabel({ ...base, mode: 'range', as_of: null, range: { from: '2026-12-01', to: '2026-12-05' } }),
    ).toContain('2026-12-01 → 2026-12-05')
  })
})
