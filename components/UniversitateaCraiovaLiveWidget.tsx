'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Calendar,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
  Shield,
  Trophy,
} from 'lucide-react';
import type { CraiovaLivePayload, CraiovaMatchEvent } from '@/src/lib/externalData';

type TabKey = 'match' | 'schedule' | 'standings';

function resultBadgeClasses(res: 'V' | 'E' | 'Î'): string {
  if (res === 'V') return 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/40';
  if (res === 'Î') return 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/40';
  return 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/40';
}

function eventAccentClass(type: CraiovaMatchEvent['type']): string {
  if (type === 'goal' || type === 'penalty') return 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/40';
  if (type === 'red') return 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/40';
  if (type === 'yellow') return 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/40';
  return 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]';
}

export function UniversitateaCraiovaLiveWidget() {
  const [data, setData] = useState<CraiovaLivePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('match');

  const fetchLive = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/widgets/craiova-live', { cache: 'no-store' });
      if (res.ok) {
        const payload = (await res.json()) as CraiovaLivePayload;
        setData(payload);
      }
    } catch {
      // Keep previous data silently on transient network failures
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLive(false);
    const interval = setInterval(() => {
      fetchLive(false);
    }, 30_000);
    return () => clearInterval(interval);
  }, [fetchLive]);

  if (loading && !data) {
    return (
      <div
        className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 mb-6"
        aria-busy="true"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="h-4 w-56 bg-[var(--bg-elevated)] animate-pulse" />
          <div className="h-4 w-24 bg-[var(--bg-elevated)] animate-pulse" />
        </div>
        <div className="h-24 w-full bg-[var(--bg-elevated)] animate-pulse mb-4" />
        <div className="h-8 w-full bg-[var(--bg-elevated)] animate-pulse" />
      </div>
    );
  }

  if (!data) return null;

  const { featuredMatch } = data;
  const isLive = data.isLive || featuredMatch.state === 'live';
  const isUpcoming = featuredMatch.state === 'upcoming';

  const statusBadgeText = isLive
    ? featuredMatch.statusLabel
    : isUpcoming
    ? 'URMĂTORUL MECI'
    : 'ULTIMUL REZULTAT';

  return (
    <div
      className="border border-[var(--accent)]/50 bg-[var(--bg-surface)] mb-8 overflow-hidden"
      aria-label="Centru Live Universitatea Craiova"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 bg-[#004ea8] text-white shrink-0">
            <Shield className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Universitatea Craiova · Live Match Center
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                  isLive
                    ? 'bg-rose-600/20 text-rose-400 border-rose-500/50'
                    : isUpcoming
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/40'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                }`}
              >
                {isLive && (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                  </span>
                )}
                {statusBadgeText}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {data.competition} · {data.standingSummary} ({data.recordSummary})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchLive(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer disabled:opacity-60"
          title="Actualizează scorurile live"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Actualizează</span>
        </button>
      </div>

      {/* Main Scoreboard Banner */}
      <div className="px-4 sm:px-6 py-5 border-b border-[var(--border-hairline)] bg-gradient-to-r from-[#004ea8]/12 via-transparent to-[#004ea8]/10">
        <div className="grid grid-cols-3 items-center gap-3">
          {/* Home Team */}
          <div className="text-left sm:text-right">
            <p
              className={`font-editorial text-sm sm:text-lg font-bold leading-tight ${
                /craiova/i.test(featuredMatch.homeTeam)
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {featuredMatch.homeTeam}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Gazde</p>
          </div>

          {/* Score / Kickoff */}
          <div className="text-center">
            {featuredMatch.homeScore !== null && featuredMatch.awayScore !== null ? (
              <div className="inline-flex items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                <span>{featuredMatch.homeScore}</span>
                <span className="text-[var(--text-muted)] text-lg">–</span>
                <span>{featuredMatch.awayScore}</span>
              </div>
            ) : (
              <div className="inline-flex flex-col items-center justify-center px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                <span className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[var(--accent)]">
                  {featuredMatch.timeLabel}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">{featuredMatch.dateLabel}</span>
              </div>
            )}
            <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 font-medium">
              {isLive
                ? featuredMatch.statusLabel
                : `${featuredMatch.dateLabel} · ${featuredMatch.timeLabel}`}
            </p>
          </div>

          {/* Away Team */}
          <div className="text-right sm:text-left">
            <p
              className={`font-editorial text-sm sm:text-lg font-bold leading-tight ${
                /craiova/i.test(featuredMatch.awayTeam)
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {featuredMatch.awayTeam}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Oaspeți</p>
          </div>
        </div>

        {/* Venue & Recent 5 Form Strip */}
        <div className="mt-4 pt-3 border-t border-[var(--border-hairline)]/70 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span>{featuredMatch.venue || 'Stadionul „Ion Oblemenco”, Craiova'}</span>
          </div>

          {data.form.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)]">Formă recentă:</span>
              <div className="inline-flex items-center gap-1">
                {data.form.map((res, idx) => (
                  <span
                    key={`${res}-${idx}`}
                    className={`w-5 h-5 inline-flex items-center justify-center text-[10px] font-bold border ${resultBadgeClasses(
                      res
                    )}`}
                    title={res === 'V' ? 'Victorie' : res === 'E' ? 'Egal' : 'Înfrângere'}
                  >
                    {res}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        className="grid grid-cols-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60"
        role="tablist"
        aria-label="Secțiuni Centru Live Universitatea Craiova"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'match'}
          onClick={() => setActiveTab('match')}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'match'
              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Meci & Statistici</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'schedule'}
          onClick={() => setActiveTab('schedule')}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'schedule'
              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Program & Rezultate</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'standings'}
          onClick={() => setActiveTab('standings')}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'standings'
              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Clasament</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="p-4 sm:p-5">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === 'match' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Key Match Events */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Faze importante
                </h3>
                {data.events.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 p-3">
                    {isUpcoming
                      ? 'Fazele live și marcatorii vor apărea automat aici odată cu fluierul de start.'
                      : 'Nu sunt disponibile faze detaliate minut cu minut pentru această partidă.'}
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {data.events.map((ev, idx) => (
                      <li
                        key={`${ev.minute}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs py-1.5 border-b border-[var(--border-hairline)]/60 last:border-0"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="font-mono font-bold tabular-nums text-[var(--accent)] shrink-0 w-9">
                            {ev.minute}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`font-medium truncate ${
                                ev.isCraiova ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {ev.text}
                            </p>
                            {ev.team && (
                              <p className="text-[11px] text-[var(--text-muted)]">{ev.team}</p>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-semibold border shrink-0 ${eventAccentClass(
                            ev.type
                          )}`}
                        >
                          {ev.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Match Stats or Live SuperLiga */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Statistici meci
                </h3>
                {data.stats.length > 0 ? (
                  <div className="space-y-2.5">
                    {data.stats.map((st) => {
                      const hNum = parseFloat(st.home) || 0;
                      const aNum = parseFloat(st.away) || 0;
                      const total = hNum + aNum || 1;
                      const hPct = Math.round((hNum / total) * 100);
                      return (
                        <div key={st.label} className="text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                              {st.home}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">{st.label}</span>
                            <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                              {st.away}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-[var(--bg-elevated)] overflow-hidden flex">
                            <div
                              className="h-full bg-[#0066cc]"
                              style={{ width: `${hPct}%` }}
                            />
                            <div
                              className="h-full bg-[var(--text-muted)]/40"
                              style={{ width: `${100 - hPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 p-3">
                    Statisticile oficiale (posesie, șuturi, cornere, faulturi) se actualizează în timp real pe durata partidei.
                  </p>
                )}

                {data.liveLeagueMatches.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[var(--border-hairline)]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                      Alte meciuri din etapă · SuperLiga
                    </p>
                    <div className="space-y-1.5">
                      {data.liveLeagueMatches.slice(0, 3).map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 text-xs py-1 px-2 bg-[var(--bg-elevated)]/50 border border-[var(--border-hairline)]/60"
                        >
                          <span className="truncate text-[var(--text-primary)]">
                            {m.homeTeam} – {m.awayTeam}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--accent)] shrink-0">
                            {m.homeScore !== null && m.awayScore !== null
                              ? `${m.homeScore}–${m.awayScore}`
                              : m.statusLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="divide-y divide-[var(--border-hairline)]">
              {data.recentAndUpcoming.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] mb-0.5">
                      <span>{item.dateLabel}</span>
                      <span>·</span>
                      <span>{item.timeLabel}</span>
                      <span>·</span>
                      <span className="text-[var(--text-secondary)]">
                        {item.isHome ? 'Acasă' : 'Deplasare'}
                      </span>
                    </div>
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      <span className={/craiova/i.test(item.homeTeam) ? 'font-bold text-[var(--accent)]' : ''}>
                        {item.homeTeam}
                      </span>
                      {' vs '}
                      <span className={/craiova/i.test(item.awayTeam) ? 'font-bold text-[var(--accent)]' : ''}>
                        {item.awayTeam}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.homeScore !== null && item.awayScore !== null ? (
                      <span className="font-mono font-bold text-sm tabular-nums text-[var(--text-primary)] px-2 py-0.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                        {item.homeScore} – {item.awayScore}
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[var(--accent)] px-2 py-0.5 bg-[var(--accent)]/10 border border-[var(--accent)]/30">
                        {item.statusLabel}
                      </span>
                    )}
                    {item.craiovaResult && (
                      <span
                        className={`w-6 h-6 inline-flex items-center justify-center text-[11px] font-bold border ${resultBadgeClasses(
                          item.craiovaResult
                        )}`}
                      >
                        {item.craiovaResult}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'standings' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-2 font-semibold">#</th>
                    <th className="py-2 pr-2 font-semibold">Echipă</th>
                    <th className="py-2 px-2 font-semibold text-right tabular-nums">MJ</th>
                    <th className="py-2 px-2 font-semibold text-right tabular-nums">Golaveraj</th>
                    <th className="py-2 pl-2 font-semibold text-right tabular-nums">Pct</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]/60">
                  {data.standings.map((row) => {
                    const isCraiova = /craiova/i.test(row.team);
                    return (
                      <tr
                        key={row.team}
                        className={isCraiova ? 'bg-[#004ea8]/15 font-bold' : ''}
                      >
                        <td className="py-2 pr-2 font-mono tabular-nums text-[var(--text-muted)]">
                          {row.pos}
                        </td>
                        <td
                          className={`py-2 pr-2 ${
                            isCraiova ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {row.team}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {row.played}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {row.goalDiff}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono font-bold tabular-nums text-[var(--text-primary)]">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>

      {/* Footer Timestamp */}
      <div className="px-4 sm:px-5 py-2 bg-[var(--bg-elevated)]/50 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3 h-3" />
          Actualizare automată la 30s · ultima sincronizare {data.updatedAtHHMM}
        </span>
        <span>{data.sourceLabel}</span>
      </div>
    </div>
  );
}
