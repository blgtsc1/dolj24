import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireVerifiedUser, tryGetVerifiedUser } from '@/src/lib/adminAuth';
import { checkRateLimit } from '@/src/lib/rateLimit';
import {
  adminUpdateListing,
  deleteListing,
  getListingDetail,
  renewListing,
  reportListing,
} from '@/src/lib/listingsStore';
import type { ListingCurrency, ListingStatus } from '@/src/lib/listingsShared';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const viewer = await tryGetVerifiedUser(req);
  const result = getListingDetail(id, {
    viewerUid: viewer?.uid || null,
    isAdmin: Boolean(viewer?.isAdmin),
    incrementView: true,
  });

  if (!result) {
    return NextResponse.json({ error: 'Anunțul nu a fost găsit.' }, { status: 404, headers: HEADERS });
  }
  return NextResponse.json(result, { headers: HEADERS });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
  }

  const action = typeof body.action === 'string' ? body.action : '';

  try {
    if (action === 'report') {
      if (!checkRateLimit(req, 'listing-report', 5, 15 * 60_000)) {
        return NextResponse.json(
          { error: 'Prea multe raportări într-un interval scurt.' },
          { status: 429, headers: HEADERS }
        );
      }
      const viewer = await tryGetVerifiedUser(req);
      reportListing(id, typeof body.reason === 'string' ? body.reason : '', viewer?.uid);
      return NextResponse.json(
        { ok: true, message: 'Raportarea a fost trimisă moderatorilor Dolj24.' },
        { headers: HEADERS }
      );
    }

    if (action === 'renew') {
      const auth = await requireVerifiedUser(req);
      if (!auth.ok) return auth.response;
      const listing = renewListing(id, { uid: auth.user.uid, isAdmin: auth.user.isAdmin });
      return NextResponse.json({ ok: true, listing }, { headers: HEADERS });
    }

    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    const status =
      body.status === 'pending' || body.status === 'approved' || body.status === 'rejected'
        ? (body.status as ListingStatus)
        : undefined;
    const currency =
      body.currency === 'RON' || body.currency === 'EUR'
        ? (body.currency as ListingCurrency)
        : undefined;

    const listing = adminUpdateListing(id, {
      status,
      promoted: typeof body.promoted === 'boolean' ? body.promoted : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      price: typeof body.price === 'number' ? body.price : undefined,
      currency,
      category: typeof body.category === 'string' ? body.category : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      clearReports: body.clearReports === true,
    });

    return NextResponse.json({ ok: true, listing }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Eroare la actualizarea anunțului.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const deleted = deleteListing(id, { uid: auth.user.uid, isAdmin: auth.user.isAdmin });
    if (!deleted) {
      return NextResponse.json({ error: 'Anunțul nu a fost găsit.' }, { status: 404, headers: HEADERS });
    }
    return NextResponse.json({ ok: true }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu ai permisiunea să ștergi anunțul.';
    return NextResponse.json({ error: message }, { status: 403, headers: HEADERS });
  }
}
