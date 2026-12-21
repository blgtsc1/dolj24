'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Camera,
  CloudSun,
  Coins,
  Mail,
  Menu,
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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
    }).format(new Date());
    setTodayLabel(formatted.charAt(0).toUpperCase() + formatted.slice(1));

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
    setSearchOpen(false);
    setDrawerOpen(false);
    router.push(`/cautare?q=${encodeURIComponent(q)}`);
  };

  const activeTicker = tickerMessages.filter((t) => t.active);

  return (
    <header className="w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* TIER 1: Utility Top Bar (Urban Observer style) */}
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 min-h-9 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <time className="truncate font-semibold text-[var(--text-primary)]">
              {todayLabel || 'Craiova, Dolj'}
            </time>
            <Link
              href="/vreme/craiova"
              className="hidden sm:inline-flex items-center gap-1 hover:text-[var(--accent)] transition-colors whitespace-nowrap tabular-nums"
            >
              <CloudSun className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                Craiova: {topWeather ? `${topWeather.tempC}°C` : 'Vreme'}
              </span>
            </Link>
            <Link
              href="/pret-aur"
              className="hidden lg:inline-flex items-center gap-1 hover:text-[var(--accent)] transition-colors whitespace-nowrap tabular-nums"
            >
              <Coins className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                Aur 24K: {topGold ? `${topGold.gram24kRon.toFixed(0)} RON/g` : 'Preț azi'}
              </span>
            </Link>
            <div className="hidden xl:block">
              <PublicVisitsBar compact />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-3 uppercase tracking-wider text-[11px] font-bold">
              <Link href="/pagina/despre-noi" className="hover:text-[var(--accent)] transition-colors">
                Despre
              </Link>
              <Link href="/contact" className="hover:text-[var(--accent)] transition-colors">
                Contact
              </Link>
              <Link
                href="/admin"
                prefetch={false}
                rel="nofollow"
                className="px-2 py-0.5 border-x-2 border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                Admin
              </Link>
            </div>

            {/* Compact Theme Switcher (Urban default + Dark themes) */}
            <div
              className="flex items-center gap-1 border-l border-[var(--border-muted)] pl-2.5"
              role="group"
              aria-label="Selector temă vizuală"
            >
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={active}
                    title={`Tema ${opt.label}`}
                    className={`p-1 transition-all cursor-pointer border ${
                      active
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="block w-2.5 h-2.5 rounded-full border border-black/25"
                      style={{ backgroundColor: opt.swatch }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* TIER 2: 3-Column Broadsheet Masthead */}
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-3 items-center gap-3">
        {/* Left: Newsletter / Push */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-label="Meniu principal"
            className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-2 bg-[var(--text-primary)] text-[var(--bg-canvas)] font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>Meniu</span>
          </button>

          <Link
            href="/contact"
            className="hidden md:inline-flex flex-col items-center gap-0.5 text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors group"
          >
            <Mail className="w-5 h-5 stroke-[1.75]" />
            <span className="font-display text-xs font-extrabold uppercase tracking-widest">
              Newsletter
            </span>
          </Link>

          <div className="hidden lg:block">
            <PushSubscribeButton pushEnabled={settings.pushEnabled !== false} />
          </div>
        </div>

        {/* Center: Iconic Inline Broadsheet Wordmark */}
        <div className="text-center">
          <Link href="/" className="inline-block group">
            <span className="font-masthead block text-4xl sm:text-6xl lg:text-[70px] font-black leading-[0.95] text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
              {settings.siteName}
            </span>
            <span className="block font-display text-xs sm:text-[15px] font-bold tracking-wide text-[var(--accent)] mt-1">
              {settings.tagline || 'Știri locale din Craiova și județul Dolj'}
            </span>
          </Link>
        </div>

        {/* Right: Outlined Sharp CTA Button */}
        <div className="flex items-center justify-end gap-2">
          <Link
            href="/trimite-stire"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 border-2 border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] transition-colors whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Trimite o știre</span>
            <span className="sm:hidden">Știre</span>
          </Link>
        </div>
      </div>

      {/* TIER 3: Broadsheet Navigation Strip (1px top, 2px bottom) */}
      <nav
        aria-label="Navigație principală"
        className="border-t border-[var(--border-hairline)] border-b-2 border-b-[var(--border-hairline)] bg-[var(--bg-canvas)]"
      >
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 min-h-12 flex items-center justify-between gap-3">
          {/* Left: Solid Black "TOATE" Drawer Trigger */}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--text-primary)] text-[var(--bg-canvas)] font-display text-sm font-extrabold uppercase tracking-widest hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors shrink-0 cursor-pointer"
          >
            {drawerOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span>Toate</span>
          </button>

          {/* Center: Condensed Bold Uppercase Category & Utility Links (single clean row at 1280px) */}
          <ul className="hidden md:flex items-center justify-center flex-wrap gap-x-4 gap-y-1 py-2">
            {navItems
              .filter((item) => item.href !== '/contact')
              .map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.id} className="shrink-0">
                    <Link
                      href={item.href}
                      className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                        active
                          ? 'text-[var(--accent)] underline decoration-2 underline-offset-4'
                          : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            {!navItems.some((n) => n.href === '/anunturi') && (
              <li className="shrink-0">
                <Link
                  href="/anunturi"
                  className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                    pathname?.startsWith('/anunturi')
                      ? 'text-[var(--accent)] underline decoration-2 underline-offset-4'
                      : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                  }`}
                >
                  Anunțuri
                </Link>
              </li>
            )}
            {!navItems.some((n) => n.href === '/comunitate') && (
              <li className="shrink-0">
                <Link
                  href="/comunitate"
                  className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                    pathname === '/comunitate'
                      ? 'text-[var(--accent)] underline decoration-2 underline-offset-4'
                      : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                  }`}
                >
                  Chat Live
                </Link>
              </li>
            )}
            {!navItems.some((n) => n.href === '/comunitate/forum') && (
              <li className="shrink-0">
                <Link
                  href="/comunitate/forum"
                  className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                    pathname?.startsWith('/comunitate/forum')
                      ? 'text-[var(--accent)] underline decoration-2 underline-offset-4'
                      : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                  }`}
                >
                  Forum
                </Link>
              </li>
            )}
            {!navItems.some((n) => n.href === '/arhiva') && (
              <li className="shrink-0">
                <Link
                  href="/arhiva"
                  className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                    pathname === '/arhiva'
                      ? 'text-[var(--accent)] underline decoration-2 underline-offset-4'
                      : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
                  }`}
                >
                  Arhivă
                </Link>
              </li>
            )}
            <li className="shrink-0 hidden 2xl:block">
              <Link
                href="/curs-valutar"
                className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                  pathname === '/curs-valutar'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
                }`}
              >
                Curs BNR
              </Link>
            </li>
            <li className="shrink-0 hidden 2xl:block">
              <Link
                href="/alerte-dolj"
                className={`font-display text-[15px] xl:text-[16px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                  pathname === '/alerte-dolj'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
                }`}
              >
                Alerte
              </Link>
            </li>
          </ul>

          {/* Mobile horizontal quick links */}
          <div className="flex md:hidden items-center gap-4 overflow-x-auto py-2.5 flex-1">
            {navItems.slice(0, 5).map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap ${
                  pathname === item.href ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/anunturi"
              className={`font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap ${
                pathname?.startsWith('/anunturi') ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
              }`}
            >
              Anunțuri
            </Link>
            <Link
              href="/comunitate"
              className={`font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap ${
                pathname === '/comunitate' ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
              }`}
            >
              Chat
            </Link>
            <Link
              href="/comunitate/forum"
              className={`font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap ${
                pathname?.startsWith('/comunitate/forum') ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
              }`}
            >
              Forum
            </Link>
            <Link
              href="/arhiva"
              className={`font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap ${
                pathname === '/arhiva' ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
              }`}
            >
              Arhivă
            </Link>
          </div>

          {/* Right: Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-expanded={searchOpen}
            aria-label="Caută pe Dolj24"
            className="p-2 text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors shrink-0 cursor-pointer"
          >
            {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5 stroke-[2.2]" />}
          </button>
        </div>

        {/* Expandable Inline Search Bar */}
        {searchOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-3 relative">
              <form onSubmit={handleSearchSubmit} className="flex items-stretch max-w-2xl mx-auto">
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  placeholder="Caută știri, localități din Dolj, etichete..."
                  aria-label="Caută articole"
                  className="flex-1 px-3.5 py-2.5 text-sm font-slab bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-sm font-extrabold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                >
                  Caută
                </button>
              </form>

              {searchFocused && instantMatches.length > 0 && (
                <div className="max-w-2xl mx-auto mt-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-[0_4px_0_var(--border-hairline)] divide-y divide-[var(--border-muted)] relative z-50">
                  {instantMatches.map((art) => (
                    <Link
                      key={art.slug}
                      href={`/articol/${art.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="block px-4 py-2.5 hover:bg-[var(--bg-subtle)] transition-colors"
                    >
                      <span className="uo-cat-tag mr-2">{art.category}</span>
                      <span className="font-display text-base font-bold text-[var(--text-primary)]">
                        {art.title}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Full Categories & Utilities Drawer ("TOATE" + Mobile Menu) */}
        {drawerOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-[0_6px_0_var(--border-hairline)]">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="font-display text-xs font-extrabold uppercase tracking-widest text-[var(--accent)] mb-3">
                  Secțiuni Știri
                </p>
                <ul className="grid grid-cols-2 gap-2">
                  {navItems.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className="block px-3 py-2 border border-[var(--border-muted)] font-display text-base font-bold uppercase text-[var(--text-primary)] hover:border-[var(--border-hairline)] hover:text-[var(--accent)] transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-display text-xs font-extrabold uppercase tracking-widest text-[var(--accent)] mb-3">
                  Utile zilnic în Craiova & Dolj
                </p>
                <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
                  <Link href="/curs-valutar" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Curs BNR azi
                  </Link>
                  <Link href="/pret-aur" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Preț Aur azi
                  </Link>
                  <Link href="/vreme/craiova" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Vremea Craiova
                  </Link>
                  <Link href="/alerte-dolj" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Alerte Dolj
                  </Link>
                  <Link href="/util-dolj" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Farmacii & Utile
                  </Link>
                  <Link href="/anunturi" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-hairline)] font-bold hover:border-[var(--accent)]">
                    Anunțuri Dolj
                  </Link>
                  <Link href="/comunitate" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-hairline)] font-bold hover:border-[var(--accent)]">
                    Chat Live
                  </Link>
                  <Link href="/comunitate/forum" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-hairline)] font-bold hover:border-[var(--accent)]">
                    Forum Discuții
                  </Link>
                  <Link href="/arhiva" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--border-muted)] hover:border-[var(--accent)]">
                    Arhivă Articole
                  </Link>
                  <Link href="/trimite-stire" onClick={() => setDrawerOpen(false)} className="px-3 py-2 border border-[var(--accent)] text-[var(--accent)]">
                    Trimite o știre
                  </Link>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 border-t md:border-t-0 md:border-l border-[var(--border-hairline)] pt-4 md:pt-0 md:pl-6">
                <div>
                  <p className="font-display text-xs font-extrabold uppercase tracking-widest text-[var(--accent)] mb-2">
                    Căutare rapidă
                  </p>
                  <form onSubmit={handleSearchSubmit} className="flex">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Caută în Dolj24..."
                      className="flex-1 px-3 py-2 text-sm bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 bg-[var(--text-primary)] text-[var(--bg-canvas)] font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                    >
                      OK
                    </button>
                  </form>
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <Link href="/pagina/despre-noi" onClick={() => setDrawerOpen(false)} className="hover:text-[var(--accent)]">
                    Despre
                  </Link>
                  <Link href="/contact" onClick={() => setDrawerOpen(false)} className="hover:text-[var(--accent)]">
                    Contact
                  </Link>
                  <Link href="/admin" prefetch={false} rel="nofollow" onClick={() => setDrawerOpen(false)} className="text-[var(--accent)]">
                    Panou Admin
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* TIER 4: Muted #EDEDED Breaking News Ticker Band */}
      {activeTicker.length > 0 && (
        <div className="border-b-2 border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-10 flex items-center gap-3 overflow-hidden">
            <span className="shrink-0 font-display text-xs font-extrabold uppercase tracking-widest px-2.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] whitespace-nowrap">
              Ultima oră
            </span>
            <div className="ticker-container flex-1 overflow-hidden relative">
              <div className="ticker-track">
                {[...activeTicker, ...activeTicker].map((item, idx) => (
                  <div key={`${item.id}-${idx}`} className="flex items-center shrink-0 pr-8">
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                      >
                        {item.text}
                      </Link>
                    ) : (
                      <span className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {item.text}
                      </span>
                    )}
                    <span className="ml-8 text-[var(--accent)] font-bold" aria-hidden="true">
                      |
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
