import { NextResponse } from 'next/server'
import { getPipelineSnapshot } from '@/lib/pipeline/github'

export const dynamic = 'force-dynamic'

export async function GET() {
  const snapshot = await getPipelineSnapshot()
  return NextResponse.json(snapshot, { headers: { 'cache-control': 'no-store' } })
}
