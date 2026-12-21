'use client';

import React, { useEffect, useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';

function formatIntRo(n: number): string {
  return Math.max(0, Math.floor(Number(n) || 0))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

type VoteType = 'like' | 'dislike' | null;

export function ArticleReactions({
  slug,
  initialLikes,
  initialDislikes,
}: {
  slug: string;
  initialLikes: number;
  initialDislikes: number;
}) {
  const [likes, setLikes] = useState<number>(initialLikes);
  const [dislikes, setDislikes] = useState<number>(initialDislikes);
  const [userVote, setUserVote] = useState<VoteType>(null);
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/reactions?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.likes === 'number') {
          setLikes(data.likes);
          setDislikes(data.dislikes || 0);
          setUserVote(data.userVote || null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleVote = async (vote: 'like' | 'dislike') => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, vote }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          likes: number;
          dislikes: number;
          userVote: VoteType;
        };
        setLikes(data.likes);
        setDislikes(data.dislikes);
        setUserVote(data.userVote);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 p-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm font-semibold text-[var(--text-primary)]">
        Ce părere ai despre această știre?
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleVote('like')}
          disabled={busy}
          aria-pressed={userVote === 'like'}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
            userVote === 'like'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-emerald-500 hover:text-emerald-500'
          }`}
        >
          <ThumbsUp className="w-4 h-4" />
          <span>Like</span>
          <span className="tabular-nums font-bold">({formatIntRo(likes)})</span>
        </button>

        <button
          type="button"
          onClick={() => handleVote('dislike')}
          disabled={busy}
          aria-pressed={userVote === 'dislike'}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
            userVote === 'dislike'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-rose-500 hover:text-rose-500'
          }`}
        >
          <ThumbsDown className="w-4 h-4" />
          <span>Dislike</span>
          <span className="tabular-nums font-bold">({formatIntRo(dislikes)})</span>
        </button>
      </div>
    </div>
  );
}
