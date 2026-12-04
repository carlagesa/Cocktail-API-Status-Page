import { NextResponse, type NextRequest } from 'next/server'
import { getStatusSnapshot } from '@/lib/monitor/check'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const force = request.nextUrl.searchParams.get('force') === '1'
  const snapshot = await getStatusSnapshot({ force })
  return NextResponse.json(snapshot, { headers: { 'cache-control': 'no-store' } })
}
