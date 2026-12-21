import { NextRequest, NextResponse } from 'next/server';
import { tryGetVerifiedUser } from '@/src/lib/adminAuth';
import { heartbeatPresence, isValidChatRoom } from '@/src/lib/chatStore';
import { checkRateLimit } from '@/src/lib/rateLimit';
import type { ChatRoomId } from '@/src/lib/communityShared';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, 'chat-presence', 25, 60_000)) {
    return NextResponse.json({ ok: true, onlineUsers: [] }, { status: 429 });
  }
  const user = await tryGetVerifiedUser(req);
  const body = (await req.json().catch(() => ({}))) as {
    room?: unknown;
    guestId?: unknown;
  };
  const roomRaw = typeof body.room === 'string' ? body.room : 'general';
  const room: ChatRoomId = isValidChatRoom(roomRaw) ? roomRaw : 'general';

  if (user) {
    const onlineUsers = heartbeatPresence({
      id: user.uid,
      name: user.displayName,
      role: user.isAdmin ? 'admin' : 'cititor',
      photoUrl: user.photoUrl,
      room,
    });
    return NextResponse.json({ ok: true, onlineUsers });
  }

  const guestKey =
    typeof body.guestId === 'string' && /^[a-z0-9_-]{6,32}$/i.test(body.guestId)
      ? body.guestId
      : '';

  if (guestKey) {
    const onlineUsers = heartbeatPresence({
      id: `guest_${guestKey}`,
      name: `Cititor #${guestKey.slice(-4).toUpperCase()}`,
      role: 'vizitator',
      room,
    });
    return NextResponse.json({ ok: true, onlineUsers });
  }

  return NextResponse.json({ ok: true, onlineUsers: [] });
}
