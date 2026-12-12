import { NextResponse } from 'next/server';
import { ensureMirrorLoaded } from '@/src/lib/firestoreMirror';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mirror = await ensureMirrorLoaded();
  return NextResponse.json(
    { alert: mirror?.latestPush ?? null },
    {
      status: 200,
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
      },
    }
  );
}
