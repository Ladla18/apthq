export type BrandConfigObject = Record<string, unknown>

export interface BrandConfigEnvelope<T> {
  success: boolean
  message: string
  data: T
}

export interface BrokerBrandConfig {
  brokerName: string
  config: BrandConfigObject
}

export interface PatchAllConfigsBody {
  configs: BrokerBrandConfig[]
}

export interface BrandConfigApiError {
  status: number
  message: string
}

export interface HqUpstream {
  success: boolean
  message: string
  data: BrandConfigObject
}

export interface HqBrokerResult {
  ok: boolean
  status: number | null
  body?: HqUpstream
  error?: string
}

export type HqBrandConfigOne = { broker: string } & HqBrokerResult

export interface HqBrandConfigAll {
  brokers: Record<string, HqBrokerResult>
}

export interface BrandConfigDiff {
  op: 'set' | 'unset'
  path: string
  before: unknown
  after?: unknown
}

export interface BrandConfigRevisionSummary {
  revision: number
  action: 'baseline' | 'update' | 'rollback'
  sourceRevision: number | null
  diff: BrandConfigDiff[]
  note: string | null
  createdAt: string
}

export interface BrandConfigHistoryPage {
  revisions: BrandConfigRevisionSummary[]
  pagination: {
    currentPage: number
    totalPages: number
    totalCount: number
    limit: number
    hasMore: boolean
  }
}

export interface BrandConfigRollbackData {
  changed: boolean
  revision: number
  sourceRevision: number | null
  diff: BrandConfigDiff[]
  config: BrandConfigObject
}
