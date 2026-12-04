export type RunOutcome = 'success' | 'failure' | 'cancelled' | 'skipped' | 'in_progress' | 'queued' | 'other'

export interface PipelineRun {
  id: number
  workflowId: number
  workflowName: string
  isDeploy: boolean
  number: number
  title: string
  branch: string | null
  sha: string
  event: string
  outcome: RunOutcome
  startedAt: number
  updatedAt: number
  durationMs: number | null
  url: string
  actor: string | null
}

export interface WorkflowSnapshot {
  id: number
  name: string
  path: string
  url: string
  active: boolean
  isDeploy: boolean
  latest: PipelineRun | null
  runs: PipelineRun[]
  successRate: number | null
  totalRuns: number
}

export interface PipelineSnapshot {
  repo: string
  repoUrl: string
  fetchedAt: number | null
  error: string | null
  nextRefreshAt: number | null
  rateLimitRemaining: number | null
  authenticated: boolean
  cacheTtlMs: number
  runsPerWorkflow: number
  workflows: WorkflowSnapshot[]
  recentRuns: PipelineRun[]
  latestDeploy: PipelineRun | null
  lastSuccessfulDeploy: PipelineRun | null
  successRate: number | null
  completedRuns: number
}
