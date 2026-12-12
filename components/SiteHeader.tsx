'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Camera,
  CloudSun,
  Coins,
  Menu,
  Palette,
  Search,
  X,
} from 'lucide-react';
import { THEME_OPTIONS, useTheme } from './ThemeAndProviders';
import { PushSubscribeButton } from './PushNotificationsManager';
import { PublicVisitsBar } from './PublicVisitsBar';
import type {
  ArticleRecord,
  NavItemRecord,
  SiteSettingsRecord,
  TickerMessageRecord,
} from '@/src/data/mock';

interface SiteHeaderProps {
  settings: SiteSettingsRecord;
  navItems: NavItemRecord[];
  tickerMessages: TickerMessageRecord[];
  searchableArticles: Pick<ArticleRecord, 'slug' | 'title' | 'excerpt' | 'category' | 'tags'>[];
}

export function SiteHeader({
  settings,
  navItems,
  tickerMessages,
  searchableArticles,
}: SiteHeaderProps) {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [todayLabel, setTodayLabel] = useState('');
  const [topWeather, setTopWeather] = useState<{ tempC: number; condition: string } | null>(null);
  const [topGold, setTopGold] = useState<{ gram24kRon: number } | null>(null);

  useEffect(() => {
    const formatted = new Intl.DateTimeFormat('ro-RO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Europe/Bucharest',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
    setTodayLabel(formatted.charAt(0).toUpperCase() + formatted.slice(1));

    // Defer top-bar live widget snippets slightly so primary editorial content paints first
    const timer = window.setTimeout(() => {
      fetch('/api/widgets/weather')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.current) setTopWeather({ tempC: d.current.tempC, condition: d.current.condition });
        })
        .catch(() => {});

      fetch('/api/widgets/gold')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (typeof d?.gram24kRon === 'number') setTopGold({ gram24kRon: d.gram24kRon });
        })
        .catch(() => {});
    }, 250);

    return () => window.clearTimeout(timer);
  }, []);

  const instantMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return searchableArticles
      .filter((a) => {
        const hay = `${a.title} ${a.excerpt} ${a.tags.join(' ')} ${a.category}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 5);
  }, [searchQuery, searchableArticles]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchFocused(false);
    setMobileMenuOpen(false);
    router.push(`/cautare?q=${encodeURIComponent(q)}`);
  };

  const activeTicker = tickerMessages.filter((t) => t.active);

  return (
    <header className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
      {/* Top Utility Bar */}
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-4 min-w-0">
            <time className="truncate font-medium text-[var(--text-primary)]">
              {todayLabel || 'Craiova, Dolj'}
            </time>
            <Link
              href="/vreme/craiova"
              className="hidden sm:inline-flex items-center gap-1.5 hover:text-[var(--accent)] transition-colors whitespace-nowrap tabular-nums"
            >
              <CloudSun className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                Craiova:{' '}
                {topWeather ? `${topWeather.tempC}°C · ${topWeather.condition}` : 'Vremea'}
              </span>
            </Link>
            <Link
              href="/pret-aur"
              className="hidden md:inline-flex items-center gap-1.5 hover:text-[var(--accent)] transition-colors whitespace-nowrap tabular-nums"
            >
              <Coins className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                Aur 24K: {topGold ? `${topGold.gram24kRon.toFixed(2)} RON/g` : 'Preț azi'}
              </span>
            </Link>
            <PublicVisitsBar compact />
          </div>

          {/* Push Notifications Toggle & 4 Dark Theme Selector */}
          <div className="flex items-center gap-2 shrink-0">
            <PushSubscribeButton pushEnabled={settings.pushEnabled !== false} />
            <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Selector temă vizuală">
              <Palette className="w-3.5 h-3.5 text-[var(--text-muted)] hidden sm:block" />
              <div className="flex items-center gap-1">
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      aria-pressed={active}
                      title={`Tema ${opt.label}`}
                      className={`px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 border ${
                        active
                          ? 'border-[var(--accent)] text-[var(--text-primary)] bg-[var(--bg-elevated)]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="hidden lg:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Masthead */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-baseline gap-3 shrink-0 group">
          <span className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {settings.siteName}
          </span>
          <span className="hidden xl:inline text-xs text-[var(--text-muted)] border-l border-[var(--border-hairline)] pl-3">
            {settings.tagline}
          </span>
        </Link>

        {/* Search Box */}
        <div className="relative flex-1 max-w-sm hidden md:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Caută știri, localități, etichete..."
              aria-label="Caută articole"
              className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </form>

          {searchFocused && instantMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-50 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-2xl divide-y divide-[var(--border-hairline)]">
              {instantMatches.map((art) => (
                <Link
                  key={art.slug}
                  href={`/articol/${art.slug}`}
                  className="block px-3.5 py-2.5 hover:bg-[var(--bg-surface)] transition-colors"
                >
                  <p className="text-xs font-medium text-[var(--accent)] mb-0.5">{art.category}</p>
                  <p className="text-sm text-[var(--text-primary)] line-clamp-1">{art.title}</p>
                </Link>
              ))}
              <Link
                href={`/cautare?q=${encodeURIComponent(searchQuery.trim())}`}
                className="block px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--bg-surface)]"
              >
                Vezi toate rezultatele pentru „{searchQuery.trim()}” →
              </Link>
            </div>
          )}
        </div>

        <Link
          href="/trimite-stire"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity shrink-0 whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Trimite o știre</span>
          <span className="sm:hidden">Fii Reporter</span>
        </Link>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          aria-label="Meniu principal"
          className="md:hidden p-2 border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Main Navigation */}
      <nav
        aria-label="Navigație principală"
        className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] hidden md:block"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto">
          <ul className="flex items-center gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.id} className="shrink-0">
                  <Link
                    href={item.href}
                    className={`block px-3 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                      active
                        ? 'border-[var(--accent)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hairline)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-4 text-xs font-medium text-[var(--text-muted)] shrink-0">
            <Link href="/curs-valutar" className="hover:text-[var(--accent)] whitespace-nowrap">
              Curs BNR
            </Link>
            <Link href="/pret-aur" className="hover:text-[var(--accent)] whitespace-nowrap">
              Preț Aur
            </Link>
            <Link href="/vreme/craiova" className="hover:text-[var(--accent)] whitespace-nowrap">
              Vremea Craiova
            </Link>
            <Link href="/alerte-dolj" className="hover:text-[var(--accent)] whitespace-nowrap">
              Alerte Dolj
            </Link>
            <Link href="/util-dolj" className="hover:text-[var(--accent)] whitespace-nowrap">
              Utile & Farmacii
            </Link>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Caută știri în Dolj..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </form>
          <ul className="grid grid-cols-2 gap-1.5">
            {navItems.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs font-semibold text-[var(--accent)]">
            <Link href="/curs-valutar" onClick={() => setMobileMenuOpen(false)}>
              Curs Valutar BNR
            </Link>
            <Link href="/pret-aur" onClick={() => setMobileMenuOpen(false)}>
              Preț Aur Azi
            </Link>
            <Link href="/vreme/craiova" onClick={() => setMobileMenuOpen(false)}>
              Vremea Craiova
            </Link>
            <Link href="/alerte-dolj" onClick={() => setMobileMenuOpen(false)}>
              Alerte Dolj
            </Link>
            <Link href="/util-dolj" onClick={() => setMobileMenuOpen(false)}>
              Farmacii & Numere Utile
            </Link>
            <Link href="/trimite-stire" onClick={() => setMobileMenuOpen(false)}>
              Trimite o știre
            </Link>
          </div>
        </div>
      )}

      {/* Breaking News Ticker (transform-only, pauses on hover) */}
      {activeTicker.length > 0 && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-10 flex items-center gap-3 overflow-hidden">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] whitespace-nowrap">
              Ultima oră
            </span>
            <div className="ticker-container flex-1 overflow-hidden relative">
              <div className="ticker-track">
                {[...activeTicker, ...activeTicker].map((item, idx) => (
                  <div key={`${item.id}-${idx}`} className="flex items-center shrink-0 pr-8">
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="text-xs sm:text-sm text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                      >
                        {item.text}
                      </Link>
                    ) : (
                      <span className="text-xs sm:text-sm text-[var(--text-secondary)] whitespace-nowrap">
                        {item.text}
                      </span>
                    )}
                    <span className="ml-8 text-[var(--border-hairline)]" aria-hidden="true">
                      /
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
