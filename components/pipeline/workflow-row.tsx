'use client'

import { useState } from 'react'
import { OUTCOME_BG, OUTCOME_LABEL, OUTCOME_TEXT, formatAge, formatDuration } from '@/lib/pipeline/format'
import type { PipelineRun, WorkflowSnapshot } from '@/lib/pipeline/types'
import { cn } from '@/lib/utils'

interface WorkflowRowProps {
  workflow: WorkflowSnapshot
  runsPerWorkflow: number
  now: number | null
}

export function WorkflowRow({ workflow, runsPerWorkflow, now }: WorkflowRowProps) {
  const [hovered, setHovered] = useState<PipelineRun | null>(null)
  const latest = workflow.latest
  const oldestFirst = [...workflow.runs].reverse()
  const padding = Math.max(0, runsPerWorkflow - oldestFirst.length)
  const slots: (PipelineRun | null)[] = [...Array<null>(padding).fill(null), ...oldestFirst]
  const shown = hovered ?? latest

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={workflow.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline-offset-4 hover:underline"
            >
              {workflow.name}
            </a>
            {workflow.isDeploy ? (
              <span className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                deploy
              </span>
            ) : null}
            {!workflow.active ? (
              <span className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                disabled
              </span>
            ) : null}
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground">{workflow.path}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn('size-2 rounded-full', latest ? OUTCOME_BG[latest.outcome] : 'bg-secondary')} aria-hidden="true" />
          <span className={cn('text-sm font-medium', latest ? OUTCOME_TEXT[latest.outcome] : 'text-muted-foreground')}>
            {latest ? OUTCOME_LABEL[latest.outcome] : 'No runs'}
          </span>
        </div>
      </div>

      <div
        role="img"
        aria-label={
          workflow.successRate !== null
            ? `${workflow.successRate}% of the last ${workflow.runs.length} runs passed`
            : 'No completed runs yet'
        }
        className="flex h-8 gap-0.5"
        onMouseLeave={() => setHovered(null)}
      >
        {slots.map((run, i) => (
          <span
            key={run ? run.id : `empty-${i}`}
            aria-hidden="true"
            onMouseEnter={() => setHovered(run)}
            className={cn(
              'flex-1 rounded-sm transition-opacity',
              run ? OUTCOME_BG[run.outcome] : 'bg-secondary',
              hovered && hovered !== run && 'opacity-50',
            )}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
        {shown ? (
          <a
            href={shown.url}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 truncate underline-offset-4 hover:text-foreground hover:underline"
          >
            <span className="text-foreground">{`#${shown.number}`}</span>
            {` · ${shown.title}`}
            {shown.branch ? ` · ${shown.branch}` : ''}
            {` · ${shown.sha} · ${formatDuration(shown.durationMs)}`}
            {now ? ` · ${formatAge(shown.startedAt, now)}` : ''}
          </a>
        ) : (
          <span>No runs recorded for this workflow</span>
        )}
        <span className="tabular-nums">
          {workflow.successRate !== null ? `${workflow.successRate}% pass` : 'No data'}
        </span>
      </div>
    </li>
  )
}
