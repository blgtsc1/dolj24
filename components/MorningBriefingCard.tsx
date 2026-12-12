import React from 'react';
import Link from 'next/link';
import { Coffee, PhoneCall, Zap } from 'lucide-react';
import type { MorningBriefingPayload } from '@/src/lib/doljUtilities';

export function MorningBriefingCard({
  briefing,
}: {
  briefing: MorningBriefingPayload | null;
}) {
  if (!briefing || briefing.items.length === 0) return null;

  return (
    <section
      aria-label="Rezumatul dimineții în Dolj"
      className="border border-[var(--border-hairline)] border-l-4 border-l-[var(--accent)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2">
          <Coffee className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Rezumatul dimineții · 60 secunde
          </h2>
        </div>
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {briefing.dateLabel}
        </span>
      </div>

      <ul className="space-y-2.5 text-sm">
        {briefing.items.slice(0, 5).map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5 leading-snug">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] mr-1.5">
                {item.category}:
              </span>
              {item.slug ? (
                <Link
                  href={`/articol/${item.slug}`}
                  className="text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                >
                  {item.text}
                </Link>
              ) : (
                <span className="text-[var(--text-secondary)]">{item.text}</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2 text-xs">
        <Link
          href="/alerte-dolj"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] font-semibold transition-colors"
        >
          <Zap className="w-3.5 h-3.5 text-[var(--accent)]" /> Alerte curent & apă Dolj
        </Link>
        <Link
          href="/util-dolj"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] font-semibold transition-colors"
        >
          <PhoneCall className="w-3.5 h-3.5 text-[var(--accent)]" /> Farmacii non-stop & Numere utile
        </Link>
      </div>
    </section>
  );
}
