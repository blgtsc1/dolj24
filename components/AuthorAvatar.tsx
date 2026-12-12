'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useState } from 'react';

export function AuthorAvatar({
  size = 'md',
}: {
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-28 h-28 text-3xl'
      : size === 'sm'
      ? 'w-10 h-10 text-xs'
      : 'w-16 h-16 text-lg';

  if (failed) {
    return (
      <div
        className={`${dims} rounded-full shrink-0 bg-[var(--accent)] text-[var(--accent-contrast)] font-bold flex items-center justify-center border-2 border-[var(--border-hairline)] shadow-sm select-none`}
      >
        ES
      </div>
    );
  }

  return (
    <img
      src="/api/author-photo"
      alt="Enache Silviu"
      onError={() => setFailed(true)}
      className={`${dims} rounded-full shrink-0 object-cover border-2 border-[var(--accent)] shadow-sm bg-[var(--bg-elevated)]`}
    />
  );
}
