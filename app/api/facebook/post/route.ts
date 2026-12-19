import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { postArticleToFacebook } from '@/src/lib/facebookService';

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
      slug?: unknown;
      title?: unknown;
      excerpt?: unknown;
      category?: unknown;
      coverImageUrl?: unknown;
      force?: unknown;
      trigger?: unknown;
    };

    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const coverImageUrl = typeof body.coverImageUrl === 'string' ? body.coverImageUrl.trim() : '';
    const force = body.force === true;
    const trigger: 'auto' | 'manual' = body.trigger === 'manual' ? 'manual' : 'auto';

    const result = await postArticleToFacebook(
      { slug, title, excerpt, category, coverImageUrl },
      { force, trigger }
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'Eroare la trimiterea pe Facebook.', url: result.url },
        { status: result.status || 502, headers: HEADERS }
      );
    }

    return NextResponse.json(result, { headers: HEADERS });
  } catch (err) {
    console.error('POST /api/facebook/post error:', err);
    return NextResponse.json(
      { error: 'Eroare la trimiterea pe Facebook.' },
      { status: 500, headers: HEADERS }
    );
  }
}
