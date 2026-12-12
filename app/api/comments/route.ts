import { NextRequest, NextResponse } from 'next/server';
import { ensureMirrorLoaded } from '@/src/lib/firestoreMirror';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const articleId = req.nextUrl.searchParams.get('articleId')?.trim() || '';
  if (!articleId || articleId.length > 120) {
    return NextResponse.json(
      { comments: [] },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const mirror = await ensureMirrorLoaded();
  const comments = mirror?.commentsByArticle?.[articleId] ?? [];
  return NextResponse.json(
    { comments },
    {
      status: 200,
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
      },
    }
  );
}
