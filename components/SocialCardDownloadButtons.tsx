'use client';

import React from 'react';

interface SocialCardDownloadButtonsProps {
  slug: string;
}

export function SocialCardDownloadButtons({ slug }: SocialCardDownloadButtonsProps) {
  const handleDownload = (format: 'square' | 'story') => {
    const url = `/api/social-card/${encodeURIComponent(slug)}?format=${format}&download=1`;
    window.location.assign(url);
  };

  return (
    <div className="my-5 p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-semibold text-[var(--text-secondary)]">
        Distribuie vizual pe Facebook / Instagram:
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleDownload('square')}
          className="px-2.5 py-1.5 font-bold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer"
        >
          Descarcă Card FB (1:1)
        </button>
        <button
          type="button"
          onClick={() => handleDownload('story')}
          className="px-2.5 py-1.5 font-bold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          Descarcă Story (9:16)
        </button>
      </div>
    </div>
  );
}
