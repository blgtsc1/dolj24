'use client';

import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';

export function ArticleViewCounter({
  slug,
  initialViews,
}: {
  slug: string;
  initialViews: number;
}) {
  const [views, setViews] = useState<number>(initialViews);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/track?slug=${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { views?: number };
        if (!cancelled && typeof data.views === 'number') {
          setViews(data.views);
        }
      } catch {
        // pastram valoarea initiala
      }
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug]);

  return (
    <span className="inline-flex items-center gap-1" title="Vizualizări reale">
      <Eye className="w-3.5 h-3.5" />
      <span>
        {views.toLocaleString('ro-RO')} {views === 1 ? 'vizualizare' : 'vizualizări'}
      </span>
    </span>
  );
}
