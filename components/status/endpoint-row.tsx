'use client'

import { useState } from 'react'
import { STATUS_LABEL, TONE_BG, TONE_TEXT, formatTime } from '@/lib/monitor/diagnose'
import type { CheckResult, EndpointSnapshot } from '@/lib/monitor/types'
import { cn } from '@/lib/utils'

interface EndpointRowProps {
  endpoint: EndpointSnapshot
  historyLimit: number
  baseUrl: string
}

function describeResult(result: CheckResult) {
  const parts = [result.httpStatus ? `HTTP ${result.httpStatus}` : null, result.latencyMs !== null ? `${result.latencyMs} ms` : null, result.error]
  return parts.filter(Boolean).join(' · ')
}

export function EndpointRow({ endpoint, historyLimit, baseUrl }: EndpointRowProps) {
  const [hovered, setHovered] = useState<CheckResult | null>(null)
  const current = endpoint.current
  const tone = current?.status ?? 'unknown'
  const padding = Math.max(0, historyLimit - endpoint.history.length)
  const slots: (CheckResult | null)[] = [...Array<null>(padding).fill(null), ...endpoint.history]
  const shown = hovered ?? current

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium">{endpoint.name}</p>
          <a
            href={`${baseUrl}${endpoint.path}`}
            target="_blank"
            rel="noreferrer"
            className="truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <span className="text-foreground">{endpoint.method}</span> {endpoint.path}
          </a>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn('size-2 rounded-full', TONE_BG[tone])} aria-hidden="true" />
          <span className={cn('text-sm font-medium', TONE_TEXT[tone])}>
            {current ? STATUS_LABEL[current.status] : 'Pending'}
          </span>
        </div>
      </div>

      <div
        role="img"
        aria-label={
          endpoint.uptimePercent !== null
            ? `${endpoint.uptimePercent}% uptime over the last ${endpoint.history.length} checks`
            : 'No checks recorded yet'
        }
        className="flex h-8 gap-0.5"
        onMouseLeave={() => setHovered(null)}
      >
        {slots.map((result, i) => (
          <span
            key={result ? `${result.timestamp}` : `empty-${i}`}
            aria-hidden="true"
            onMouseEnter={() => setHovered(result)}
            className={cn(
              'flex-1 rounded-sm transition-opacity',
              i < historyLimit / 2 && 'hidden sm:block',
              result ? TONE_BG[result.status] : 'bg-secondary',
              hovered && hovered !== result && 'opacity-50',
            )}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
        <span className="min-w-0 truncate">
          {shown ? (
            <>
              <span className="text-foreground">{formatTime(shown.timestamp)}</span>
              {' · '}
              {describeResult(shown)}
            </>
          ) : (
            endpoint.description
          )}
        </span>
        <span className="tabular-nums">
          {endpoint.uptimePercent !== null ? `${endpoint.uptimePercent}% uptime` : 'No data'}
        </span>
      </div>
    </li>
  )
}
