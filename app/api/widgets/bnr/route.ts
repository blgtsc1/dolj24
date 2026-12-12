import { NextResponse } from 'next/server';
import { getBnrRates } from '@/src/lib/externalData';

export async function GET() {
  const data = await getBnrRates();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
