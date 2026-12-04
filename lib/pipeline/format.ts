import type { RunOutcome } from './types'

export const OUTCOME_LABEL: Record<RunOutcome, string> = {
  success: 'Passed',
  failure: 'Failed',
  cancelled: 'Cancelled',
  skipped: 'Skipped',
  in_progress: 'Running',
  queued: 'Queued',
  other: 'Neutral',
}

export const OUTCOME_BG: Record<RunOutcome, string> = {
  success: 'bg-operational',
  failure: 'bg-down',
  in_progress: 'bg-degraded',
  queued: 'bg-degraded',
  cancelled: 'bg-muted-foreground/50',
  skipped: 'bg-muted-foreground/50',
  other: 'bg-muted-foreground/50',
}

export const OUTCOME_TEXT: Record<RunOutcome, string> = {
  success: 'text-operational',
  failure: 'text-down',
  in_progress: 'text-degraded',
  queued: 'text-degraded',
  cancelled: 'text-muted-foreground',
  skipped: 'text-muted-foreground',
  other: 'text-muted-foreground',
}

export function formatDuration(ms: number | null): string {
  if (ms === null) return 'in progress'
  const seconds = Math.round(ms / 1000)
  if (seconds < 1) return '<1s'
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function formatUntil(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.round((timestamp - now) / 1000))
  if (seconds < 5) return 'shortly'
  if (seconds < 60) return `in ${seconds}s`
  return `in ${Math.ceil(seconds / 60)}m`
}

export function formatAge(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 60) return `${days}d ago`
  return `${Math.round(days / 30)}mo ago`
}
