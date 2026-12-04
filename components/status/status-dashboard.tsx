'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { ENDPOINT_GROUPS } from '@/lib/monitor/endpoints'
import type { StatusSnapshot } from '@/lib/monitor/types'
import { SiteHeader } from './site-header'
import { OverallBanner } from './overall-banner'
import { SummaryStats } from './summary-stats'
import { EndpointGroupCard } from './endpoint-group-card'
import { EventsLog } from './events-log'
import { PipelineSection } from '@/components/pipeline/pipeline-section'
import type { PipelineSnapshot } from '@/lib/pipeline/types'

async function fetchSnapshot(url: string): Promise<StatusSnapshot> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Status endpoint returned ${res.status}`)
  return res.json()
}

function useNow() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

interface StatusDashboardProps {
  initialSnapshot: StatusSnapshot
  initialPipeline: PipelineSnapshot
}

export function StatusDashboard({ initialSnapshot, initialPipeline }: StatusDashboardProps) {
  const { data, error, isValidating, mutate } = useSWR('/api/status', fetchSnapshot, {
    fallbackData: initialSnapshot,
    revalidateOnMount: true,
    revalidateOnFocus: false,
    refreshInterval: initialSnapshot.intervalMs,
  })
  const [isForcing, setIsForcing] = useState(false)
  const now = useNow()
  const snapshot = data ?? initialSnapshot

  async function checkNow() {
    setIsForcing(true)
    try {
      const fresh = await fetchSnapshot('/api/status?force=1')
      await mutate(fresh, { revalidate: false })
    } finally {
      setIsForcing(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader baseUrl={snapshot.baseUrl} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 md:py-12">
        <OverallBanner
          snapshot={snapshot}
          now={now}
          isChecking={isValidating || isForcing}
          onCheckNow={checkNow}
          fetchError={error instanceof Error ? error.message : null}
        />
        <SummaryStats snapshot={snapshot} now={now} />
        <section aria-labelledby="endpoints-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="endpoints-heading" className="text-lg font-semibold">
              Endpoints
            </h2>
            <p className="text-sm text-muted-foreground">
              {'Last '}
              {snapshot.historyLimit}
              {' checks, every '}
              {snapshot.intervalMs / 1000}
              {'s'}
            </p>
          </div>
          {ENDPOINT_GROUPS.map((group) => (
            <EndpointGroupCard
              key={group}
              title={group}
              endpoints={snapshot.endpoints.filter((e) => e.group === group)}
              historyLimit={snapshot.historyLimit}
              baseUrl={snapshot.baseUrl}
            />
          ))}
        </section>
        <PipelineSection initialSnapshot={initialPipeline} apiOverall={snapshot.overall} now={now} />
        <EventsLog events={snapshot.events} now={now} />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-1 px-4 py-6 text-sm leading-relaxed text-muted-foreground">
          <p>
            Checks run server-side from this app against the production load balancer. History is held in memory
            and resets when the monitor restarts.
          </p>
          <p>
            Pipeline data comes from the public GitHub Actions API and is cached for 5 minutes to stay within
            GitHub&apos;s unauthenticated rate limit.
          </p>
        </div>
      </footer>
    </div>
  )
}
