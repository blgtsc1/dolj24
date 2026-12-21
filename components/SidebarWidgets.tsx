'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FollowUsWidget } from './FollowUsWidget';
import { FuelWidget } from './FuelWidget';
import { DailyPollWidget } from './DailyPollWidget';
import { HomeChatWidget } from './HomeChatWidget';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Coins,
  Droplets,
  Flame,
  Minus,
  Sun,
  Trophy,
  Wind,
} from 'lucide-react';
import type { ArticleRecord } from '@/src/data/mock';
import type {
  BnrPayload,
  GoldPayload,
  SportPayload,
  WeatherPayload,
} from '@/src/lib/externalData';
import type { FuelPricesPayload } from '@/src/lib/doljUtilities';

function WeatherIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon: WeatherPayload['current']['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'sun':
      return <Sun className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'snow':
      return <CloudSnow className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    default:
      return <CloudSun className={className} />;
  }
}

export function SidebarWidgets({
  mostRead,
  showSport = true,
  compactHome = false,
}: {
  mostRead: ArticleRecord[];
  showSport?: boolean;
  compactHome?: boolean;
}) {
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [bnr, setBnr] = useState<BnrPayload | null>(null);
  const [gold, setGold] = useState<GoldPayload | null>(null);
  const [sport, setSport] = useState<SportPayload | null>(null);

  const [convAmount, setConvAmount] = useState('100');
  const [convCurrency, setConvCurrency] = useState<'EUR' | 'USD' | 'GBP' | 'CHF' | 'HUF' | 'PLN'>('EUR');

  useEffect(() => {
    let active = true;
    let goldInterval: number | undefined;
    // Load widgets strictly after initial content render to keep LCP/Core Web Vitals fast
    const startTimer = window.setTimeout(() => {
      if (!compactHome) {
        fetch('/api/widgets/weather')
          .then((r) => (r.ok ? r.json() : null))
          .then((d: WeatherPayload | null) => {
            if (active && d) setWeather(d);
          })
          .catch(() => {});

        fetch('/api/widgets/bnr')
          .then((r) => (r.ok ? r.json() : null))
          .then((d: BnrPayload | null) => {
            if (active && d) setBnr(d);
          })
          .catch(() => {});

        const loadGold = () => {
          fetch('/api/widgets/gold')
            .then((r) => (r.ok ? r.json() : null))
            .then((d: GoldPayload | null) => {
              if (active && d) setGold(d);
            })
            .catch(() => {});
        };
        loadGold();
      }

      if (showSport) {
        fetch('/api/widgets/sport')
          .then((r) => (r.ok ? r.json() : null))
          .then((d: SportPayload | null) => {
            if (active && d) setSport(d);
          })
          .catch(() => {});
      }

      if (!compactHome && active) {
        goldInterval = window.setInterval(() => {
          fetch('/api/widgets/gold')
            .then((r) => (r.ok ? r.json() : null))
            .then((d: GoldPayload | null) => {
              if (active && d) setGold(d);
            })
            .catch(() => {});
        }, 60_000);
      }
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(startTimer);
      if (goldInterval !== undefined) {
        window.clearInterval(goldInterval);
      }
    };
  }, [showSport, compactHome]);

  const selectedRate = bnr?.rates.find((r) => r.code === convCurrency);
  const numericAmount = parseFloat(convAmount.replace(',', '.')) || 0;
  const convertedRon = selectedRate
    ? (numericAmount * selectedRate.rate) / selectedRate.multiplier
    : 0;

  return (
    <aside className="space-y-6" aria-label="Widgeturi informative">
      <FollowUsWidget />
      <DailyPollWidget />
      {compactHome && <HomeChatWidget />}
      {/* 1. Vremea în Dolj (Craiova) */}
      {!compactHome && (
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Vremea în Dolj
          </h2>
          <Link
            href="/vreme/craiova"
            className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            5 zile <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {!weather ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-10 bg-[var(--bg-elevated)] w-2/3" />
            <div className="h-4 bg-[var(--bg-elevated)] w-full" />
            <div className="h-4 bg-[var(--bg-elevated)] w-5/6" />
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs text-[var(--text-muted)]">{weather.location}</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                    {weather.current.tempC}°C
                  </span>
                  <span className="text-sm text-[var(--text-secondary)]">
                    {weather.current.condition}
                  </span>
                </div>
              </div>
              <WeatherIcon icon={weather.current.icon} className="w-9 h-9 text-[var(--accent)]" />
            </div>

            <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] pb-3 mb-3 border-b border-[var(--border-hairline)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3.5 h-3.5" /> {weather.current.windKmh} km/h
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5" /> {weather.current.humidityPct}%
              </span>
            </div>

            <ul className="space-y-2 text-xs">
              {weather.forecast.slice(0, 5).map((day) => (
                <li
                  key={day.date}
                  className="flex items-center justify-between gap-2 text-[var(--text-secondary)]"
                >
                  <span className="font-medium text-[var(--text-primary)] w-20 truncate">
                    {day.dayName}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] flex-1">
                    <WeatherIcon icon={day.icon} className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate">{day.condition}</span>
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {day.tempMin}° / {day.tempMax}°
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 pt-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] tabular-nums">
              Sursa: Open-Meteo · actualizat la {weather.updatedAtHHMM}
            </p>
          </div>
        )}
      </section>
      )}

      {/* 2. Curs Valutar BNR + Convertor */}
      {!compactHome && (
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Curs valutar BNR
          </h2>
          <Link
            href="/curs-valutar"
            className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            Istoric 30 zile <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {!bnr ? (
          <div className="space-y-2.5 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-5 bg-[var(--bg-elevated)] w-full" />
            ))}
          </div>
        ) : (
          <div>
            <ul className="divide-y divide-[var(--border-hairline)] text-sm">
              {bnr.rates.map((item) => (
                <li key={item.code} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--text-primary)]">
                      {item.multiplier > 1 ? `${item.multiplier} ` : ''}
                      {item.code}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] ml-2 hidden sm:inline">
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.rate.toFixed(4)}
                    </span>
                    <span
                      className={`inline-flex items-center text-xs ${
                        item.direction === 'up'
                          ? 'text-[var(--success)]'
                          : item.direction === 'down'
                          ? 'text-[var(--danger)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                      title={`Variație: ${item.delta > 0 ? '+' : ''}${item.delta.toFixed(4)}`}
                    >
                      {item.direction === 'up' ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : item.direction === 'down' ? (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Instant Converter to RON */}
            <div className="mt-4 pt-4 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Convertor rapid → RON
              </p>
              <div className="grid grid-cols-5 gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  aria-label="Sumă valută"
                  className="col-span-3 px-2.5 py-1.5 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <select
                  value={convCurrency}
                  onChange={(e) => setConvCurrency(e.target.value as typeof convCurrency)}
                  aria-label="Monedă"
                  className="col-span-2 px-2 py-1.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {bnr.rates.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-sm font-bold tabular-nums text-[var(--accent)]">
                = {convertedRon.toFixed(2)} RON
              </p>
            </div>

            <p className="mt-3 pt-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] tabular-nums">
              Curs oficial BNR ({bnr.publishingDate}) · actualizat la {bnr.updatedAtHHMM}
            </p>
          </div>
        )}
      </section>
      )}

      {/* 3. Prețul Aurului (60s auto-refresh) */}
      {!compactHome && (
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-[var(--accent)]" /> Prețul aurului
          </h2>
          <Link
            href="/pret-aur"
            className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            Evoluție <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {!gold ? (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-6 bg-[var(--bg-elevated)] w-full" />
            <div className="h-6 bg-[var(--bg-elevated)] w-4/5" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">24K / g</p>
                <p className="text-sm font-bold tabular-nums text-[var(--accent)] mt-0.5">
                  {gold.gram24kRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON</p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">22K / g</p>
                <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                  {gold.gram22kRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON</p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">18K / g</p>
                <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                  {gold.gram18kRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
              <span>Uncie troy (XAU/USD)</span>
              <span className="font-semibold text-[var(--text-primary)]">
                ${gold.ounceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <p className="text-[11px] leading-snug text-[var(--text-muted)]">
              {gold.disclaimer}. Actualizat la {gold.updatedAtHHMM}.
            </p>
          </div>
        )}
      </section>
      )}

      {!compactHome && <FuelWidget />}

      {/* 4. Sport: Liga 1 & Tenis (Universitatea Craiova evidențiată) */}
      {showSport && (
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[var(--accent)]" /> Sport · Liga 1 & Tenis
            </h2>
            <Link
              href="/categorie/sport"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Știri Sport
            </Link>
          </div>

          {!sport ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-8 bg-[var(--bg-elevated)]" />
              <div className="h-8 bg-[var(--bg-elevated)]" />
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="space-y-2">
                {sport.matches.map((m) => (
                  <li
                    key={m.id}
                    className={`p-2.5 border text-xs ${
                      m.isCraiova
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
                      <span>{m.competition}</span>
                      <span>{m.dateLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                      <span className="truncate">
                        {m.homeTeam} – {m.awayTeam}
                      </span>
                      <span className="tabular-nums text-[var(--accent)] shrink-0">
                        {m.score}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Clasament Liga 1 (Top 6)
                </p>
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="text-[var(--text-muted)] border-b border-[var(--border-hairline)] text-left">
                      <th className="py-1 font-medium">#</th>
                      <th className="py-1 font-medium">Echipă</th>
                      <th className="py-1 font-medium text-right">M</th>
                      <th className="py-1 font-medium text-right">Pct</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {sport.standings.map((row) => (
                      <tr
                        key={row.team}
                        className={
                          row.isCraiova
                            ? 'text-[var(--accent)] font-bold'
                            : 'text-[var(--text-secondary)]'
                        }
                      >
                        <td className="py-1.5 pr-2">{row.pos}</td>
                        <td className="py-1.5 truncate max-w-[140px]">{row.team}</td>
                        <td className="py-1.5 text-right">{row.played}</td>
                        <td className="py-1.5 text-right font-semibold">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. Cele mai citite (Top 5 all-time) */}
      {!compactHome && (
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[var(--accent)]" /> Cele mai citite
          </h2>
        </div>
        <ol className="space-y-3.5">
          {mostRead.slice(0, 5).map((art, index) => (
            <li key={art.slug} className="flex items-start gap-3">
              <span className="font-editorial text-xl font-bold tabular-nums text-[var(--accent)] leading-none mt-0.5 w-5 shrink-0">
                {index + 1}
              </span>
              <div className="min-w-0">
                <Link
                  href={`/articol/${art.slug}`}
                  className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors leading-snug line-clamp-2 block"
                >
                  {art.title}
                </Link>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  {art.category}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      )}
    </aside>
  );
}

export function HomeUtilitiesBar({
  initialFuel = null,
}: {
  initialFuel?: FuelPricesPayload | null;
}) {
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [bnr, setBnr] = useState<BnrPayload | null>(null);
  const [gold, setGold] = useState<GoldPayload | null>(null);
  const [convAmount, setConvAmount] = useState('100');
  const [convCurrency, setConvCurrency] = useState<'EUR' | 'USD' | 'GBP' | 'CHF' | 'HUF' | 'PLN'>('EUR');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      fetch('/api/widgets/weather')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: WeatherPayload | null) => {
          if (active && d) setWeather(d);
        })
        .catch(() => {});
      fetch('/api/widgets/bnr')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: BnrPayload | null) => {
          if (active && d) setBnr(d);
        })
        .catch(() => {});
      fetch('/api/widgets/gold')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: GoldPayload | null) => {
          if (active && d) setGold(d);
        })
        .catch(() => {});
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const selectedRate = bnr?.rates.find((r) => r.code === convCurrency);
  const numericAmount = parseFloat(convAmount.replace(',', '.')) || 0;
  const convertedRon = selectedRate
    ? (numericAmount * selectedRate.rate) / selectedRate.multiplier
    : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
      {/* 1. Vremea în Dolj */}
      <section className="uo-hard-box p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              Vremea Craiova
            </h3>
            <Link href="/vreme/craiova" className="text-xs font-bold text-[var(--accent)] hover:underline inline-flex items-center gap-0.5">
              5 zile <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!weather ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-8 bg-[var(--bg-elevated)] w-2/3" />
              <div className="h-4 bg-[var(--bg-elevated)] w-full" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="font-display text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                    {weather.current.tempC}°C
                  </span>
                  <p className="text-xs text-[var(--text-secondary)]">{weather.current.condition}</p>
                </div>
                <WeatherIcon icon={weather.current.icon} className="w-8 h-8 text-[var(--accent)]" />
              </div>
              <ul className="space-y-1.5 text-xs border-t border-[var(--border-muted)] pt-2.5">
                {weather.forecast.slice(0, 4).map((day) => (
                  <li key={day.date} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)] w-16 truncate">{day.dayName}</span>
                    <span className="text-[var(--text-muted)] truncate flex-1">{day.condition}</span>
                    <span className="tabular-nums font-bold text-[var(--text-primary)]">
                      {day.tempMin}°/{day.tempMax}°
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <p className="mt-3 pt-2 border-t border-[var(--border-muted)] text-[11px] text-[var(--text-muted)]">
          Vânt {weather?.current.windKmh ?? '—'} km/h · Umiditate {weather?.current.humidityPct ?? '—'}%
        </p>
      </section>

      {/* 2. Curs Valutar BNR */}
      <section className="uo-hard-box p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              Curs BNR Azi
            </h3>
            <Link href="/curs-valutar" className="text-xs font-bold text-[var(--accent)] hover:underline inline-flex items-center gap-0.5">
              Istoric <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!bnr ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-5 bg-[var(--bg-elevated)] w-full" />
              <div className="h-5 bg-[var(--bg-elevated)] w-full" />
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-muted)] text-xs">
              {bnr.rates.slice(0, 4).map((item) => (
                <li key={item.code} className="py-1.5 flex items-center justify-between gap-2 tabular-nums">
                  <span className="font-bold text-[var(--text-primary)]">
                    {item.multiplier > 1 ? `${item.multiplier} ` : ''}{item.code}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">{item.rate.toFixed(4)} RON</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {bnr && (
          <div className="mt-3 pt-2.5 border-t border-[var(--border-muted)] space-y-1.5">
            <div className="grid grid-cols-5 gap-1.5">
              <input
                type="number"
                min="0"
                step="any"
                value={convAmount}
                onChange={(e) => setConvAmount(e.target.value)}
                aria-label="Sumă valută"
                className="col-span-3 px-2 py-1 text-xs tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              />
              <select
                value={convCurrency}
                onChange={(e) => setConvCurrency(e.target.value as typeof convCurrency)}
                aria-label="Monedă"
                className="col-span-2 px-1.5 py-1 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                {bnr.rates.map((r) => (
                  <option key={r.code} value={r.code}>{r.code}</option>
                ))}
              </select>
            </div>
            <p className="text-xs font-extrabold tabular-nums text-[var(--accent)]">
              = {convertedRon.toFixed(2)} RON
            </p>
          </div>
        )}
      </section>

      {/* 3. Prețul Aurului */}
      <section className="uo-hard-box p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)] inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-[var(--accent)]" /> Prețul Aurului
            </h3>
            <Link href="/pret-aur" className="text-xs font-bold text-[var(--accent)] hover:underline inline-flex items-center gap-0.5">
              Evoluție <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!gold ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-12 bg-[var(--bg-elevated)] w-full" />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2">
                  <p className="text-[10px] font-bold text-[var(--text-muted)]">24K / g</p>
                  <p className="text-sm font-extrabold tabular-nums text-[var(--accent)] mt-0.5">
                    {gold.gram24kRon.toFixed(2)}
                  </p>
                </div>
                <div className="border border-[var(--border-muted)] bg-[var(--bg-canvas)] p-2">
                  <p className="text-[10px] font-bold text-[var(--text-muted)]">22K / g</p>
                  <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                    {gold.gram22kRon.toFixed(2)}
                  </p>
                </div>
                <div className="border border-[var(--border-muted)] bg-[var(--bg-canvas)] p-2">
                  <p className="text-[10px] font-bold text-[var(--text-muted)]">18K / g</p>
                  <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                    {gold.gram18kRon.toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-[var(--text-muted)]">Uncie (XAU/USD)</span>
                <span className="font-bold text-[var(--text-primary)]">
                  ${gold.ounceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}
        </div>
        <p className="mt-3 pt-2 border-t border-[var(--border-muted)] text-[11px] text-[var(--text-muted)]">
          Preț orientativ spot · actualizat la {gold?.updatedAtHHMM ?? '—'}
        </p>
      </section>

      {/* 4. Carburanți Craiova */}
      <div className="flex flex-col [&>section]:flex-1 [&>section]:uo-hard-box">
        <FuelWidget initialFuel={initialFuel} />
      </div>
    </div>
  );
}
