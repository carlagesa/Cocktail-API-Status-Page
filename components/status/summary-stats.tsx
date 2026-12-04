import { formatRelative } from '@/lib/monitor/diagnose'
import type { StatusSnapshot } from '@/lib/monitor/types'

export function SummaryStats({ snapshot, now }: { snapshot: StatusSnapshot; now: number | null }) {
  const checked = snapshot.endpoints.filter((e) => e.current)
  const up = checked.filter((e) => e.current?.status !== 'down').length

  const stats = [
    {
      label: 'Endpoints responding',
      value: checked.length ? `${up}/${snapshot.endpoints.length}` : '—',
    },
    {
      label: 'Uptime',
      value: snapshot.uptimePercent !== null ? `${snapshot.uptimePercent}%` : '—',
      hint: now ? `since ${formatRelative(snapshot.monitorStartedAt, now).replace(' ago', '')} ago` : null,
    },
    {
      label: 'Median response',
      value: snapshot.medianLatencyMs !== null ? `${snapshot.medianLatencyMs} ms` : '—',
    },
    {
      label: 'Checks recorded',
      value: snapshot.totalChecks.toLocaleString('en-US'),
    },
  ]

  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border md:grid-cols-4">
      {stats.map((stat, i) => (
        <div
          key={stat.label}
          className={[
            'flex flex-col gap-1 bg-card p-4',
            i % 2 === 1 ? 'border-l' : '',
            i >= 2 ? 'border-t md:border-t-0' : '',
            i === 2 ? 'md:border-l' : '',
          ].join(' ')}
        >
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="font-mono text-xl font-medium tabular-nums">{stat.value}</dd>
          {stat.hint && <dd className="text-xs text-muted-foreground">{stat.hint}</dd>}
        </div>
      ))}
    </dl>
  )
}
