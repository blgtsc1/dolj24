import { NextResponse } from 'next/server';
import { getCraiovaWeather } from '@/src/lib/externalData';

export async function GET() {
  const data = await getCraiovaWeather();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
