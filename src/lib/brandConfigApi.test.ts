import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE } from './constants'
import {
  brokerConfigsFromHqAll,
  fetchHqBrandConfig,
  fetchHqBrandConfigHistory,
  hqResultMessage,
  parseAllConfigsJson,
  parseBrandConfigJson,
  patchHqBrandConfig,
  rollbackHqBrandConfig,
} from './brandConfigApi'

describe('brandConfigApi parsing', () => {
  it('parses valid config object', () => {
    expect(parseBrandConfigJson('{"colors":{"primary":"#000"}}')).toEqual({
      colors: { primary: '#000' },
    })
  })

  it('rejects empty config object', () => {
    expect(() => parseBrandConfigJson('{}')).toThrow(/at least one key/)
  })

  it('parses all_configs patch body', () => {
    const body = parseAllConfigsJson(
      '{"configs":[{"brokerName":"SMC","config":{"key":"value"}}]}',
    )
    expect(body.configs).toHaveLength(1)
    expect(body.configs[0].brokerName).toBe('SMC')
  })

  it('rejects empty configs array', () => {
    expect(() => parseAllConfigsJson('{"configs":[]}')).toThrow(/non-empty/)
  })

  it('keeps only successful brands from an all response', () => {
    expect(
      brokerConfigsFromHqAll({
        apt: {
          ok: true,
          status: 200,
          body: {
            success: true,
            message: 'Config fetched successfully',
            data: { colors: { primary: '#E11D48' } },
          },
        },
        bajaj: { ok: false, status: null, error: 'timed out' },
      }),
    ).toEqual([
      { brokerName: 'apt', config: { colors: { primary: '#E11D48' } } },
    ])
  })

  it('shows the upstream error without treating it as a document', () => {
    expect(hqResultMessage({ ok: false, status: null, error: 'timed out' })).toBe(
      'timed out',
    )
  })

  it('turns an HTML 404 page into a short route error', () => {
    const html =
      '<!DOCTYPE html><html><body><pre>Cannot GET /v2/hq_dashboard/brand-config</pre></body></html>'
    expect(hqResultMessage({ ok: false, status: 404, error: html })).toBe(
      'Route not found (GET /v2/hq_dashboard/brand-config)',
    )
  })
})

describe('brand config HQ requests', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads one brand with the verify-otp bearer token', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'jwt-from-verify' })
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        broker: 'apt',
        ok: true,
        status: 200,
        body: {
          success: true,
          message: 'Config fetched successfully',
          data: { key: 'tradebulls', colors: { primary: '#E11D48' } },
        },
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchHqBrandConfig('apt')

    expect(result.ok).toBe(true)
    expect(result.body?.data.colors).toEqual({ primary: '#E11D48' })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined]
    expect(url).toBe(`${API_BASE}/api/v1/brand-config?broker=apt`)
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer jwt-from-verify')
  })

  it('loads history for one brand and rolls a revision back', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            broker: 'apt',
            ok: true,
            status: 200,
            body: {
              success: true,
              message: 'Rolled back',
              data: { changed: true, revision: 7, sourceRevision: 4, diff: [], config: { key: 'apt' } },
            },
          }),
        }
      }
      return {
        ok: true,
        json: async () => ({
          broker: 'apt',
          ok: true,
          status: 200,
          body: {
            success: true,
            message: 'History fetched',
            data: {
              revisions: [{ revision: 4, action: 'update', sourceRevision: null, diff: [], note: null, createdAt: '2026-12-04T00:00:00Z' }],
              pagination: { currentPage: 1, totalPages: 1, totalCount: 1, limit: 20, hasMore: false },
            },
          },
        }),
      }
    })
    vi.stubGlobal('localStorage', { getItem: () => 'jwt-from-verify' })
    vi.stubGlobal('fetch', fetchMock)

    const history = await fetchHqBrandConfigHistory('apt')
    expect(history.revisions[0]?.revision).toBe(4)
    const historyUrl = new URL(fetchMock.mock.calls[0]?.[0] as string)
    expect(historyUrl.pathname).toBe('/api/v1/brand-config/history')
    expect(historyUrl.searchParams.get('broker')).toBe('apt')

    await expect(rollbackHqBrandConfig('apt', 4)).resolves.toEqual({ key: 'apt' })
    const [, rollbackInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(rollbackInit.method).toBe('POST')
    expect(JSON.parse(String(rollbackInit.body))).toEqual({ broker: 'apt', revision: 4 })
    expect(new Headers(rollbackInit.headers).get('Authorization')).toBe('Bearer jwt-from-verify')
  })

  it('sends the full document on replace and returns the saved copy', async () => {
    const saved = { key: 'tradebulls', colors: { primary: '#E11D48' } }
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        broker: 'apt',
        ok: true,
        status: 200,
        body: {
          success: true,
          message: 'Config updated successfully',
          data: saved,
        },
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const config = { key: 'tradebulls', colors: { primary: '#E11D48' }, features: { brandConfigDummy: true } }
    await expect(patchHqBrandConfig('apt', config)).resolves.toEqual(saved)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_BASE}/api/v1/brand-config`)
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(String(init.body))).toEqual({ broker: 'apt', config })
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
  })

  it('surfaces HQ validation without opening a saved document', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 422,
        statusText: 'Unprocessable Entity',
        json: async () => ({
          detail: [
            {
              loc: ['body', 'config'],
              msg: 'At least one config key is required',
              type: 'value_error',
            },
          ],
        }),
      })),
    )

    await expect(patchHqBrandConfig('apt', { key: 'apt' })).rejects.toThrow(
      /At least one config key is required/,
    )
    await expect(patchHqBrandConfig('all', { key: 'apt' })).rejects.toThrow(/cannot be saved/)
  })
})
