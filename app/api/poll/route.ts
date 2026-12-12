import { NextRequest, NextResponse } from 'next/server';
import { getActivePoll, voteInPoll } from '@/src/lib/pollStore';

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
    const cookieName = `dolj24_poll_${current.id}`;
    const existingVote = req.cookies.get(cookieName)?.value || null;

    if (existingVote) {
      const totalVotes = current.options.reduce((sum, o) => sum + o.votes, 0);
      return NextResponse.json(
        { poll: current, totalVotes, votedOptionId: existingVote, alreadyVoted: true },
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
