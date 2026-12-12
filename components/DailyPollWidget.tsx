'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2 } from 'lucide-react';
import type { PollRecord } from '@/src/lib/pollStore';

interface PollResponse {
  poll: PollRecord;
  totalVotes: number;
  votedOptionId: string | null;
}

export function DailyPollWidget() {
  const [data, setData] = useState<PollResponse | null>(null);
  const [votedId, setVotedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const t = window.setTimeout(() => {
      fetch('/api/poll', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: PollResponse | null) => {
          if (!active || !d?.poll) return;
          setData(d);
          const localKey = `dolj24_poll_${d.poll.id}`;
          const savedLocal = typeof window !== 'undefined' ? window.localStorage.getItem(localKey) : null;
          setVotedId(d.votedOptionId || savedLocal || null);
        })
        .catch(() => {});
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, []);

  if (!data || !data.poll.active) return null;

  const handleVote = async (optionId: string) => {
    if (submitting || votedId) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      if (res.ok) {
        const updated = (await res.json()) as PollResponse;
        setData(updated);
        const chosen = updated.votedOptionId || optionId;
        setVotedId(chosen);
        try {
          window.localStorage.setItem(`dolj24_poll_${updated.poll.id}`, chosen);
        } catch {}
      }
    } finally {
      setSubmitting(false);
    }
  };

  const total = Math.max(1, data.totalVotes);

  return (
    <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-hairline)]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" /> Sondajul zilei
        </h2>
        <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
          {data.totalVotes} voturi
        </span>
      </div>

      <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug mb-3.5">
        {data.poll.question}
      </p>

      <div className="space-y-2">
        {data.poll.options.map((opt) => {
          const pct = Math.round((opt.votes / total) * 100);
          const isMine = votedId === opt.id;

          if (!votedId) {
            return (
              <button
                key={opt.id}
                type="button"
                disabled={submitting}
                onClick={() => handleVote(opt.id)}
                className="w-full text-left px-3 py-2.5 text-xs sm:text-sm font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {opt.label}
              </button>
            );
          }

          return (
            <div
              key={opt.id}
              className={`relative overflow-hidden border px-3 py-2 text-xs ${
                isMine
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[var(--accent)]/15 transition-all duration-500"
                style={{ width: `${pct}%` }}
                aria-hidden="true"
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  {isMine && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                  {opt.label}
                </span>
                <span className="font-bold tabular-nums text-[var(--accent)] shrink-0">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        {votedId ? 'Mulțumim pentru vot! Rezultatele se actualizează live.' : 'Votează cu 1 click, fără cont.'}
      </p>
    </section>
  );
}
