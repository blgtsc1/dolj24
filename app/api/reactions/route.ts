import { NextRequest, NextResponse } from 'next/server';
import { isBotUserAgent } from '@/src/lib/analyticsStore';
import { getArticleReactions, makeVoterHash, voteArticle, type VoteType } from '@/src/lib/reactionsStore';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

function getClientIdentity(req: NextRequest): { ip: string; ua: string; hash: string } {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0]?.trim() || req.headers.get('x-real-ip') || '0.0.0.0';
  const ua = req.headers.get('user-agent') || '';
  return { ip, ua, hash: makeVoterHash(ip, ua) };
}

export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get('slug') || '').trim().toLowerCase();
  const { hash } = getClientIdentity(req);
  const data = getArticleReactions(slug, hash);
  return NextResponse.json({ slug, ...data }, { status: 200, headers: NOINDEX_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const { ua, hash } = getClientIdentity(req);
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ error: 'blocked' }, { status: 403, headers: NOINDEX_HEADERS });
    }

    const body = (await req.json().catch(() => ({}))) as { slug?: unknown; vote?: unknown };
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const vote = body.vote === 'like' || body.vote === 'dislike' ? (body.vote as VoteType) : null;

    if (!slug || !vote || !/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json({ error: 'invalid_payload' }, { status: 400, headers: NOINDEX_HEADERS });
    }

    const updated = voteArticle(slug, hash, vote);
    return NextResponse.json({ slug, ...updated }, { status: 200, headers: NOINDEX_HEADERS });
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: NOINDEX_HEADERS });
  }
}
