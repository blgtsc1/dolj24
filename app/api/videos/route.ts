import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { getAllArticleVideos, setArticleVideo } from '@/src/lib/videoStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getAllArticleVideos(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  try {
    const body = (await req.json()) as {
      slug?: unknown;
      videoUrl?: unknown;
      videoType?: unknown;
      sourceUrl?: unknown;
    };

    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) {
      return NextResponse.json({ error: 'Slug invalid.' }, { status: 400 });
    }

    const rawUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '';
    if (rawUrl) {
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return NextResponse.json({ error: 'URL video invalid.' }, { status: 400 });
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return NextResponse.json({ error: 'URL video trebuie să fie http/https.' }, { status: 400 });
      }
    }

    const videoType = typeof body.videoType === 'string' ? body.videoType.trim() : undefined;
    const sourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : undefined;

    const videos = setArticleVideo(slug, rawUrl, videoType, sourceUrl);
    return NextResponse.json({ ok: true, videos }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('POST /api/videos error:', err);
    return NextResponse.json({ error: 'Eroare la salvarea linkului video.' }, { status: 500 });
  }
}
