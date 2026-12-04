import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUTH_TOKEN_STORAGE_KEY, getAuthToken, withAuth } from './authToken'
import { fetchMainActivity } from './api'

describe('auth token', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the saved access token as a bearer header', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === AUTH_TOKEN_STORAGE_KEY ? 'jwt-from-verify' : null),
    })
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ total_users: 1 }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    expect(getAuthToken()).toBe('jwt-from-verify')
    await fetchMainActivity('all', '2026-01-01', '2026-01-31')

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer jwt-from-verify')
  })

  it('leaves requests unchanged when no token is saved', () => {
    vi.stubGlobal('localStorage', { getItem: () => null })
    expect(withAuth({ signal: undefined })).toEqual({ signal: undefined })
  })
})
