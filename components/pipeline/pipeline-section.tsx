'use client'

import { AlertTriangle, GitBranch } from 'lucide-react'
import useSWR from 'swr'
import { formatAge, formatUntil } from '@/lib/pipeline/format'
import type { PipelineSnapshot } from '@/lib/pipeline/types'
import type { OverallStatus } from '@/lib/monitor/types'
import { DeployOverview } from './deploy-overview'
import { WorkflowRow } from './workflow-row'
import { RecentRuns } from './recent-runs'

const CLIENT_REFRESH_MS = 60_000

async function fetchPipeline(url: string): Promise<PipelineSnapshot> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Pipeline endpoint returned ${res.status}`)
  return res.json()
}

interface PipelineSectionProps {
  initialSnapshot: PipelineSnapshot
  apiOverall: OverallStatus
  now: number | null
}

function DeployCallout({ snapshot, apiOverall }: { snapshot: PipelineSnapshot; apiOverall: OverallStatus }) {
  const deploy = snapshot.latestDeploy
  if (!deploy || deploy.outcome !== 'failure') return null
  const apiImpacted = apiOverall === 'major_outage' || apiOverall === 'partial_outage'

  return (
    <div role="status" className="flex gap-3 rounded-xl border bg-card p-4">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-down" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">
          {apiImpacted ? 'API outage may be linked to a failed deploy' : 'Latest deploy failed'}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {`${deploy.workflowName} #${deploy.number} failed on `}
          <span className="font-mono text-foreground">{deploy.branch ?? 'unknown branch'}</span>
          {` (${deploy.sha}). `}
          {apiImpacted
            ? 'The API is currently unreachable, so check whether this run tore down or replaced infrastructure such as the load balancer.'
            : 'Production may still be running the previous release.'}{' '}
          <a href={deploy.url} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-4">
            View run logs
          </a>
        </p>
      </div>
    </div>
  )
}

export function PipelineSection({ initialSnapshot, apiOverall, now }: PipelineSectionProps) {
  const { data } = useSWR('/api/pipeline', fetchPipeline, {
    fallbackData: initialSnapshot,
    revalidateOnMount: true,
    revalidateOnFocus: false,
    refreshInterval: CLIENT_REFRESH_MS,
  })
  const snapshot = data ?? initialSnapshot
  const loading = snapshot.fetchedAt === null && snapshot.error === null

  return (
    <section aria-labelledby="pipeline-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="pipeline-heading" className="text-lg font-semibold">
            CI/CD pipeline
          </h2>
          <a
            href={`${snapshot.repoUrl}/actions`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <GitBranch className="size-3.5" aria-hidden="true" />
            {`GitHub Actions · ${snapshot.repo}`}
          </a>
        </div>
        <p className="text-sm text-muted-foreground">
          {snapshot.fetchedAt && now ? `Synced ${formatAge(snapshot.fetchedAt, now)}` : loading ? 'Syncing…' : ''}
          {snapshot.rateLimitRemaining !== null ? ` · ${snapshot.rateLimitRemaining} API calls left` : ''}
        </p>
      </div>

      {snapshot.error ? (
        <p role="status" className="rounded-xl border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">{snapshot.error}.</span>
          {snapshot.fetchedAt ? ' Showing the last successful sync.' : ''}
          {snapshot.nextRefreshAt && now ? ` Retrying ${formatUntil(snapshot.nextRefreshAt, now)}.` : ''}
        </p>
      ) : null}

      {loading ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Loading workflow runs from GitHub…</p>
      ) : null}

      {snapshot.workflows.length > 0 ? (
        <>
          <DeployCallout snapshot={snapshot} apiOverall={apiOverall} />
          <DeployOverview snapshot={snapshot} now={now} />
          <section aria-labelledby="workflows-heading" className="overflow-hidden rounded-xl border bg-card">
            <h3
              id="workflows-heading"
              className="flex items-center justify-between border-b px-4 py-3 font-mono text-xs font-medium uppercase tracking-widest text-muted-foreground md:px-6"
            >
              <span>Workflows</span>
              <span className="normal-case tracking-normal">{`Last ${snapshot.runsPerWorkflow} runs each`}</span>
            </h3>
            <ul className="flex flex-col divide-y">
              {snapshot.workflows.map((workflow) => (
                <WorkflowRow
                  key={workflow.id}
                  workflow={workflow}
                  runsPerWorkflow={snapshot.runsPerWorkflow}
                  now={now}
                />
              ))}
            </ul>
          </section>
          <RecentRuns runs={snapshot.recentRuns} now={now} />
        </>
      ) : null}
    </section>
  )
}
