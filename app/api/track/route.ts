import { NextRequest, NextResponse } from 'next/server';
import { getArticleViewCount, trackVisit } from '@/src/lib/analyticsStore';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug') || '';
  const views = slug ? getArticleViewCount(slug) : 0;
  return NextResponse.json({ slug, views }, { status: 200, headers: NOINDEX_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    // Exclude vizitele adminului dacă este activat cookie-ul de excludere
    if (req.cookies.get('dolj24_ignore_admin')?.value === '1') {
      return NextResponse.json(
        { counted: false, reason: 'admin_excluded' },
        { status: 200, headers: NOINDEX_HEADERS }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      path?: unknown;
      articleSlug?: unknown;
      referrer?: unknown;
    };
    const path = typeof body.path === 'string' ? body.path : '/';
    const articleSlug = typeof body.articleSlug === 'string' ? body.articleSlug : undefined;
    const referrer =
      typeof body.referrer === 'string' && body.referrer.trim().length > 0
        ? body.referrer.trim()
        : req.headers.get('referer') || '';

    const forwarded = req.headers.get('x-forwarded-for') || '';
    const clientIp =
      req.headers.get('x-real-ip') || forwarded.split(',')[0]?.trim() || '0.0.0.0';
    const userAgent = req.headers.get('user-agent') || '';

    const result = trackVisit({
      ip: clientIp,
      userAgent,
      path,
      articleSlug,
      referrer,
    });

    return NextResponse.json(result, { status: 200, headers: NOINDEX_HEADERS });
  } catch {
    return NextResponse.json({ counted: false }, { status: 200, headers: NOINDEX_HEADERS });
  }
}
