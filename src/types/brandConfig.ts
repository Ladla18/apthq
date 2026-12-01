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
