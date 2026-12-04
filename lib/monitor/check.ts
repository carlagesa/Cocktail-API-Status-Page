import {
  API_BASE_URL,
  API_REGION,
  CHECK_INTERVAL_MS,
  ENDPOINTS,
  HISTORY_LIMIT,
  REQUEST_TIMEOUT_MS,
  SLOW_THRESHOLD_MS,
  type EndpointConfig,
} from './endpoints'
import type {
  CheckResult,
  ErrorKind,
  EndpointSnapshot,
  OverallStatus,
  StatusEvent,
  StatusSnapshot,
} from './types'

const MIN_RUN_GAP_MS = CHECK_INTERVAL_MS - 5_000
const MIN_FORCED_GAP_MS = 5_000

interface MonitorStore {
  startedAt: number
  lastRunAt: number
  history: Record<string, CheckResult[]>
  inflight: Promise<void> | null
}

// Kept on globalThis so history survives dev-server hot reloads.
const globalForMonitor = globalThis as typeof globalThis & { __cocktailMonitor?: MonitorStore }

function getStore(): MonitorStore {
  if (!globalForMonitor.__cocktailMonitor) {
    globalForMonitor.__cocktailMonitor = {
      startedAt: Date.now(),
      lastRunAt: 0,
      history: Object.fromEntries(ENDPOINTS.map((e) => [e.id, []])),
      inflight: null,
    }
  }
  return globalForMonitor.__cocktailMonitor
}

function describeNetworkError(err: unknown): { message: string; kind: ErrorKind } {
  if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
    return { message: `Timed out after ${REQUEST_TIMEOUT_MS / 1000}s`, kind: 'timeout' }
  }
  const cause = err instanceof Error ? (err.cause as { code?: string } | undefined) : undefined
  switch (cause?.code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { message: 'DNS lookup failed: host not found', kind: 'dns' }
    case 'ECONNREFUSED':
      return { message: 'Connection refused', kind: 'refused' }
    case 'ECONNRESET':
    case 'UND_ERR_SOCKET':
      return { message: 'Connection reset by peer', kind: 'reset' }
    case 'ETIMEDOUT':
    case 'UND_ERR_CONNECT_TIMEOUT':
      return { message: 'TCP connection timed out', kind: 'timeout' }
  }
  return { message: err instanceof Error ? err.message : 'Unknown error', kind: 'other' }
}

async function checkEndpoint(endpoint: EndpointConfig, timestamp: number): Promise<CheckResult> {
  const started = performance.now()
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint.path}`, {
      method: endpoint.method,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { accept: 'application/json', 'user-agent': 'CocktailDB-Status-Monitor/1.0' },
    })
    const latencyMs = Math.round(performance.now() - started)

    if (endpoint.validateHealthPayload && res.ok) {
      const body = (await res.json().catch(() => null)) as { status?: string } | null
      if (body?.status !== 'ok') {
        return { timestamp, status: 'down', httpStatus: res.status, latencyMs, error: 'Health payload did not report "ok"', errorKind: 'payload' }
      }
    } else {
      await res.body?.cancel().catch(() => undefined)
    }

    if (res.status === 429) {
      return { timestamp, status: 'degraded', httpStatus: 429, latencyMs, error: 'Rate limited by API throttle', errorKind: 'throttled' }
    }
    if (endpoint.expectedStatus.includes(res.status)) {
      const slow = latencyMs > SLOW_THRESHOLD_MS
      return {
        timestamp,
        status: slow ? 'degraded' : 'operational',
        httpStatus: res.status,
        latencyMs,
        error: slow ? `Slow response (over ${SLOW_THRESHOLD_MS} ms)` : null,
        errorKind: null,
      }
    }
    return { timestamp, status: 'down', httpStatus: res.status, latencyMs, error: `Unexpected HTTP ${res.status}`, errorKind: 'http' }
  } catch (err) {
    const { message, kind } = describeNetworkError(err)
    return { timestamp, status: 'down', httpStatus: null, latencyMs: null, error: message, errorKind: kind }
  }
}

async function runAllChecks(store: MonitorStore) {
  const timestamp = Date.now()
  const results = await Promise.all(ENDPOINTS.map((e) => checkEndpoint(e, timestamp)))
  ENDPOINTS.forEach((endpoint, i) => {
    const list = store.history[endpoint.id] ?? []
    list.push(results[i])
    store.history[endpoint.id] = list.slice(-HISTORY_LIMIT)
  })
  store.lastRunAt = timestamp
}

function computeOverall(endpoints: EndpointSnapshot[]): OverallStatus {
  const current = endpoints.map((e) => e.current).filter((c): c is CheckResult => c !== null)
  if (current.length === 0) return 'unknown'
  const down = current.filter((c) => c.status === 'down').length
  if (down === current.length) return 'major_outage'
  if (down > 0) return 'partial_outage'
  if (current.some((c) => c.status === 'degraded')) return 'degraded'
  return 'operational'
}

function computeEvents(endpoints: EndpointSnapshot[]): StatusEvent[] {
  const grouped = new Map<string, StatusEvent>()
  for (const endpoint of endpoints) {
    endpoint.history.forEach((result, i) => {
      const previous = endpoint.history[i - 1]
      const isFirstProblem = !previous && result.status !== 'operational'
      if (!isFirstProblem && (!previous || previous.status === result.status)) return
      const key = `${result.timestamp}-${result.status}`
      const event = grouped.get(key) ?? {
        id: key,
        timestamp: result.timestamp,
        to: result.status,
        endpointNames: [],
        detail: result.error,
      }
      event.endpointNames.push(endpoint.name)
      grouped.set(key, event)
    })
  }
  return [...grouped.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, 12)
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

function uptime(results: CheckResult[]): number | null {
  if (results.length === 0) return null
  const up = results.filter((r) => r.status !== 'down').length
  return Math.round((up / results.length) * 1000) / 10
}

export function buildSnapshot(): StatusSnapshot {
  const store = getStore()
  const endpoints: EndpointSnapshot[] = ENDPOINTS.map((e) => {
    const history = store.history[e.id] ?? []
    return {
      id: e.id,
      name: e.name,
      group: e.group,
      method: e.method,
      path: e.path,
      description: e.description,
      current: history.at(-1) ?? null,
      history,
      uptimePercent: uptime(history),
    }
  })
  const allResults = endpoints.flatMap((e) => e.history)
  const latestLatencies = endpoints
    .map((e) => e.current?.latencyMs)
    .filter((v): v is number => typeof v === 'number')

  return {
    baseUrl: API_BASE_URL,
    region: API_REGION,
    overall: computeOverall(endpoints),
    checkedAt: store.lastRunAt || null,
    monitorStartedAt: store.startedAt,
    intervalMs: CHECK_INTERVAL_MS,
    historyLimit: HISTORY_LIMIT,
    totalChecks: allResults.length,
    medianLatencyMs: median(latestLatencies),
    uptimePercent: uptime(allResults),
    endpoints,
    events: computeEvents(endpoints),
  }
}

export async function getStatusSnapshot({ force = false } = {}): Promise<StatusSnapshot> {
  const store = getStore()
  const gap = force ? MIN_FORCED_GAP_MS : MIN_RUN_GAP_MS
  if (!store.inflight && Date.now() - store.lastRunAt >= gap) {
    store.inflight = runAllChecks(store).finally(() => {
      store.inflight = null
    })
  }
  if (store.inflight) await store.inflight
  return buildSnapshot()
}
