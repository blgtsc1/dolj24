import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { verifyGraphConnection } from '@/src/lib/facebookService';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  try {
    const body = (await req.json().catch(() => ({}))) as {
      pageId?: unknown;
      pageAccessToken?: unknown;
      graphVersion?: unknown;
    };

    const result = await verifyGraphConnection({
      pageId: typeof body.pageId === 'string' ? body.pageId : undefined,
      pageAccessToken:
        typeof body.pageAccessToken === 'string' ? body.pageAccessToken : undefined,
      graphVersion: typeof body.graphVersion === 'string' ? body.graphVersion : undefined,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 400, headers: HEADERS });
    }

    return NextResponse.json(result, { headers: HEADERS });
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Eroare la testarea conexiunii Meta Graph API.';
    return NextResponse.json({ ok: false, error }, { status: 502, headers: HEADERS });
  }
}
