import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireVerifiedUser, tryGetVerifiedUser } from '@/src/lib/adminAuth';
import {
  createListing,
  listAllListingsForAdmin,
  queryPublicListings,
} from '@/src/lib/listingsStore';
import type { ListingCurrency } from '@/src/lib/listingsShared';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const adminMode = searchParams.get('admin') === '1';

  if (adminMode) {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;
    return NextResponse.json({ items: listAllListingsForAdmin() }, { headers: HEADERS });
  }

  const viewer = await tryGetVerifiedUser(req);
  const mineOnly = searchParams.get('mine') === '1';
  if (mineOnly && !viewer) {
    return NextResponse.json(
      { error: 'Autentifică-te pentru a vedea anunțurile tale.' },
      { status: 401, headers: HEADERS }
    );
  }

  const minRaw = searchParams.get('minPrice');
  const maxRaw = searchParams.get('maxPrice');
  const sortRaw = searchParams.get('sort');
  const sort =
    sortRaw === 'price_asc' || sortRaw === 'price_desc' ? sortRaw : 'newest';

  const result = queryPublicListings({
    q: searchParams.get('q') || undefined,
    category: searchParams.get('category') || undefined,
    city: searchParams.get('city') || undefined,
    minPrice: minRaw !== null && minRaw !== '' ? Number(minRaw) : null,
    maxPrice: maxRaw !== null && maxRaw !== '' ? Number(maxRaw) : null,
    sort,
    page: Number(searchParams.get('page') || 1),
    limit: Number(searchParams.get('limit') || 12),
    mineOnly,
    viewerUid: viewer?.uid || null,
  });

  return NextResponse.json(result, { headers: HEADERS });
}

export async function POST(req: NextRequest) {
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
    }

    const currency: ListingCurrency = body.currency === 'EUR' ? 'EUR' : 'RON';
    const images = Array.isArray(body.images)
      ? body.images.filter((u): u is string => typeof u === 'string')
      : [];

    const listing = createListing({
      title: typeof body.title === 'string' ? body.title : '',
      description: typeof body.description === 'string' ? body.description : '',
      price: Number(body.price ?? 0),
      currency,
      category: typeof body.category === 'string' ? body.category : '',
      city: typeof body.city === 'string' ? body.city : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      images,
      authorUid: auth.user.uid,
      authorName: auth.user.displayName,
      autoApprove: auth.user.isAdmin,
    });

    return NextResponse.json({ ok: true, listing }, { status: 201, headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Eroare la adăugarea anunțului.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}
