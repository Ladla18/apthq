import { withAuth } from './authToken'
import { API_BASE } from './constants'
import { API_ROUTES } from './endpoints'
import type {
  MediaActionResult,
  MediaBroker,
  MediaFile,
  MediaFolder,
  MediaList,
} from '../types/brandMedia'

function detailMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback
  const detail = (body as { detail?: unknown }).detail
  if (typeof detail === 'string' && detail.trim()) return detail.trim()
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (!item || typeof item !== 'object') return ''
        const msg = (item as { msg?: unknown }).msg
        return typeof msg === 'string' ? msg.trim() : ''
      })
      .filter(Boolean)
    if (messages.length) return messages.join('; ')
  }
  const message = (body as { message?: unknown }).message
  if (typeof message === 'string' && message.trim()) return message.trim()
  return fallback
}

async function readBody(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function mediaFetch(url: string, init?: RequestInit, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(url, withAuth({ ...init, signal }))
  const body = await readBody(res)
  if (!res.ok) {
    throw new Error(detailMessage(body, `${res.status} ${res.statusText}`))
  }
  return body
}

function mediaUrl(path: string, params?: URLSearchParams): string {
  const qs = params?.toString()
  return qs ? `${API_BASE}${path}?${qs}` : `${API_BASE}${path}`
}

export function mediaPreviewUrl(broker: string, path: string): string {
  const params = new URLSearchParams({ broker: broker.trim(), path })
  return mediaUrl(API_ROUTES.brandMedia.preview, params)
}

export async function listMediaBrokers(signal?: AbortSignal): Promise<MediaBroker[]> {
  const body = (await mediaFetch(mediaUrl(API_ROUTES.brandMedia.brokers), undefined, signal)) as {
    brokers?: MediaBroker[]
  }
  return body.brokers ?? []
}

export async function browseMedia(
  broker: string,
  path = '',
  options?: { recursive?: boolean; nextToken?: string },
  signal?: AbortSignal,
): Promise<MediaList> {
  const params = new URLSearchParams({ broker: broker.trim() })
  if (path) params.set('path', path)
  if (options?.recursive) params.set('recursive', 'true')
  if (options?.nextToken) params.set('next_token', options.nextToken)
  const body = (await mediaFetch(mediaUrl(API_ROUTES.brandMedia.list, params), undefined, signal)) as Partial<MediaList>
  return {
    broker: body.broker ?? broker,
    path: body.path ?? path,
    folders: (body.folders ?? []) as MediaFolder[],
    files: (body.files ?? []) as MediaFile[],
    next_token: body.next_token ?? null,
  }
}

export async function findMediaFile(
  path: string,
  broker = 'all',
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  const params = new URLSearchParams({ path, broker })
  return mediaFetch(mediaUrl(API_ROUTES.brandMedia.files, params), undefined, signal) as Promise<MediaActionResult>
}

export async function createMediaFolder(
  path: string,
  broker = 'all',
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.folders),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, broker }),
    },
    signal,
  ) as Promise<MediaActionResult>
}

/** Brand config calls Apt `apt`. Media file storage for that brand is `new-test`. */
export function mediaUploadBroker(broker: string): string {
  return broker
    .split(',')
    .map((part) => (part.trim().toLowerCase() === 'apt' ? 'new-test' : part.trim()))
    .filter(Boolean)
    .join(',')
}

export async function uploadMediaFile(
  file: File,
  path: string,
  broker: string,
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  const body = new FormData()
  body.set('file', file, file.name)
  body.set('path', path)
  body.set('broker', mediaUploadBroker(broker))
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.files),
    { method: 'POST', body },
    signal,
  ) as Promise<MediaActionResult>
}

export async function moveMedia(
  from: string,
  to: string,
  broker: string,
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.move),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, broker }),
    },
    signal,
  ) as Promise<MediaActionResult>
}

export async function replicateMedia(
  path: string,
  source: string,
  broker: string,
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.replicate),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, source, broker }),
    },
    signal,
  ) as Promise<MediaActionResult>
}

export async function deleteMediaFile(
  path: string,
  broker: string,
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  const params = new URLSearchParams({ path, broker })
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.files, params),
    { method: 'DELETE' },
    signal,
  ) as Promise<MediaActionResult>
}

export async function deleteMediaFolder(
  path: string,
  broker: string,
  signal?: AbortSignal,
): Promise<MediaActionResult> {
  const params = new URLSearchParams({ path, broker })
  return mediaFetch(
    mediaUrl(API_ROUTES.brandMedia.folders, params),
    { method: 'DELETE' },
    signal,
  ) as Promise<MediaActionResult>
}

export function summarizeMediaResult(result: MediaActionResult): string {
  const rows = Object.entries(result.brokers ?? {})
  if (!rows.length) return 'No broker result.'
  return rows
    .map(([slug, item]) => (item.ok ? `${slug} ok` : `${slug} failed${item.error ? `: ${item.error}` : ''}`))
    .join(' · ')
}
