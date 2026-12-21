import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireVerifiedUser, tryGetVerifiedUser } from '@/src/lib/adminAuth';
import {
  addForumReply,
  adminUpdateForumTopic,
  deleteForumTopic,
  getForumTopicById,
} from '@/src/lib/forumStore';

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
  const topic = getForumTopicById(id, { viewerUid: viewer?.uid || null, incrementView: true });
  if (!topic) {
    return NextResponse.json({ error: 'Subiectul nu a fost găsit.' }, { status: 404, headers: HEADERS });
  }
  return NextResponse.json({ topic }, { headers: HEADERS });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json().catch(() => null)) as { content?: unknown } | null;
    const topic = addForumReply({
      topicId: id,
      content: typeof body?.content === 'string' ? body.content : '',
      authorUid: auth.user.uid,
      authorName: auth.user.displayName,
      authorPhoto: auth.user.photoUrl,
      isAdmin: auth.user.isAdmin,
    });
    return NextResponse.json({ ok: true, topic }, { status: 201, headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu am putut adăuga răspunsul.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const adminAuth = await requireAdmin(req);
  if (!adminAuth.ok) return adminAuth.response;

  try {
    const body = (await req.json().catch(() => null)) as {
      pinned?: unknown;
      locked?: unknown;
      deleteReplyId?: unknown;
    } | null;
    const topic = adminUpdateForumTopic(id, {
      pinned: typeof body?.pinned === 'boolean' ? body.pinned : undefined,
      locked: typeof body?.locked === 'boolean' ? body.locked : undefined,
      deleteReplyId: typeof body?.deleteReplyId === 'string' ? body.deleteReplyId : undefined,
    });
    return NextResponse.json({ ok: true, topic }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu am putut actualiza subiectul.';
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
    const deleted = deleteForumTopic(id, { uid: auth.user.uid, isAdmin: auth.user.isAdmin });
    if (!deleted) {
      return NextResponse.json({ error: 'Subiectul nu a fost găsit.' }, { status: 404, headers: HEADERS });
    }
    return NextResponse.json({ ok: true }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu ai permisiunea să ștergi subiectul.';
    return NextResponse.json({ error: message }, { status: 403, headers: HEADERS });
  }
}
