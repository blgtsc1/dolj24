'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Globe,
  Link2,
  MapPin,
  Monitor,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StatsSummaryResponse } from '@/src/lib/analyticsStore';
import { adminFetch } from '@/src/lib/adminFetch';
import { useAuth } from '@/components/ThemeAndProviders';

export interface DailyPoint {
  date: string;
  label: string;
  pageViews: number;
  uniqueVisitorsApprox: number;
}

function hasIgnoreCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((c) => c.trim().startsWith('dolj24_ignore_admin=1'));
}

function setIgnoreCookie(enable: boolean): void {
  if (typeof document === 'undefined') return;
  if (enable) {
    document.cookie = 'dolj24_ignore_admin=1; path=/; max-age=31536000; SameSite=Lax';
  } else {
    document.cookie = 'dolj24_ignore_admin=; path=/; max-age=0; SameSite=Lax';
  }
}

function RankingCard({
  title,
  icon,
  items,
  emptyText = 'Încă nu sunt date înregistrate.',
}: {
  title: string;
  icon: React.ReactNode;
  items: Array<{ name: string; count: number }>;
  emptyText?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
      <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5 mb-3">
        {icon} {title}
      </h4>
      {items.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">{emptyText}</p>
      ) : (
        <ul className="space-y-2 text-xs">
          {items.map((item) => {
            const pct = Math.max(6, Math.round((item.count / max) * 100));
            return (
              <li key={item.name} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)] truncate" title={item.name}>
                    {item.name}
                  </span>
                  <span className="font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                    {item.count}
                  </span>
                </div>
                <div className="h-1.5 bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function AdminCharts({ data }: { data: DailyPoint[] }) {
  const { isAdmin, loading: authLoading } = useAuth();
  const [live, setLive] = useState<StatsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ignoreMe, setIgnoreMe] = useState(false);

  const loadDetailed = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await adminFetch('/api/stats', { cache: 'no-store' });
      if (res.ok) {
        setLive((await res.json()) as StatsSummaryResponse);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    setIgnoreMe(hasIgnoreCookie());
    if (authLoading || !isAdmin) return;
    loadDetailed();
    const timer = window.setInterval(loadDetailed, 30_000);
    return () => window.clearInterval(timer);
  }, [authLoading, isAdmin, loadDetailed]);

  const toggleIgnoreAdmin = () => {
    const next = !ignoreMe;
    setIgnoreCookie(next);
    setIgnoreMe(next);
  };

  const handleReset = async () => {
    if (!window.confirm('Resetezi statisticile de trafic și lista vizitatorilor (numărătoarea articolelor rămâne neatinsă)?')) {
      return;
    }
    await adminFetch('/api/stats', { method: 'DELETE' });
    await loadDetailed();
  };

  const chartData = live?.dailySeries?.length ? live.dailySeries : data;
  const det = live?.detailed;

  return (
    <div className="space-y-6">
      {/* Grafic evoluție zilnică 30 zile */}
      <div className="w-full h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
            <XAxis
              dataKey="label"
              stroke="var(--text-muted)"
              fontSize={11}
              tickLine={false}
            />
            <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="pageViews"
              name="Afișări pagini"
              stroke="var(--accent)"
              fill="var(--accent)"
              fillOpacity={0.2}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="uniqueVisitorsApprox"
              name="IP-uri unice reale"
              stroke="var(--success)"
              fill="var(--success)"
              fillOpacity={0.12}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bară Live + Control Excludere Admin & Reset */}
      <div className="pt-5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Online acum (5 min): {live?.onlineNow ?? 0} IP-uri
          </span>
          <span className="text-xs text-[var(--text-muted)]">
            Boții și crawlerele sunt filtrate automat.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleIgnoreAdmin}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
              ignoreMe
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
            }`}
          >
            {ignoreMe ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" /> Browserul meu exclus (ACTIV)
              </>
            ) : (
              <>
                <ShieldOff className="w-3.5 h-3.5" /> Exclude browserul meu (OPRIT)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={loadDetailed}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizează
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Reset 0
          </button>
        </div>
      </div>

      {/* Statistici detaliate pe Zone, Surse, Dispozitive, Pagini */}
      {det && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <RankingCard
              title="Top Orașe & Județe (30 zile)"
              icon={<MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={det.topCities}
            />
            <RankingCard
              title="Top Județe / Regiuni"
              icon={<Globe className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={det.topRegions}
            />
            <RankingCard
              title="Top Țări"
              icon={<Globe className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={det.topCountries}
            />
            <RankingCard
              title="Surse de trafic"
              icon={<Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={det.topSources}
            />
            <RankingCard
              title="Dispozitive & Browsere"
              icon={<Smartphone className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={[
                ...det.devices.map((d) => ({ name: `Dispozitiv: ${d.name}`, count: d.count })),
                ...det.browsers.slice(0, 4).map((b) => ({ name: `Browser: ${b.name}`, count: b.count })),
              ]}
            />
            <RankingCard
              title="Top Pagini accesate azi"
              icon={<Activity className="w-3.5 h-3.5 text-[var(--accent)]" />}
              items={det.topPagesToday}
            />
          </div>

          {/* Tabel Live: Ultimii vizitatori reali */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[var(--accent)]" /> Ultimii vizitatori reali ({det.recentVisits.length})
              </h4>
              <span className="text-[11px] text-[var(--text-muted)]">
                Auto-refresh la 30 secunde
              </span>
            </div>

            {det.recentVisits.length === 0 ? (
              <p className="p-4 text-xs text-[var(--text-muted)]">
                Încă nu au fost înregistrate vizite după activarea noului sistem. Deschide site-ul de pe telefon sau din Incognito ca să apară imediat prima conectare cu IP și oraș.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] uppercase text-[var(--text-muted)]">
                      <th className="py-2 px-3">Ora</th>
                      <th className="py-2 px-3">IP real</th>
                      <th className="py-2 px-3">Zonă (Oraș · Județ · Țară)</th>
                      <th className="py-2 px-3">Rețea / ISP</th>
                      <th className="py-2 px-3">Dispozitiv</th>
                      <th className="py-2 px-3">Sursă</th>
                      <th className="py-2 px-3">Pagină</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {det.recentVisits.map((v) => {
                      const zone = [v.city, v.region, v.countryCode || v.country]
                        .filter(Boolean)
                        .join(', ');
                      return (
                        <tr key={v.id} className="hover:bg-[var(--bg-surface)]/60">
                          <td className="py-2 px-3 tabular-nums whitespace-nowrap text-[var(--text-muted)]">
                            {v.timeHHMM}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-[var(--accent)] whitespace-nowrap">
                            {v.ip}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-primary)] whitespace-nowrap">
                            {zone || 'Se detectează...'}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-secondary)] max-w-[180px] truncate" title={v.isp}>
                            {v.isp || '—'}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-secondary)] whitespace-nowrap">
                            {v.device} · {v.os} · {v.browser}
                          </td>
                          <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                            {v.source}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-secondary)] max-w-[240px] truncate" title={v.path}>
                            {v.path}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
