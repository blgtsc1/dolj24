import { NextResponse } from 'next/server';
import { getDoljAlerts } from '@/src/lib/doljUtilities';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getDoljAlerts();
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
  });
}
