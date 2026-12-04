import { withAuth } from './authToken'
import { API_BASE } from './constants'
import { API_ROUTES } from './endpoints'
import type {
  BrandConfigHistoryPage,
  BrandConfigObject,
  BrandConfigRollbackData,
  BrokerBrandConfig,
  HqBrandConfigAll,
  HqBrandConfigOne,
  HqBrokerResult,
  PatchAllConfigsBody,
} from '../types/brandConfig'

const TOKEN_STORAGE_KEY = 'apthq-brand-config-token'
export const BRAND_CONFIG_TOKEN_CHANGED = 'apthq-brand-config-token-changed'

export function getBrandConfigToken(): string {
  return localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() ?? ''
}

export function setBrandConfigToken(token: string): void {
  const trimmed = token.trim()
  if (trimmed) localStorage.setItem(TOKEN_STORAGE_KEY, trimmed)
  else localStorage.removeItem(TOKEN_STORAGE_KEY)
  window.dispatchEvent(
    new CustomEvent(BRAND_CONFIG_TOKEN_CHANGED, { detail: trimmed }),
  )
}

function plainApiError(message: string): string {
  const text = message.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const missing = text.match(/Cannot (GET|POST|PUT|PATCH|DELETE) (\S+)/i)
  if (missing) return `Route not found (${missing[1].toUpperCase()} ${missing[2]})`
  if (text.length > 180) return `${text.slice(0, 177)}...`
  return text || 'Request failed'
}

function hqDetailMessage(body: unknown, fallback: string): string {
  if (typeof body === 'string') return plainApiError(body)
  if (!body || typeof body !== 'object') return plainApiError(fallback)
  const detail = (body as { detail?: unknown }).detail
  if (typeof detail === 'string' && detail.trim()) return plainApiError(detail)
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (!item || typeof item !== 'object') return ''
        const msg = (item as { msg?: unknown }).msg
        return typeof msg === 'string' ? msg.trim() : ''
      })
      .filter(Boolean)
    if (messages.length) return plainApiError(messages.join('; '))
  }
  return plainApiError(fallback)
}

function messageFromBody(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const record = body as Record<string, unknown>
  if (typeof record.error === 'string' && record.error.trim()) return record.error.trim()
  if (typeof record.message === 'string' && record.message.trim()) return record.message.trim()
  if (Array.isArray(record.message)) {
    const parts = record.message
      .map((item) => {
        if (!item || typeof item !== 'object') return ''
        const message = (item as { message?: unknown }).message
        return typeof message === 'string' ? message.trim() : ''
      })
      .filter(Boolean)
    if (parts.length) return parts.join('; ')
  }
  return null
}

export function hqResultMessage(result: HqBrokerResult): string {
  if (result.error?.trim()) return plainApiError(result.error)
  const fromBody = messageFromBody(result.body)
  if (fromBody) return plainApiError(fromBody)
  if (result.status != null) return `Brand request failed (${result.status})`
  return 'Brand request failed'
}

export function brokerConfigsFromHqAll(
  brokers: Record<string, HqBrokerResult> | undefined,
): BrokerBrandConfig[] {
  if (!brokers) return []
  return Object.entries(brokers).flatMap(([broker, result]) => {
    if (!result.ok || !result.body) return []
    return [{ brokerName: broker, config: result.body.data ?? {} }]
  })
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch {
    return null
  }
}

function hqUrl(path: string, params?: URLSearchParams): string {
  const qs = params?.toString()
  return qs ? `${API_BASE}${path}?${qs}` : `${API_BASE}${path}`
}

/** HQ still checks the verify-otp access token. The upstream signature is added by HQ. */
async function hqFetch(
  path: string,
  params: URLSearchParams | undefined,
  init: RequestInit | undefined,
  signal?: AbortSignal,
): Promise<unknown> {
  const res = await fetch(hqUrl(path, params), withAuth({ ...init, signal }))
  const body = await readJson(res)
  if (!res.ok) {
    throw new Error(hqDetailMessage(body, `${res.status} ${res.statusText}`))
  }
  return body
}

/** One brand. `ok: false` is returned so the editor stays closed. */
export async function fetchHqBrandConfig(
  broker: string,
  signal?: AbortSignal,
): Promise<HqBrandConfigOne> {
  const slug = broker.trim()
  if (!slug || slug === 'all') {
    throw new Error('Choose one brand. all is read-only.')
  }
  const params = new URLSearchParams({ broker: slug })
  return hqFetch(API_ROUTES.brandConfig.config, params, undefined, signal) as Promise<HqBrandConfigOne>
}

/** Every configured brand. A timed-out brand stays in the map with ok: false. */
export async function fetchHqBrandConfigs(
  configType?: string,
  signal?: AbortSignal,
): Promise<HqBrandConfigAll> {
  const params = new URLSearchParams({ broker: 'all' })
  if (configType?.trim()) params.set('config_type', configType.trim())
  return hqFetch(API_ROUTES.brandConfig.config, params, undefined, signal) as Promise<HqBrandConfigAll>
}

export async function fetchAllBrandConfigs(
  configType?: string,
  signal?: AbortSignal,
): Promise<BrokerBrandConfig[]> {
  const all = await fetchHqBrandConfigs(configType, signal)
  return brokerConfigsFromHqAll(all.brokers)
}

/**
 * Replaces one brand document. Keys omitted from `config` are deleted upstream.
 */
export async function patchHqBrandConfig(
  broker: string,
  config: BrandConfigObject,
  signal?: AbortSignal,
): Promise<BrandConfigObject> {
  const slug = broker.trim()
  if (!slug || slug === 'all') {
    throw new Error('Choose one brand. all cannot be saved.')
  }
  if (!config || !Object.keys(config).length) {
    throw new Error('At least one config key is required')
  }

  const result = (await hqFetch(
    API_ROUTES.brandConfig.config,
    undefined,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ broker: slug, config }),
    },
    signal,
  )) as HqBrandConfigOne

  if (!result.ok || !result.body) {
    throw new Error(hqResultMessage(result))
  }
  return result.body.data ?? config
}

function requireOneBroker(broker: string): string {
  const slug = broker.trim()
  if (!slug || slug === 'all') throw new Error('Choose one brand. all is not a history target.')
  return slug
}

export async function fetchHqBrandConfigHistory(
  broker: string,
  page = 1,
  limit = 20,
  signal?: AbortSignal,
): Promise<BrandConfigHistoryPage> {
  const slug = requireOneBroker(broker)
  const params = new URLSearchParams({
    broker: slug,
    page: String(page),
    limit: String(limit),
  })
  const result = (await hqFetch(
    API_ROUTES.brandConfig.history,
    params,
    undefined,
    signal,
  )) as HqBrandConfigOne
  if (!result.ok || !result.body) throw new Error(hqResultMessage(result))
  const data = result.body.data as unknown as BrandConfigHistoryPage
  return {
    revisions: data.revisions ?? [],
    pagination: data.pagination,
  }
}

export async function rollbackHqBrandConfig(
  broker: string,
  revision: number,
  note?: string,
  signal?: AbortSignal,
): Promise<BrandConfigObject> {
  const slug = requireOneBroker(broker)
  const result = (await hqFetch(
    API_ROUTES.brandConfig.rollback,
    undefined,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        broker: slug,
        revision,
        ...(note?.trim() ? { note: note.trim() } : {}),
      }),
    },
    signal,
  )) as HqBrandConfigOne
  if (!result.ok || !result.body) throw new Error(hqResultMessage(result))
  const data = result.body.data as unknown as BrandConfigRollbackData
  return data.config ?? {}
}

export function parseBrandConfigJson(raw: string): BrandConfigObject {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Config must be a JSON object')
  }
  if (!Object.keys(parsed as object).length) {
    throw new Error('Config must contain at least one key')
  }
  return parsed as BrandConfigObject
}

export function parseAllConfigsJson(raw: string): PatchAllConfigsBody {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Body must be a JSON object with a configs array')
  }
  const configs = (parsed as PatchAllConfigsBody).configs
  if (!Array.isArray(configs) || !configs.length) {
    throw new Error('configs must be a non-empty array')
  }
  return parsed as PatchAllConfigsBody
}

export function formatBrandConfigJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
