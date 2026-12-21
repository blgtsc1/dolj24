'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { slugifyRo, withNewsImageWidth } from '@/src/lib/slugify';

export interface ArchiveArticleItem {
  slug: string;
  title: string;
  excerpt: string;
  bodyText: string;
  category: string;
  categorySlug: string;
  tags: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  authorName: string;
  publishedAt: string;
  dateLabel: string;
  readingMinutes: number;
  viewsTotal: number;
}

interface ArchiveCategoryItem {
  slug: string;
  name: string;
}

type PeriodFilter = 'all' | 'today' | 'week' | 'month';
type SortMode = 'newest' | 'most_read';

const PAGE_SIZE = 12;

export function ArticleArchiveClient({
  articles,
  categories,
  initialQuery = '',
  headingTitle = 'Arhivă Articole Dolj24',
}: {
  articles: ArchiveArticleItem[];
  categories: ArchiveCategoryItem[];
  initialQuery?: string;
  headingTitle?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [categorySlug, setCategorySlug] = useState('');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const qNorm = query.trim() ? slugifyRo(query.trim()).replace(/-/g, ' ') : '';
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const list = articles.filter((art) => {
      if (categorySlug && art.categorySlug !== categorySlug) return false;

      if (period !== 'all') {
        const pubMs = new Date(art.publishedAt).getTime();
        if (!Number.isFinite(pubMs)) return false;
        if (period === 'today' && pubMs < startOfToday.getTime()) return false;
        if (period === 'week' && nowMs - pubMs > 7 * 24 * 3600_000) return false;
        if (period === 'month' && nowMs - pubMs > 30 * 24 * 3600_000) return false;
      }

      if (qNorm) {
        const hay = slugifyRo(
          `${art.title} ${art.excerpt} ${art.bodyText} ${art.tags.join(' ')} ${art.category} ${art.authorName}`
        ).replace(/-/g, ' ');
        if (!hay.includes(qNorm)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'most_read') {
        if (b.viewsTotal !== a.viewsTotal) return b.viewsTotal - a.viewsTotal;
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [articles, query, categorySlug, period, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleFilterChange = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const resetAll = () => {
    setQuery('');
    setCategorySlug('');
    setPeriod('all');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="uo-striped-band">
        <h1 className="uo-striped-plaque text-[var(--text-primary)]">{headingTitle}</h1>
      </div>

      {/* Filter & Search Toolbar */}
      <section className="uo-hard-box p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Instant Search */}
          <div className="md:col-span-5 relative">
            <label htmlFor="archive-search" className="sr-only">
              Caută după titlu, conținut sau etichete
            </label>
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="archive-search"
              type="search"
              value={query}
              onChange={(e) => handleFilterChange(() => setQuery(e.target.value))}
              placeholder="Caută instant după titlu, conținut sau tag-uri..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          {/* Category */}
          <div className="md:col-span-3">
            <select
              aria-label="Filtrează după categorie"
              value={categorySlug}
              onChange={(e) => handleFilterChange(() => setCategorySlug(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              <option value="">Toate categoriile</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Period */}
          <div className="md:col-span-2">
            <select
              aria-label="Filtrează după perioadă"
              value={period}
              onChange={(e) =>
                handleFilterChange(() => setPeriod(e.target.value as PeriodFilter))
              }
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              <option value="all">Toate perioadele</option>
              <option value="today">Azi</option>
              <option value="week">Ultima săptămână</option>
              <option value="month">Ultima lună</option>
            </select>
          </div>

          {/* Sort */}
          <div className="md:col-span-2">
            <select
              aria-label="Sortare articole"
              value={sort}
              onChange={(e) => handleFilterChange(() => setSort(e.target.value as SortMode))}
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              <option value="newest">Cele mai noi</option>
              <option value="most_read">Cele mai citite</option>
            </select>
          </div>
        </div>

        {/* Period Quick Pills + Total Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-muted)] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[var(--accent)] mr-1" />
            {(
              [
                { id: 'all', label: 'Toate' },
                { id: 'today', label: 'Azi' },
                { id: 'week', label: 'Ultima săptămână' },
                { id: 'month', label: 'Ultima lună' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleFilterChange(() => setPeriod(p.id))}
                className={`px-2.5 py-1 font-bold uppercase border cursor-pointer ${
                  period === p.id
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-muted)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-hairline)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)] tabular-nums">{filtered.length}</strong>{' '}
              {filtered.length === 1 ? 'articol găsit' : 'articole găsite'}
            </span>
            {(query || categorySlug || period !== 'all' || sort !== 'newest') && (
              <button
                type="button"
                onClick={resetAll}
                className="font-bold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Resetează
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results List */}
      {pageItems.length === 0 ? (
        <div className="uo-hard-box p-10 text-center space-y-3">
          <p className="font-display text-xl font-bold">Nu am găsit articole care să corespundă filtrelor</p>
          <p className="text-sm text-[var(--text-muted)]">
            Încearcă un alt termen de căutare sau extinde perioada selectată.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Arată toate articolele
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {pageItems.map((art) => (
            <article
              key={art.slug}
              className="uo-hard-box p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start group"
            >
              <Link
                href={`/articol/${art.slug}`}
                className="sm:col-span-4 md:col-span-3 block aspect-[16/10] bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-muted)]"
              >
                <img
                  src={withNewsImageWidth(art.coverImageUrl, 480, 300)}
                  alt={art.coverImageAlt || art.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </Link>

              <div className="sm:col-span-8 md:col-span-9 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                  <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                    {art.category}
                  </Link>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                    <UserIcon className="w-3 h-3 text-[var(--accent)]" /> {art.authorName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {art.dateLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" /> {art.readingMinutes} min citire
                  </span>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                  <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                </h2>

                <p className="font-slab text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                  {art.excerpt}
                </p>

                {art.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {art.tags.slice(0, 5).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleFilterChange(() => setQuery(tag))}
                        className="px-2 py-0.5 text-[11px] border border-[var(--border-muted)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 text-xs font-bold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Înapoi
          </button>
          <span className="px-3 py-2 text-xs font-bold tabular-nums">
            Pagina {safePage} din {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3.5 py-2 text-xs font-bold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            Înainte <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
