'use client';

import React, { useEffect, useState } from 'react';

export function FreshnessBadge({ publishedAt }: { publishedAt: string }) {
  const [label, setLabel] = useState<{ text: string; hot: boolean } | null>(null);

  useEffect(() => {
    const ts = new Date(publishedAt).getTime();
    if (Number.isNaN(ts)) return;
    const diffMin = Math.floor((Date.now() - ts) / 60_000);
    if (diffMin < 0 || diffMin > 360) {
      setLabel(null);
      return;
    }
    if (diffMin < 5) {
      setLabel({ text: 'ACUM', hot: true });
    } else if (diffMin < 90) {
      setLabel({ text: `ACUM ${diffMin} MIN`, hot: true });
    } else {
      const hours = Math.max(1, Math.round(diffMin / 60));
      setLabel({ text: `NOU · ${hours}H`, hot: false });
    }
  }, [publishedAt]);

  if (!label) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        label.hot
          ? 'bg-red-600 text-white'
          : 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/40'
      }`}
    >
      {label.hot && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
      {label.text}
    </span>
  );
}
