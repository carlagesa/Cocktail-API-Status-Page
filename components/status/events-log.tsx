import { STATUS_LABEL, TONE_BG, formatRelative, formatTime } from '@/lib/monitor/diagnose'
import type { StatusEvent } from '@/lib/monitor/types'
import { cn } from '@/lib/utils'

const VERB = {
  operational: 'recovered',
  degraded: 'degraded',
  down: 'went down',
} as const

function summarizeNames(names: string[]) {
  if (names.length <= 2) return names.join(' and ')
  return `${names.length} endpoints`
}

export function EventsLog({ events, now }: { events: StatusEvent[]; now: number | null }) {
  return (
    <section aria-labelledby="events-heading" className="flex flex-col gap-4">
      <h2 id="events-heading" className="text-lg font-semibold">
        Recent events
      </h2>
      {events.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-6 text-sm text-muted-foreground md:px-6">
          No status changes recorded since the monitor started.
        </p>
      ) : (
        <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {events.map((event) => (
            <li key={event.id} className="flex gap-4 px-4 py-4 md:px-6">
              <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE_BG[event.to])} aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-pretty">
                  <span className="font-medium">{summarizeNames(event.endpointNames)}</span>{' '}
                  <span className="text-muted-foreground">{VERB[event.to]}</span>
                  <span className="sr-only">{` (${STATUS_LABEL[event.to]})`}</span>
                </p>
                {event.detail && <p className="font-mono text-xs text-muted-foreground">{event.detail}</p>}
                {event.endpointNames.length > 2 && (
                  <p className="text-xs leading-relaxed text-muted-foreground">{event.endpointNames.join(', ')}</p>
                )}
              </div>
              <time
                dateTime={new Date(event.timestamp).toISOString()}
                className="shrink-0 font-mono text-xs text-muted-foreground"
                title={now ? formatTime(event.timestamp) : undefined}
              >
                {now ? formatRelative(event.timestamp, now) : ''}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
