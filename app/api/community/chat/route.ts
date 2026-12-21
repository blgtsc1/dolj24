import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireVerifiedUser } from '@/src/lib/adminAuth';
import {
  deleteChatMessage,
  dismissChatReport,
  getAdminChatOverview,
  getHomeChatPreview,
  getRoomSnapshot,
  isValidChatRoom,
  moderateChatUser,
  postChatMessage,
  reportChatMessage,
  setPinnedRoomMessage,
  toggleMessageReaction,
} from '@/src/lib/chatStore';
import type { ChatReactionEmoji, ChatRoomId } from '@/src/lib/communityShared';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  if (searchParams.get('admin') === '1') {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;
    return NextResponse.json(getAdminChatOverview(), { headers: HEADERS });
  }

  if (searchParams.get('preview') === '1') {
    return NextResponse.json(getHomeChatPreview(4), { headers: HEADERS });
  }

  const roomParam = searchParams.get('room') || 'general';
  const room: ChatRoomId = isValidChatRoom(roomParam) ? roomParam : 'general';
  return NextResponse.json(getRoomSnapshot(room, 80), { headers: HEADERS });
}

export async function POST(req: NextRequest) {
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
    }

    const roomRaw = typeof body.room === 'string' ? body.room : 'general';
    if (!isValidChatRoom(roomRaw)) {
      return NextResponse.json({ error: 'Cameră invalidă.' }, { status: 400, headers: HEADERS });
    }

    const message = postChatMessage({
      room: roomRaw,
      authorUid: auth.user.uid,
      authorName: auth.user.displayName,
      authorPhoto: auth.user.photoUrl,
      isAdmin: auth.user.isAdmin,
      text: typeof body.text === 'string' ? body.text : '',
      replyToId: typeof body.replyToId === 'string' ? body.replyToId : undefined,
    });

    return NextResponse.json({ ok: true, message }, { status: 201, headers: HEADERS });
  } catch (err) {
    const status = (err as Error & { status?: number })?.status || 400;
    const message = err instanceof Error ? err.message : 'Nu am putut trimite mesajul.';
    return NextResponse.json({ error: message }, { status, headers: HEADERS });
  }
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
  }

  const action = typeof body.action === 'string' ? body.action : '';

  try {
    if (action === 'react') {
      const auth = await requireVerifiedUser(req);
      if (!auth.ok) return auth.response;
      const updated = toggleMessageReaction({
        messageId: typeof body.messageId === 'string' ? body.messageId : '',
        emoji: body.emoji as ChatReactionEmoji,
        userUid: auth.user.uid,
      });
      return NextResponse.json({ ok: true, message: updated }, { headers: HEADERS });
    }

    if (action === 'report') {
      const auth = await requireVerifiedUser(req);
      if (!auth.ok) return auth.response;
      reportChatMessage({
        messageId: typeof body.messageId === 'string' ? body.messageId : '',
        reason: typeof body.reason === 'string' ? body.reason : '',
        reporterName: auth.user.displayName,
      });
      return NextResponse.json(
        { ok: true, message: 'Mesajul a fost raportat moderatorilor.' },
        { headers: HEADERS }
      );
    }

    if (action === 'pin') {
      const adminAuth = await requireAdmin(req);
      if (!adminAuth.ok) return adminAuth.response;
      const roomRaw = typeof body.room === 'string' ? body.room : 'general';
      if (!isValidChatRoom(roomRaw)) {
        return NextResponse.json({ error: 'Cameră invalidă.' }, { status: 400, headers: HEADERS });
      }
      const pinned = setPinnedRoomMessage({
        room: roomRaw,
        text: typeof body.text === 'string' ? body.text : null,
        authorName: 'Redacția Dolj24',
        messageId: typeof body.messageId === 'string' ? body.messageId : undefined,
      });
      return NextResponse.json({ ok: true, pinned }, { headers: HEADERS });
    }

    if (action === 'moderateUser') {
      const adminAuth = await requireAdmin(req);
      if (!adminAuth.ok) return adminAuth.response;
      const modAction =
        body.modAction === 'mute' || body.modAction === 'ban' || body.modAction === 'unban'
          ? body.modAction
          : null;
      if (!modAction) {
        return NextResponse.json({ error: 'Acțiune invalidă.' }, { status: 400, headers: HEADERS });
      }
      const users = moderateChatUser({
        uid: typeof body.uid === 'string' ? body.uid : '',
        name: typeof body.name === 'string' ? body.name : '',
        action: modAction,
        hours: typeof body.hours === 'number' ? body.hours : 24,
        reason: typeof body.reason === 'string' ? body.reason : undefined,
      });
      return NextResponse.json({ ok: true, moderatedUsers: Object.values(users) }, { headers: HEADERS });
    }

    if (action === 'dismissReport') {
      const adminAuth = await requireAdmin(req);
      if (!adminAuth.ok) return adminAuth.response;
      dismissChatReport(typeof body.reportId === 'string' ? body.reportId : '');
      return NextResponse.json({ ok: true }, { headers: HEADERS });
    }

    return NextResponse.json({ error: 'Acțiune necunoscută.' }, { status: 400, headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Eroare la actualizarea chatului.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const messageId = searchParams.get('id') || '';
  if (!messageId) {
    return NextResponse.json({ error: 'Lipsește ID-ul mesajului.' }, { status: 400, headers: HEADERS });
  }

  try {
    const removed = deleteChatMessage(messageId, {
      uid: auth.user.uid,
      isAdmin: auth.user.isAdmin,
    });
    return NextResponse.json({ ok: true, removed }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Nu am putut șterge mesajul.';
    return NextResponse.json({ error: message }, { status: 403, headers: HEADERS });
  }
}
