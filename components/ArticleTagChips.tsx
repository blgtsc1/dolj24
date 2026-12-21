'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

interface ArticleTagChipsProps {
  tags: string[];
}

export function ArticleTagChips({ tags }: ArticleTagChipsProps) {
  const router = useRouter();

  if (tags.length === 0) return null;

  return (
    <div className="mt-8 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
      <span className="font-semibold text-[var(--text-primary)]">Etichete:</span>
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => router.push(`/cautare?q=${encodeURIComponent(tag)}`)}
          className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          #{tag}
        </button>
      ))}
    </div>
  );
}
