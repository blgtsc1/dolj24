import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireVerifiedUser, tryGetVerifiedUser } from '@/src/lib/adminAuth';
import {
  createForumTopic,
  listAllForumDetailsForAdmin,
  listForumTopics,
} from '@/src/lib/forumStore';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get('admin') === '1') {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;
    return NextResponse.json({ topics: listAllForumDetailsForAdmin() }, { headers: HEADERS });
  }

  const viewer = await tryGetVerifiedUser(req);
  const topics = listForumTopics({
    category: searchParams.get('category') || undefined,
    q: searchParams.get('q') || undefined,
    viewerUid: viewer?.uid || null,
  });

  return NextResponse.json({ topics }, { headers: HEADERS });
}

export async function POST(req: NextRequest) {
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
    }

    const topic = createForumTopic({
      title: typeof body.title === 'string' ? body.title : '',
      category: typeof body.category === 'string' ? body.category : '',
      content: typeof body.content === 'string' ? body.content : '',
      authorUid: auth.user.uid,
      authorName: auth.user.displayName,
      authorPhoto: auth.user.photoUrl,
      isAdmin: auth.user.isAdmin,
    });

    return NextResponse.json({ ok: true, topic }, { status: 201, headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu am putut crea subiectul.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}
