import { NextResponse } from 'next/server';
import { getCraiovaFuelPrices } from '@/src/lib/doljUtilities';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getCraiovaFuelPrices();
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' },
  });
}
