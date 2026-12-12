import { NextResponse } from 'next/server';
import { getSportData } from '@/src/lib/externalData';

export async function GET() {
  const data = await getSportData();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
