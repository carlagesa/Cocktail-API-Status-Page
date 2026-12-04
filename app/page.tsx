import { StatusDashboard } from '@/components/status/status-dashboard'
import { buildSnapshot } from '@/lib/monitor/check'
import { peekPipelineSnapshot } from '@/lib/pipeline/github'

export const dynamic = 'force-dynamic'

export default function Page() {
  return <StatusDashboard initialSnapshot={buildSnapshot()} initialPipeline={peekPipelineSnapshot()} />
}
