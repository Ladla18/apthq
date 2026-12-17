/**
 * API route definitions — mirrors apt_hq_dashboard.js
 * Base URL: VITE_API_BASE (direct upstream host; no proxy required)
 */

export const API_ROUTES = {
  health: '/health',

  mainActivity: '/api/v1/main-activity',
  users: '/api/v1/users',
  liveTrading: '/api/v1/live-trading',
  paperTrading: '/api/v1/paper-trading',
  strategies: '/api/v1/strategies',

  healthCheck: {
    ltp: '/api/v1/health-check/ltp-service',
    indicator: '/api/v1/health-check/indicator-service',
    position: '/api/v1/health-check/position',
    orderPlacement: '/api/v1/health-check/order-placement-service',
  },

  deepUserAnalytics: '/api/v1/deep-user-analytics',

  webhookSignals: '/api/v1/webhook-signals',
  orphanDiagnosis: '/api/v1/orphan-diagnosis',
  activeUsers: {
    selectedClientLogin: '/api/v1/active-users/selected-client/login',
  },

  /** HQ brand theme. Sends the verify-otp access token. HQ adds the upstream signature. */
  brandConfig: {
    config: '/api/v1/brand-config',
    history: '/api/v1/brand-config/history',
    rollback: '/api/v1/brand-config/rollback',
  },

  /** Broker S3 images under brand-media/. Paths are relative to that prefix. */
  brandMedia: {
    brokers: '/api/v1/media/brokers',
    list: '/api/v1/media',
    preview: '/api/v1/media/preview',
    files: '/api/v1/media/files',
    folders: '/api/v1/media/folders',
    move: '/api/v1/media/move',
    replicate: '/api/v1/media/replicate',
  },

  /** Users & Auth API */
  auth: {
    login: '/v2/users/login',
    requestOtp: '/api/v1/auth/request-otp',
    verifyOtp: '/api/v1/auth/verify-otp',
  },
} as const

export type HealthCheckKind = keyof typeof API_ROUTES.healthCheck

export const HEALTH_CHECK_LABELS: Record<HealthCheckKind, string> = {
  ltp: 'LTP Service',
  indicator: 'Indicator Service',
  position: 'Position Lookup',
  orderPlacement: 'Order Placement Service',
}

/** Query params shared by all analytics endpoints */
export function analyticsParams(
  broker: string,
  startDate: string,
  endDate: string,
): URLSearchParams {
  const params = new URLSearchParams({ broker })
  if (startDate) params.set('start_date', startDate)
  if (endDate) params.set('end_date', endDate)
  return params
}

export function healthCheckPath(kind: HealthCheckKind): string {
  return API_ROUTES.healthCheck[kind]
}

export function userLoginUrl(userId: string, from?: string): string {
  const params = new URLSearchParams({ userId })
  if (from) params.set('from', from)
  return `${API_ROUTES.auth.login}?${params.toString()}`
}

export function requestOtpUrl(): string {
  return API_ROUTES.auth.requestOtp
}

export function verifyOtpUrl(): string {
  return API_ROUTES.auth.verifyOtp
}

export function selectedClientLoginUrl(brokerName: string): string {
  const params = new URLSearchParams({ brokername: brokerName })
  return `${API_ROUTES.activeUsers.selectedClientLogin}?${params.toString()}`
}
