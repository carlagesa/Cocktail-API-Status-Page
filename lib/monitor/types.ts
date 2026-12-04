import type { EndpointGroup } from './endpoints'

export type CheckStatus = 'operational' | 'degraded' | 'down'

export type OverallStatus =
  | 'unknown'
  | 'operational'
  | 'degraded'
  | 'partial_outage'
  | 'major_outage'

export type ErrorKind = 'dns' | 'timeout' | 'refused' | 'reset' | 'http' | 'payload' | 'throttled' | 'other'

export interface CheckResult {
  timestamp: number
  status: CheckStatus
  httpStatus: number | null
  latencyMs: number | null
  error: string | null
  errorKind: ErrorKind | null
}

export interface EndpointSnapshot {
  id: string
  name: string
  group: EndpointGroup
  method: string
  path: string
  description: string
  current: CheckResult | null
  history: CheckResult[]
  uptimePercent: number | null
}

export interface StatusEvent {
  id: string
  timestamp: number
  to: CheckStatus
  endpointNames: string[]
  detail: string | null
}

export interface StatusSnapshot {
  baseUrl: string
  region: string
  overall: OverallStatus
  checkedAt: number | null
  monitorStartedAt: number
  intervalMs: number
  historyLimit: number
  totalChecks: number
  medianLatencyMs: number | null
  uptimePercent: number | null
  endpoints: EndpointSnapshot[]
  events: StatusEvent[]
}
