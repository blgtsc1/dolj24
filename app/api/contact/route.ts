import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { checkRateLimit } from '@/src/lib/rateLimit';
import {
  addContactMessage,
  deleteContactMessage,
  listContactMessages,
  markContactMessageRead,
} from '@/src/lib/contactStore';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  const messages = listContactMessages();
  const unreadCount = messages.filter((m) => !m.read).length;
  return NextResponse.json(
    { messages, unreadCount },
    { status: 200, headers: NOINDEX_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, 'contact', 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: 'Prea multe mesaje trimise. Încearcă din nou peste câteva minute.' },
      { status: 429, headers: NOINDEX_HEADERS }
    );
  }
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    // Honeypot anti-spam
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true }, { status: 200, headers: NOINDEX_HEADERS });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || message.length < 5) {
      return NextResponse.json(
        { error: 'Te rugăm să completezi numele și mesajul (minim 5 caractere).' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    if (!email && !phone) {
      return NextResponse.json(
        { error: 'Te rugăm să introduci o adresă de email sau un număr de telefon.' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    const saved = addContactMessage({
      name,
      email,
      phone,
      subject: subject || 'Mesaj de pe Dolj24.com',
      message,
    });

    return NextResponse.json(
      { ok: true, id: saved.id },
      { status: 201, headers: NOINDEX_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Eroare la trimiterea mesajului.' },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  try {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; read?: unknown };
    const id = typeof body.id === 'string' ? body.id : '';
    const read = typeof body.read === 'boolean' ? body.read : true;
    if (!id) {
      return NextResponse.json({ error: 'ID lipsă' }, { status: 400, headers: NOINDEX_HEADERS });
    }
    const ok = markContactMessageRead(id, read);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404, headers: NOINDEX_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Eroare server' }, { status: 500, headers: NOINDEX_HEADERS });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) {
    return NextResponse.json({ error: 'ID lipsă' }, { status: 400, headers: NOINDEX_HEADERS });
  }
  const ok = deleteContactMessage(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404, headers: NOINDEX_HEADERS });
}
