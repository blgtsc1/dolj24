import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';

import { getSubscriberTokenStore } from '@/src/lib/subscriberTokens';
import { checkRateLimit } from '@/src/lib/rateLimit';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, 'subscribe', 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: 'Prea multe cereri de abonare. Încearcă din nou peste câteva minute.' },
      { status: 429, headers: NOINDEX_HEADERS }
    );
  }
  try {
    const body = (await req.json()) as {
      email?: unknown;
      consent?: unknown;
      source?: unknown;
    };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const consent = body.consent === true;
    const source =
      typeof body.source === 'string' && body.source.trim().length > 0
        ? body.source.trim().slice(0, 50)
        : 'popup';

    if (!EMAIL_REGEX.test(email) || email.length > 180) {
      return NextResponse.json(
        { error: 'Te rugăm să introduci o adresă de e-mail validă.' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    if (!consent) {
      return NextResponse.json(
        { error: 'Este necesar acordul GDPR pentru a te putea abona.' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    const subscriberId = `sub_${crypto
      .createHash('sha256')
      .update(email)
      .digest('hex')
      .slice(0, 24)}`;
    const confirmToken = crypto.randomBytes(20).toString('hex');

    // Save pending subscriber directly to Firestore (matches strict firestore.rules: status == 'pending', createdAt == request.time)
    try {
      await setDoc(doc(db, 'subscribers', subscriberId), {
        email,
        status: 'pending',
        source,
        confirmToken,
        createdAt: serverTimestamp(),
      });
    } catch {
      // If document already exists, firestore.rules denies unauthenticated overwrite — gracefully preserve privacy without leaking existence
    }

    getSubscriberTokenStore().set(confirmToken, {
      subscriberId,
      email,
      status: 'pending',
      createdAt: Date.now(),
    });

    return NextResponse.json(
      {
        ok: true,
        status: 'pending',
        message:
          'Cererea de abonare a fost înregistrată. Adresa ta va fi activată după confirmarea în redacție (conform politicii GDPR).',
      },
      { status: 200, headers: NOINDEX_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Nu am putut procesa abonarea. Încearcă din nou.' },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
