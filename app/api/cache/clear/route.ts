import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { syncFirestoreMirror } from '@/src/lib/firestoreMirror';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  const result = await syncFirestoreMirror({ force: true });
  return NextResponse.json(
    { ok: true, synced: result.ok, syncedAt: result.syncedAt, articles: result.counts.articles },
    {
      status: 200,
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
      },
    }
  );
}
