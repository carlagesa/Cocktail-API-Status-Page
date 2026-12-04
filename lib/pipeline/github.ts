import type { PipelineRun, PipelineSnapshot, RunOutcome, WorkflowSnapshot } from './types'

const REPO = 'carlagesa/CocktailDB'
const REPO_URL = `https://github.com/${REPO}`
const API_ROOT = `https://api.github.com/repos/${REPO}`

// Unauthenticated GitHub API calls are limited to 60/hour per IP. Two calls every
// five minutes keeps the monitor at ~24/hour, leaving headroom for other traffic.
const CACHE_TTL_MS = 5 * 60_000
const ERROR_RETRY_MS = 60_000
const REQUEST_TIMEOUT_MS = 8_000
const RUNS_PER_WORKFLOW = 20
const RECENT_RUNS = 8

interface GitHubWorkflow {
  id: number
  name: string
  path: string
  state: string
  html_url: string
}

interface GitHubRun {
  id: number
  workflow_id: number
  run_number: number
  display_title: string
  head_branch: string | null
  head_sha: string
  event: string
  status: string | null
  conclusion: string | null
  created_at: string
  updated_at: string
  run_started_at?: string
  html_url: string
  actor?: { login: string } | null
}

interface PipelineStore {
  snapshot: PipelineSnapshot
  nextFetchAt: number
  inflight: Promise<void> | null
}

class GitHubError extends Error {
  constructor(
    message: string,
    readonly retryAt: number | null = null,
  ) {
    super(message)
  }
}

const globalForPipeline = globalThis as typeof globalThis & { __cocktailPipelineStore?: PipelineStore }

function emptySnapshot(): PipelineSnapshot {
  return {
    repo: REPO,
    repoUrl: REPO_URL,
    fetchedAt: null,
    error: null,
    nextRefreshAt: null,
    rateLimitRemaining: null,
    authenticated: Boolean(process.env.GITHUB_TOKEN),
    cacheTtlMs: CACHE_TTL_MS,
    runsPerWorkflow: RUNS_PER_WORKFLOW,
    workflows: [],
    recentRuns: [],
    latestDeploy: null,
    lastSuccessfulDeploy: null,
    successRate: null,
    completedRuns: 0,
  }
}

function getStore(): PipelineStore {
  globalForPipeline.__cocktailPipelineStore ??= { snapshot: emptySnapshot(), nextFetchAt: 0, inflight: null }
  return globalForPipeline.__cocktailPipelineStore
}

async function githubGet<T>(path: string): Promise<{ data: T; remaining: number | null }> {
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'cocktaildb-status-page',
  }
  const token = process.env.GITHUB_TOKEN
  if (token) headers.authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${API_ROOT}${path}`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    throw new GitHubError(
      name === 'TimeoutError' || name === 'AbortError' ? 'GitHub API timed out' : 'Could not reach the GitHub API',
    )
  }

  const remainingHeader = res.headers.get('x-ratelimit-remaining')
  const resetHeader = res.headers.get('x-ratelimit-reset')
  const remaining = remainingHeader === null ? null : Number(remainingHeader)

  if (!res.ok) {
    if ((res.status === 403 || res.status === 429) && remaining === 0) {
      const resetAt = resetHeader ? Number(resetHeader) * 1000 : null
      throw new GitHubError('GitHub API rate limit reached', resetAt)
    }
    if (res.status === 404) throw new GitHubError('Repository or Actions data not found. Is the repo private?')
    throw new GitHubError(`GitHub API returned HTTP ${res.status}`)
  }

  return { data: (await res.json()) as T, remaining }
}

function toOutcome(status: string | null, conclusion: string | null): RunOutcome {
  if (status !== 'completed') return status === 'in_progress' ? 'in_progress' : 'queued'
  switch (conclusion) {
    case 'success':
      return 'success'
    case 'failure':
    case 'timed_out':
    case 'startup_failure':
      return 'failure'
    case 'cancelled':
      return 'cancelled'
    case 'skipped':
      return 'skipped'
    default:
      return 'other'
  }
}

function workflowLabel(workflow: GitHubWorkflow) {
  // GitHub falls back to the file path when a workflow has no `name:` key.
  return workflow.name.startsWith('.github/') ? (workflow.path.split('/').pop() ?? workflow.name) : workflow.name
}

function isDeployWorkflow(workflow: GitHubWorkflow) {
  return /deploy|release|ecs/i.test(`${workflow.name} ${workflow.path}`)
}

function successRate(runs: PipelineRun[]) {
  const decided = runs.filter((r) => r.outcome === 'success' || r.outcome === 'failure')
  if (decided.length === 0) return { rate: null, count: 0 }
  const passed = decided.filter((r) => r.outcome === 'success').length
  return { rate: Math.round((passed / decided.length) * 100), count: decided.length }
}

function toRun(run: GitHubRun, workflow: GitHubWorkflow | undefined): PipelineRun {
  const startedAt = Date.parse(run.run_started_at ?? run.created_at)
  const updatedAt = Date.parse(run.updated_at)
  return {
    id: run.id,
    workflowId: run.workflow_id,
    workflowName: workflow ? workflowLabel(workflow) : 'Unknown workflow',
    isDeploy: workflow ? isDeployWorkflow(workflow) : false,
    number: run.run_number,
    title: run.display_title,
    branch: run.head_branch,
    sha: run.head_sha.slice(0, 7),
    event: run.event,
    outcome: toOutcome(run.status, run.conclusion),
    startedAt,
    updatedAt,
    durationMs: run.status === 'completed' ? Math.max(0, updatedAt - startedAt) : null,
    url: run.html_url,
    actor: run.actor?.login ?? null,
  }
}

async function refresh(store: PipelineStore) {
  try {
    const [workflowsRes, runsRes] = await Promise.all([
      githubGet<{ workflows: GitHubWorkflow[] }>('/actions/workflows?per_page=100'),
      githubGet<{ workflow_runs: GitHubRun[] }>('/actions/runs?per_page=100'),
    ])

    const workflowsById = new Map(workflowsRes.data.workflows.map((w) => [w.id, w]))
    const runs = runsRes.data.workflow_runs
      .map((run) => toRun(run, workflowsById.get(run.workflow_id)))
      .sort((a, b) => b.startedAt - a.startedAt)

    const workflows: WorkflowSnapshot[] = workflowsRes.data.workflows
      .map((workflow) => {
        const workflowRuns = runs.filter((r) => r.workflowId === workflow.id)
        return {
          id: workflow.id,
          name: workflowLabel(workflow),
          path: workflow.path,
          url: workflow.html_url,
          active: workflow.state === 'active',
          isDeploy: isDeployWorkflow(workflow),
          latest: workflowRuns[0] ?? null,
          runs: workflowRuns.slice(0, RUNS_PER_WORKFLOW),
          successRate: successRate(workflowRuns.slice(0, RUNS_PER_WORKFLOW)).rate,
          totalRuns: workflowRuns.length,
        }
      })
      .sort((a, b) => (b.latest?.startedAt ?? 0) - (a.latest?.startedAt ?? 0))

    const deployRuns = runs.filter((r) => r.isDeploy)
    const overall = successRate(runs)
    const remainingValues = [workflowsRes.remaining, runsRes.remaining].filter((v): v is number => v !== null)
    const now = Date.now()

    store.snapshot = {
      ...emptySnapshot(),
      fetchedAt: now,
      nextRefreshAt: now + CACHE_TTL_MS,
      rateLimitRemaining: remainingValues.length ? Math.min(...remainingValues) : null,
      workflows,
      recentRuns: runs.slice(0, RECENT_RUNS),
      latestDeploy: deployRuns[0] ?? null,
      lastSuccessfulDeploy: deployRuns.find((r) => r.outcome === 'success') ?? null,
      successRate: overall.rate,
      completedRuns: overall.count,
    }
    store.nextFetchAt = now + CACHE_TTL_MS
  } catch (error) {
    const now = Date.now()
    const retryAt = error instanceof GitHubError && error.retryAt && error.retryAt > now ? error.retryAt : now + ERROR_RETRY_MS
    store.snapshot = {
      ...store.snapshot,
      error: error instanceof Error ? error.message : 'Unknown GitHub API error',
      nextRefreshAt: retryAt,
    }
    store.nextFetchAt = retryAt
  }
}

export function peekPipelineSnapshot(): PipelineSnapshot {
  return getStore().snapshot
}

export async function getPipelineSnapshot(): Promise<PipelineSnapshot> {
  const store = getStore()
  if (!store.inflight && Date.now() >= store.nextFetchAt) {
    store.inflight = refresh(store).finally(() => {
      store.inflight = null
    })
  }
  if (store.inflight) await store.inflight
  return store.snapshot
}
