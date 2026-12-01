import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE } from './constants'
import {
  brokerConfigsFromHqAll,
  fetchHqBrandConfig,
  hqResultMessage,
  parseAllConfigsJson,
  parseBrandConfigJson,
  patchHqBrandConfig,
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
})

describe('brand config HQ requests', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads one brand without an authorization header', async () => {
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
    expect(init?.headers).toBeUndefined()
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
