import { OUTCOME_LABEL, OUTCOME_TEXT, formatAge } from '@/lib/pipeline/format'
import type { PipelineSnapshot } from '@/lib/pipeline/types'
import { cn } from '@/lib/utils'

export function DeployOverview({ snapshot, now }: { snapshot: PipelineSnapshot; now: number | null }) {
  const { latestDeploy, lastSuccessfulDeploy } = snapshot

  const stats = [
    {
      label: 'Latest deploy',
      value: latestDeploy ? OUTCOME_LABEL[latestDeploy.outcome] : '—',
      valueClass: latestDeploy ? OUTCOME_TEXT[latestDeploy.outcome] : undefined,
      hint: latestDeploy
        ? `${latestDeploy.workflowName} #${latestDeploy.number}${now ? ` · ${formatAge(latestDeploy.startedAt, now)}` : ''}`
        : 'No deploy runs found',
    },
    {
      label: 'Last successful deploy',
      value: lastSuccessfulDeploy && now ? formatAge(lastSuccessfulDeploy.startedAt, now) : '—',
      hint: lastSuccessfulDeploy
        ? `${lastSuccessfulDeploy.sha}${lastSuccessfulDeploy.branch ? ` on ${lastSuccessfulDeploy.branch}` : ''}`
        : 'None in recent history',
    },
    {
      label: 'Pipeline pass rate',
      value: snapshot.successRate !== null ? `${snapshot.successRate}%` : '—',
      hint: snapshot.completedRuns ? `across ${snapshot.completedRuns} completed runs` : null,
    },
  ]

  return (
    <dl className="grid grid-cols-1 overflow-hidden rounded-xl border sm:grid-cols-3">
      {stats.map((stat, i) => (
        <div
          key={stat.label}
          className={cn('flex min-w-0 flex-col gap-1 bg-card p-4', i > 0 && 'border-t sm:border-t-0 sm:border-l')}
        >
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className={cn('font-mono text-xl font-medium tabular-nums', stat.valueClass)}>{stat.value}</dd>
          {stat.hint ? <dd className="truncate font-mono text-xs text-muted-foreground">{stat.hint}</dd> : null}
        </div>
      ))}
    </dl>
  )
}
