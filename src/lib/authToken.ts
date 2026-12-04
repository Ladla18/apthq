export const AUTH_TOKEN_STORAGE_KEY = 'apthq-auth-token'

export function getAuthToken(): string {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)?.trim() ?? ''
  } catch {
    return ''
  }
}

/** Adds the verify-otp bearer token without replacing an Authorization header already set. */
export function withAuth(init?: RequestInit): RequestInit {
  const token = getAuthToken()
  if (!token) return init ?? {}
  const headers = new Headers(init?.headers)
  if (!headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return { ...init, headers }
}

const unauthorizedListeners = new Set<() => void>()

/** Fires when an HQ request that sent the login token gets HTTP 401. */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

/** HQ fetch. A 401 on a request that carried the login token ends the session. */
export async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const next = withAuth(init)
  const sentToken = new Headers(next.headers).has('Authorization')
  const res = await fetch(input, next)
  if (sentToken && res.status === 401) {
    unauthorizedListeners.forEach((listener) => listener())
  }
  return res
}
