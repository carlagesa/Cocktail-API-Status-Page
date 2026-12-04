import { OUTCOME_BG, OUTCOME_LABEL, OUTCOME_TEXT, formatAge, formatDuration } from '@/lib/pipeline/format'
import type { PipelineRun } from '@/lib/pipeline/types'
import { cn } from '@/lib/utils'

export function RecentRuns({ runs, now }: { runs: PipelineRun[]; now: number | null }) {
  if (runs.length === 0) return null

  return (
    <section aria-labelledby="recent-runs-heading" className="overflow-hidden rounded-xl border bg-card">
      <h3
        id="recent-runs-heading"
        className="border-b px-4 py-3 font-mono text-xs font-medium uppercase tracking-widest text-muted-foreground md:px-6"
      >
        Recent runs
      </h3>
      <ul className="flex flex-col divide-y">
        {runs.map((run) => (
          <li key={run.id} className="flex items-start gap-3 px-4 py-3 md:px-6">
            <span className={cn('mt-2 size-2 shrink-0 rounded-full', OUTCOME_BG[run.outcome])} aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <a
                href={run.url}
                target="_blank"
                rel="noreferrer"
                className="truncate font-medium underline-offset-4 hover:underline"
              >
                {run.title}
              </a>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {`${run.workflowName} #${run.number}`}
                {run.branch ? ` · ${run.branch}` : ''}
                {` · ${run.sha} · ${run.event}`}
                {run.actor ? ` · ${run.actor}` : ''}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className={cn('text-sm font-medium', OUTCOME_TEXT[run.outcome])}>{OUTCOME_LABEL[run.outcome]}</span>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {formatDuration(run.durationMs)}
                {now ? ` · ${formatAge(run.startedAt, now)}` : ''}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
