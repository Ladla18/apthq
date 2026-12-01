export interface MediaBroker {
  slug: string
  bucket: string
  region: string
}

export interface MediaFolder {
  name: string
  path: string
}

export interface MediaFile {
  name: string
  path: string
  key: string
  size: number
  content_type: string
  last_modified: string
  url: string
}

export interface MediaList {
  broker: string
  path: string
  folders: MediaFolder[]
  files: MediaFile[]
  next_token: string | null
}

export interface MediaBrokerResult {
  ok: boolean
  error?: string
  exists?: boolean
  url?: string
  key?: string
  size?: number
  content_type?: string
  count?: number
}

export interface MediaActionResult {
  path?: string
  key?: string
  from?: string
  to?: string
  source?: string
  brokers: Record<string, MediaBrokerResult>
}
