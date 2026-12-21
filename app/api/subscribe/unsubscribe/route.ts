import { NextRequest, NextResponse } from 'next/server';
import { getSubscriberTokenStore } from '@/src/lib/subscriberTokens';
import { addContactMessage } from '@/src/lib/contactStore';
import { checkRateLimit } from '@/src/lib/rateLimit';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim() || '';
  if (!token || !/^[a-f0-9]{20,80}$/.test(token)) {
    return NextResponse.json(
      { ok: false, error: 'Link de dezabonare invalid.' },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const store = getSubscriberTokenStore();
  const entry = store.get(token);
  if (entry) {
    entry.status = 'unsubscribed';
    store.set(token, entry);
  }

  return NextResponse.json(
    {
      ok: true,
      status: 'unsubscribed',
      message: 'Dezabonarea a fost înregistrată. Nu vei mai primi notificări pe e-mail.',
    },
    { status: 200, headers: NOINDEX_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, 'gdpr-unsubscribe', 5, 15 * 60_000)) {
    return NextResponse.json(
      { ok: false, error: 'Prea multe cereri într-un interval scurt.' },
      { status: 429, headers: NOINDEX_HEADERS }
    );
  }
  const body = (await req.json().catch(() => ({}))) as { email?: unknown };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'Introdu o adresă de e-mail validă pentru solicitarea GDPR.' },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const store = getSubscriberTokenStore();
  for (const [token, entry] of Array.from(store.entries())) {
    if (entry.email === email) {
      store.delete(token);
    }
  }

  // Forward GDPR deletion request to admin inbox so Firestore subscriber doc can be purged
  try {
    addContactMessage({
      name: 'Solicitare GDPR automată',
      email,
      phone: '',
      subject: '[GDPR] Solicitare dezabonare & ștergere date abonat',
      message: `Utilizatorul cu adresa ${email} a solicitat dezabonarea și ștergerea datelor din Firestore /subscribers.`,
    });
  } catch {}

  return NextResponse.json(
    {
      ok: true,
      message:
        'Solicitarea de dezabonare și ștergere a datelor (GDPR) a fost înregistrată pentru adresa indicată.',
    },
    { status: 200, headers: NOINDEX_HEADERS }
  );
}
