import type { EndpointSnapshot } from '@/lib/monitor/types'
import { EndpointRow } from './endpoint-row'

interface EndpointGroupCardProps {
  title: string
  endpoints: EndpointSnapshot[]
  historyLimit: number
  baseUrl: string
}

export function EndpointGroupCard({ title, endpoints, historyLimit, baseUrl }: EndpointGroupCardProps) {
  if (endpoints.length === 0) return null
  const headingId = `group-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border bg-card">
      <h3
        id={headingId}
        className="border-b px-4 py-3 font-mono text-xs font-medium uppercase tracking-widest text-muted-foreground md:px-6"
      >
        {title}
      </h3>
      <ul className="flex flex-col divide-y">
        {endpoints.map((endpoint) => (
          <EndpointRow key={endpoint.id} endpoint={endpoint} historyLimit={historyLimit} baseUrl={baseUrl} />
        ))}
      </ul>
    </section>
  )
}
