import { NextResponse } from 'next/server';
import { getPublicVisitsSummary } from '@/src/lib/analyticsStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = getPublicVisitsSummary();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
