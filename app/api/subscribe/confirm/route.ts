import { NextRequest, NextResponse } from 'next/server';
import { getSubscriberTokenStore } from '@/src/lib/subscriberTokens';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim() || '';
  if (!token || !/^[a-f0-9]{20,80}$/.test(token)) {
    return NextResponse.json(
      { ok: false, error: 'Link de confirmare invalid sau expirat.' },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const store = getSubscriberTokenStore();
  const entry = store.get(token);
  if (!entry) {
    return NextResponse.json(
      { ok: false, error: 'Token de confirmare negăsit sau deja folosit.' },
      { status: 404, headers: NOINDEX_HEADERS }
    );
  }

  entry.status = 'confirmed';
  store.set(token, entry);

  return NextResponse.json(
    {
      ok: true,
      status: 'confirmed',
      message: 'Abonarea la Dolj24 a fost confirmată cu succes.',
    },
    { status: 200, headers: NOINDEX_HEADERS }
  );
}
