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
