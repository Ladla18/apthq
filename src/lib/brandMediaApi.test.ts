import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE } from './constants'
import { browseMedia, mediaPreviewUrl, mediaUploadBroker, uploadMediaFile } from './brandMediaApi'

describe('brand media API', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('builds a preview url under brand-media paths', () => {
    const url = new URL(mediaPreviewUrl('navia', 'brand-config/logo.svg'))
    expect(url.origin + url.pathname).toBe(`${API_BASE}/api/v1/media/preview`)
    expect(url.searchParams.get('broker')).toBe('navia')
    expect(url.searchParams.get('path')).toBe('brand-config/logo.svg')
  })

  it('browses one folder level for a single broker', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      text: async () =>
        JSON.stringify({
          broker: 'navia',
          path: 'brand-config',
          folders: [{ name: 'icons', path: 'brand-config/icons' }],
          files: [],
          next_token: null,
        }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const list = await browseMedia('navia', 'brand-config')

    expect(list.folders[0]?.path).toBe('brand-config/icons')
    const [url] = fetchMock.mock.calls[0] as [string]
    const parsed = new URL(url)
    expect(parsed.pathname).toBe('/api/v1/media')
    expect(parsed.searchParams.get('broker')).toBe('navia')
    expect(parsed.searchParams.get('path')).toBe('brand-config')
  })

  it('uploads one image as multipart to the chosen brokers', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ path: 'brand-config/logo.svg', brokers: { navia: { ok: true } } }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    const file = new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' })

    await uploadMediaFile(file, 'brand-config', 'navia,globe')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_BASE}/api/v1/media/files`)
    expect(init.method).toBe('POST')
    const body = init.body as FormData
    expect(body.get('path')).toBe('brand-config')
    expect(body.get('broker')).toBe('navia,globe')
    expect(body.get('file')).toBeInstanceOf(File)
  })

  it('stores an apt brand-config upload under new-test', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ path: 'assets/dark.png', brokers: { 'new-test': { ok: true } } }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    const file = new File(['png'], 'dark.png', { type: 'image/png' })

    await uploadMediaFile(file, 'assets', 'apt')

    expect(mediaUploadBroker('apt')).toBe('new-test')
    const body = (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as FormData
    expect(body.get('broker')).toBe('new-test')
    expect(body.get('path')).toBe('assets')
  })
})
