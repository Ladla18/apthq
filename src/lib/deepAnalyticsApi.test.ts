import { describe, expect, it } from 'vitest'
import { deepAnalyticsParams } from './deepAnalyticsApi'
import { API_ROUTES } from './endpoints'

describe('deepAnalyticsParams', () => {
  it('uses the HQ route', () => {
    expect(API_ROUTES.deepUserAnalytics).toBe('/api/v1/deep-user-analytics')
  })

  it('sends only broker for standard windows (no date)', () => {
    expect(deepAnalyticsParams({ broker: 'all' }).toString()).toBe('broker=all')
  })

  it('defaults an empty broker to all', () => {
    expect(deepAnalyticsParams({ broker: '' }).get('broker')).toBe('all')
  })

  it('sends as_of when set', () => {
    const params = deepAnalyticsParams({ broker: 'smc', asOf: '2026-12-10' })
    expect(params.get('as_of')).toBe('2026-12-10')
    expect(params.has('from')).toBe(false)
  })

  it('sends from and to together and drops as_of', () => {
    const params = deepAnalyticsParams({
      broker: 'all',
      asOf: '2026-12-10',
      from: '2026-12-01',
      to: '2026-12-05',
    })
    expect(params.get('from')).toBe('2026-12-01')
    expect(params.get('to')).toBe('2026-12-05')
    expect(params.has('as_of')).toBe(false)
  })

  it('ignores a lone from or to', () => {
    const params = deepAnalyticsParams({ broker: 'all', from: '2026-12-01' })
    expect(params.has('from')).toBe(false)
    expect(params.has('to')).toBe(false)
  })

  it('joins segments and trims the strategy id', () => {
    const params = deepAnalyticsParams({
      broker: 'all',
      segments: ['L1', 'N6'],
      strategyId: '  abc-123 ',
    })
    expect(params.get('segments')).toBe('L1,N6')
    expect(params.get('strategy_id')).toBe('abc-123')
  })

  it('omits empty segments and a blank strategy id', () => {
    const params = deepAnalyticsParams({ broker: 'all', segments: [], strategyId: '   ' })
    expect(params.toString()).toBe('broker=all')
  })
})
