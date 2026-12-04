import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OVERALL_COPY, TONE_BG, TONE_TEXT, diagnose, formatRelative, overallTone } from '@/lib/monitor/diagnose'
import type { StatusSnapshot } from '@/lib/monitor/types'
import { cn } from '@/lib/utils'

interface OverallBannerProps {
  snapshot: StatusSnapshot
  now: number | null
  isChecking: boolean
  onCheckNow: () => void
  fetchError: string | null
}

export function OverallBanner({ snapshot, now, isChecking, onCheckNow, fetchError }: OverallBannerProps) {
  const tone = overallTone(snapshot.overall)
  const diagnosis = diagnose(snapshot)
  const host = new URL(snapshot.baseUrl).host
  const nextCheckIn =
    now && snapshot.checkedAt
      ? Math.max(0, Math.ceil((snapshot.checkedAt + snapshot.intervalMs - now) / 1000))
      : null

  return (
    <section aria-labelledby="overall-status" className="flex flex-col gap-6 rounded-xl border bg-card p-6 md:p-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-4">
          <span className="relative mt-2 flex size-3 shrink-0" aria-hidden="true">
            <span className={cn('status-ping absolute inset-0 rounded-full', TONE_BG[tone])} />
            <span className={cn('relative size-3 rounded-full', TONE_BG[tone])} />
          </span>
          <div className="flex flex-col gap-2">
            <h1 id="overall-status" className="text-2xl font-semibold tracking-tight text-balance md:text-4xl">
              {OVERALL_COPY[snapshot.overall]}
            </h1>
            <p className="font-mono text-sm text-muted-foreground break-all">
              {host}
              <span className="text-border">{' / '}</span>
              {snapshot.region}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <Button variant="secondary" onClick={onCheckNow} disabled={isChecking} className="gap-2">
            <RefreshCw className={cn('size-4', isChecking && 'animate-spin')} aria-hidden="true" />
            {isChecking ? 'Checking' : 'Check now'}
          </Button>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {now && snapshot.checkedAt ? (
              <>
                {'Checked '}
                {formatRelative(snapshot.checkedAt, now)}
                {nextCheckIn !== null && !isChecking ? ` · next in ${nextCheckIn}s` : ''}
              </>
            ) : (
              'Waiting for first check'
            )}
          </p>
        </div>
      </div>

      {diagnosis && (
        <div className="flex gap-3 rounded-lg bg-secondary p-4">
          <TriangleAlert className={cn('mt-0.5 size-5 shrink-0', TONE_TEXT[tone])} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <p className="font-medium">{diagnosis.title}</p>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{diagnosis.detail}</p>
          </div>
        </div>
      )}

      {fetchError && (
        <p role="alert" className="text-sm text-down">
          {'Could not reach the monitor: '}
          {fetchError}
        </p>
      )}
    </section>
  )
}
