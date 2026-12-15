'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Shield, Timer, Trophy } from 'lucide-react';
import type { CraiovaMatchCenterPayload } from '@/src/lib/craiovaMatchCenter';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function calcCountdown(iso: string | null): CountdownParts | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return null;
  const diff = target - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    expired: false,
  };
}

export function CraiovaMatchCenter({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<CraiovaMatchCenterPayload | null>(null);
  const [tab, setTab] = useState<'program' | 'clasament'>('program');
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/widgets/craiova-center')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: CraiovaMatchCenterPayload | null) => {
        if (active && d) setData(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!data?.nextMatch?.kickoffIso) return;
    const update = () => setCountdown(calcCountdown(data.nextMatch?.kickoffIso || null));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [data?.nextMatch?.kickoffIso]);

  if (!data) {
    return (
      <section className="min-h-[240px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 animate-pulse">
        <div className="h-5 bg-[var(--bg-elevated)] w-56 mb-4" />
        <div className="h-36 bg-[var(--bg-elevated)] w-full" />
      </section>
    );
  }

  return (
    <section
      aria-label="Match Center Universitatea Craiova"
      className="border border-blue-500/40 bg-[var(--bg-surface)] overflow-hidden"
    >
      {/* Header alb-albastru */}
      <div className="bg-gradient-to-r from-[#0B2A6F] via-[#123D99] to-[#0B2A6F] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-sky-300 shrink-0" />
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
            Universitatea Craiova · Match Center
          </h2>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTab('program')}
            className={`px-2.5 py-1 font-bold cursor-pointer transition-colors ${
              tab === 'program'
                ? 'bg-white text-[#0B2A6F]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Meciuri
          </button>
          <button
            type="button"
            onClick={() => setTab('clasament')}
            className={`px-2.5 py-1 font-bold cursor-pointer transition-colors ${
              tab === 'clasament'
                ? 'bg-white text-[#0B2A6F]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Clasament
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {tab === 'program' ? (
          <>
            <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2'} gap-4`}>
              {/* Următorul meci + Countdown */}
              {data.nextMatch && (
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-2">
                      <span className="font-bold uppercase text-[#123D99] dark:text-sky-400">Următorul meci</span>
                      <span className="truncate">{data.nextMatch.competition}</span>
                    </div>
                    <p className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                      {data.nextMatch.homeTeam}{' '}
                      <span className="text-[var(--text-muted)] font-normal">vs</span>{' '}
                      {data.nextMatch.awayTeam}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" /> {data.nextMatch.dateLabel}
                      </span>
                      {data.nextMatch.venue && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" /> {data.nextMatch.venue}
                        </span>
                      )}
                    </div>
                  </div>

                  {countdown && !countdown.expired && (
                    <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
                        <Timer className="w-3.5 h-3.5 text-[var(--accent)]" /> Începe în
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
                        <span className="px-1.5 py-0.5 bg-[#0B2A6F] text-white">{countdown.days}z</span>
                        <span className="px-1.5 py-0.5 bg-[#0B2A6F] text-white">
                          {String(countdown.hours).padStart(2, '0')}h
                        </span>
                        <span className="px-1.5 py-0.5 bg-[#0B2A6F] text-white">
                          {String(countdown.minutes).padStart(2, '0')}m
                        </span>
                        <span className="px-1.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)]">
                          {String(countdown.seconds).padStart(2, '0')}s
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ultimul rezultat + următoarele etape */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex flex-col justify-between gap-3">
                {data.lastMatch && (
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-2">
                      <span className="font-bold uppercase text-[var(--success)]">Ultimul rezultat</span>
                      <span className="truncate">{data.lastMatch.competition}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                        {data.lastMatch.homeTeam} – {data.lastMatch.awayTeam}
                      </p>
                      <span className="px-2.5 py-1 text-sm font-extrabold tabular-nums bg-[var(--success)]/15 text-[var(--success)] border border-[var(--success)]/40 shrink-0">
                        {data.lastMatch.score}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {data.lastMatch.dateLabel}
                      {data.lastMatch.venue ? ` · ${data.lastMatch.venue}` : ''}
                    </p>
                  </div>
                )}

                {data.upcomingMatches.length > 1 && (
                  <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-1.5">
                    <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                      Etapele următoare
                    </p>
                    {data.upcomingMatches.slice(1, 3).map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-secondary)] truncate">
                          {m.homeTeam} – {m.awayTeam}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">
                          {m.dateLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="text-[var(--text-muted)] border-b border-[var(--border-hairline)] text-left text-[11px] uppercase">
                  <th className="py-1.5 pr-2">#</th>
                  <th className="py-1.5">Echipă</th>
                  <th className="py-1.5 text-right">M</th>
                  <th className="py-1.5 text-right hidden sm:table-cell">V-E-Î</th>
                  <th className="py-1.5 text-right hidden sm:table-cell">Gol.</th>
                  <th className="py-1.5 text-right">Pct</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {data.standings.map((row) => (
                  <tr
                    key={row.team}
                    className={
                      row.isCraiova
                        ? 'bg-[#0B2A6F] text-white font-bold'
                        : 'text-[var(--text-secondary)]'
                    }
                  >
                    <td className="py-2 pr-2 font-semibold">{row.pos}</td>
                    <td className="py-2">{row.team}</td>
                    <td className="py-2 text-right">{row.played}</td>
                    <td className="py-2 text-right hidden sm:table-cell">
                      {row.wins}-{row.draws}-{row.losses}
                    </td>
                    <td className="py-2 text-right hidden sm:table-cell">{row.gd}</td>
                    <td className="py-2 text-right font-bold">{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
          <span className="inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-[var(--accent)]" /> Actualizat la {data.updatedAtHHMM}
          </span>
          <Link href="/categorie/sport" className="font-semibold text-[var(--accent)] hover:underline">
            Toate știrile despre Știința →
          </Link>
        </div>
      </div>
    </section>
  );
}
