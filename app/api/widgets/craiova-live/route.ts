import { NextResponse } from 'next/server';
import { getUniversitateaCraiovaLive } from '@/src/lib/externalData';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getUniversitateaCraiovaLive();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
