import { NextResponse } from 'next/server';
import { getGoldPrice } from '@/src/lib/externalData';

export async function GET() {
  const data = await getGoldPrice();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
