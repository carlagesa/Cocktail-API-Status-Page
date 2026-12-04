import type { CheckResult, CheckStatus, OverallStatus, StatusSnapshot } from './types'

export interface Diagnosis {
  title: string
  detail: string
}

export function diagnose(snapshot: StatusSnapshot): Diagnosis | null {
  const current = snapshot.endpoints
    .map((e) => ({ id: e.id, result: e.current }))
    .filter((e): e is { id: string; result: CheckResult } => e.result !== null)
  if (current.length === 0) return null

  const host = new URL(snapshot.baseUrl).host
  const down = current.filter((c) => c.result.status === 'down')
  const health = current.find((c) => c.id === 'health')?.result
  const kinds = new Set(down.map((d) => d.result.errorKind))

  if (down.length === current.length) {
    if (kinds.has('dns')) {
      return {
        title: 'Load balancer hostname does not resolve',
        detail: `DNS lookup for ${host} returns no record. The ALB was likely destroyed or recreated with a new DNS name. Confirm with aws elbv2 describe-load-balancers and update the monitored URL.`,
      }
    }
    if (kinds.has('timeout')) {
      return {
        title: 'Requests to the load balancer are timing out',
        detail: 'The host resolves but never answers. Check the ALB security group allows inbound port 80 and that the listener is attached.',
      }
    }
    if (kinds.has('refused') || kinds.has('reset')) {
      return {
        title: 'Connections are being refused',
        detail: 'Something is listening at the address but rejecting the connection. Verify the ALB listener and target group configuration.',
      }
    }
    const statuses = new Set(down.map((d) => d.result.httpStatus))
    if (statuses.has(502) || statuses.has(503) || statuses.has(504)) {
      return {
        title: 'Load balancer has no healthy targets',
        detail: 'The ALB responds with 5xx. ECS tasks may be failing /health_check or crash-looping. Check ECS service events and the container logs in CloudWatch.',
      }
    }
    return { title: 'The API is unreachable', detail: down[0].result.error ?? 'Every endpoint failed its check.' }
  }

  if (down.length > 0 && health?.status !== 'down') {
    return {
      title: 'The app is up but data endpoints are failing',
      detail: '/health_check answers without touching the database, so these failures likely come from RDS connectivity, a pending migration, or an application error. Check the Django logs.',
    }
  }

  if (current.some((c) => c.result.errorKind === 'throttled')) {
    return {
      title: 'The monitor is being rate limited',
      detail: 'DRF AnonRateThrottle is returning 429. Raise the anon rate or allowlist the monitor.',
    }
  }

  if (current.some((c) => c.result.status === 'degraded')) {
    return {
      title: 'Responses are slower than usual',
      detail: 'Some endpoints are taking over 1.5 s. Check ECS CPU and memory use and RDS query performance.',
    }
  }

  return null
}

export const OVERALL_COPY: Record<OverallStatus, string> = {
  unknown: 'Running first checks',
  operational: 'All systems operational',
  degraded: 'Degraded performance',
  partial_outage: 'Partial outage',
  major_outage: 'Major outage',
}

export const STATUS_LABEL: Record<CheckStatus, string> = {
  operational: 'Operational',
  degraded: 'Degraded',
  down: 'Down',
}

export function overallTone(status: OverallStatus): CheckStatus | 'unknown' {
  if (status === 'operational') return 'operational'
  if (status === 'degraded' || status === 'partial_outage') return 'degraded'
  if (status === 'major_outage') return 'down'
  return 'unknown'
}

export const TONE_BG: Record<CheckStatus | 'unknown', string> = {
  operational: 'bg-operational',
  degraded: 'bg-degraded',
  down: 'bg-down',
  unknown: 'bg-muted-foreground',
}

export const TONE_TEXT: Record<CheckStatus | 'unknown', string> = {
  operational: 'text-operational',
  degraded: 'text-degraded',
  down: 'text-down',
  unknown: 'text-muted-foreground',
}

export function formatRelative(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.round(minutes / 60)}h ago`
}

// Pinned locale and zone so server and browser render identical text during hydration.
const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'UTC',
})

export function formatTime(timestamp: number): string {
  return `${timeFormatter.format(timestamp)} UTC`
}
