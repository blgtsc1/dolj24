import { NextRequest, NextResponse } from 'next/server';
import { getActivePoll, savePoll, voteInPoll } from '@/src/lib/pollStore';
import { requireAdmin } from '@/src/lib/adminAuth';
import { checkRateLimit } from '@/src/lib/rateLimit';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET(req: NextRequest) {
  const poll = getActivePoll();
  const cookieName = `dolj24_poll_${poll.id}`;
  const votedOptionId = req.cookies.get(cookieName)?.value || null;
  const totalVotes = poll.options.reduce((sum, o) => sum + o.votes, 0);
  return NextResponse.json({ poll, totalVotes, votedOptionId }, { headers: HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { optionId?: unknown };
    const optionId = typeof body.optionId === 'string' ? body.optionId.trim() : '';
    const current = getActivePoll();

    if (!current.active) {
      return NextResponse.json(
        { error: 'Sondajul nu este activ momentan.' },
        { status: 400, headers: HEADERS }
      );
    }

    const cookieName = `dolj24_poll_${current.id}`;
    const existingVote = req.cookies.get(cookieName)?.value || null;

    if (existingVote) {
      const totalVotes = current.options.reduce((sum, o) => sum + o.votes, 0);
      return NextResponse.json(
        { poll: current, totalVotes, votedOptionId: existingVote, alreadyVoted: true },
        { headers: HEADERS }
      );
    }

    if (!checkRateLimit(req, `poll-vote:${current.id}`, 2, 24 * 60 * 60_000)) {
      const totalVotes = current.options.reduce((sum, o) => sum + o.votes, 0);
      return NextResponse.json(
        { poll: current, totalVotes, votedOptionId: optionId, alreadyVoted: true },
        { headers: HEADERS }
      );
    }

    const updated = voteInPoll(optionId);
    if (!updated) {
      return NextResponse.json({ error: 'Opțiune invalidă' }, { status: 400, headers: HEADERS });
    }

    const totalVotes = updated.options.reduce((sum, o) => sum + o.votes, 0);
    const res = NextResponse.json(
      { poll: updated, totalVotes, votedOptionId: optionId, alreadyVoted: false },
      { headers: HEADERS }
    );
    res.cookies.set(cookieName, optionId, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Eroare la înregistrarea votului' }, { status: 500, headers: HEADERS });
  }
}

export async function PUT(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  try {
    const body = (await req.json().catch(() => null)) as {
      id?: unknown;
      question?: unknown;
      active?: unknown;
      options?: unknown;
      resetVotes?: unknown;
      newSession?: unknown;
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Date invalide pentru sondaj.' }, { status: 400, headers: HEADERS });
    }

    const optionsInput = Array.isArray(body.options)
      ? body.options.map((item) => {
          const obj = (item && typeof item === 'object' ? item : {}) as {
            id?: unknown;
            label?: unknown;
            votes?: unknown;
          };
          return {
            id: typeof obj.id === 'string' ? obj.id : undefined,
            label: typeof obj.label === 'string' ? obj.label : '',
            votes: typeof obj.votes === 'number' ? obj.votes : undefined,
          };
        })
      : [];

    const updated = savePoll({
      id: typeof body.id === 'string' ? body.id : undefined,
      question: typeof body.question === 'string' ? body.question : '',
      active: typeof body.active === 'boolean' ? body.active : true,
      options: optionsInput,
      resetVotes: body.resetVotes === true,
      newSession: body.newSession === true,
    });

    const totalVotes = updated.options.reduce((sum, o) => sum + o.votes, 0);
    return NextResponse.json({ ok: true, poll: updated, totalVotes }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Eroare la salvarea sondajului.';
    const isValidation =
      message.includes('Întrebarea') || message.includes('opțiuni');
    return NextResponse.json(
      { error: message },
      { status: isValidation ? 400 : 500, headers: HEADERS }
    );
  }
}
