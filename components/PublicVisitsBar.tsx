'use client';

import React, { useEffect, useState } from 'react';
import { Eye, Users } from 'lucide-react';

interface PublicVisits {
  onlineNow: number;
  todayPageViews: number;
  todayUniqueIps: number;
  last7DaysPageViews: number;
}

export function PublicVisitsBar({ compact = false }: { compact?: boolean }) {
  const [stats, setStats] = useState<PublicVisits | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch('/api/stats/public', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: PublicVisits | null) => {
          if (active && d) setStats(d);
        })
        .catch(() => {});
    };

    const t = window.setTimeout(load, 350);
    const interval = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearTimeout(t);
      window.clearInterval(interval);
    };
  }, []);

  if (!stats) return null;

  if (compact) {
    return (
      <span
        className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] whitespace-nowrap tabular-nums"
        title={`Online acum: ${stats.onlineNow} · Vizitatori unici azi: ${stats.todayUniqueIps}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span>
          Azi: <strong className="text-[var(--text-primary)]">{stats.todayPageViews}</strong> vizite
        </span>
      </span>
    );
  }

  return (
    <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            Online acum: <strong>{stats.onlineNow}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            Vizite azi: <strong className="text-[var(--text-primary)]">{stats.todayPageViews}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            Vizitatori unici azi:{' '}
            <strong className="text-[var(--text-primary)]">{stats.todayUniqueIps}</strong>
          </span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">
          Ultimele 7 zile: <strong className="text-[var(--text-secondary)]">{stats.last7DaysPageViews}</strong> afișări
        </span>
      </div>
    </div>
  );
}
