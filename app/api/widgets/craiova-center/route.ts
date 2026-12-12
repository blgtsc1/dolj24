import { NextResponse } from 'next/server';
import { getCraiovaMatchCenter } from '@/src/lib/craiovaMatchCenter';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getCraiovaMatchCenter();
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
  });
}
