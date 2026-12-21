'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ArticleRecord } from '@/src/data/mock';
import { normalizeAuthorName, withNewsImageWidth } from '@/src/lib/slugify';
import { FreshnessBadge } from './FreshnessBadge';

interface CategoryItem {
  id?: string;
  name: string;
  slug: string;
  visible?: boolean;
}

const PAGE_SIZE = 10;
const RO_SHORT_MONTHS = [
  'ian.',
  'feb.',
  'mar.',
  'apr.',
  'mai',
  'iun.',
  'iul.',
  'aug.',
  'sep.',
  'oct.',
  'nov.',
  'dec.',
] as const;

export type HomeFeedArticleItem = Pick<
  ArticleRecord,
  | 'slug'
  | 'title'
  | 'excerpt'
  | 'category'
  | 'categorySlug'
  | 'coverImageUrl'
  | 'coverImageAlt'
  | 'authorName'
  | 'publishedAt'
>;

function formatRoDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // Deterministic SSR + browser formatting (avoids Node vs browser ICU mismatch -> React #418)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value || '';
  const monthIdx = Number(parts.find((p) => p.type === 'month')?.value || '1') - 1;
  const day = Number(parts.find((p) => p.type === 'day')?.value || '1');
  const monthLabel = RO_SHORT_MONTHS[monthIdx] || '';
  return `${day} ${monthLabel} ${year}`;
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function HomeNewsFeed({
  articles,
  categories,
}: {
  articles: HomeFeedArticleItem[];
  categories: CategoryItem[];
}) {
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const sectionRef = useRef<HTMLElement | null>(null);

  const visibleCategories = useMemo(() => {
    const usedSlugs = new Set(articles.map((a) => a.categorySlug));
    return categories.filter((c) => c.visible !== false && usedSlugs.has(c.slug));
  }, [articles, categories]);

  const filteredArticles = useMemo(() => {
    if (selectedCat === 'all') return articles;
    return articles.filter((a) => a.categorySlug === selectedCat);
  }, [articles, selectedCat]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedArticles = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredArticles.slice(start, start + PAGE_SIZE);
  }, [filteredArticles, safePage]);

  const handleSelectCategory = (slug: string) => {
    setSelectedCat(slug);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    const target = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(target);
    if (sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const pageNumbers = getPageNumbers(safePage, totalPages);

  // Split 60/40 (6 compact horizontal rows left, 4 vertical photo cards right) so all 3 columns end within ~50px of each other
  const leftSplitCount = Math.max(1, Math.round(paginatedArticles.length * 0.6));
  const leftListArticles = paginatedArticles.slice(0, leftSplitCount);
  const rightCardArticles = paginatedArticles.slice(leftSplitCount);

  return (
    <section ref={sectionRef} id="stiri-feed" className="scroll-mt-24 space-y-6">
      {/* Category Filter Strip (Urban Observer sharp tabs) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectCategory('all')}
            className={`px-3 py-1 font-display text-sm font-extrabold uppercase tracking-wider border transition-colors cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }`}
          >
            Toate ({articles.length})
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => handleSelectCategory(cat.slug)}
              className={`px-3 py-1 font-display text-sm font-extrabold uppercase tracking-wider border transition-colors cursor-pointer ${
                selectedCat === cat.slug
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--accent)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
          Pag. {safePage} / {totalPages}
        </span>
      </div>

      {/* Dual Urban Observer Columns: Horizontal List (Left) + Vertical Overlapped Cards (Right) */}
      {paginatedArticles.length === 0 ? (
        <div className="p-8 text-center border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm text-[var(--text-muted)]">
          Nu există articole în această categorie momentan.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 md:gap-0 md:divide-x divide-[var(--border-hairline)]">
          {/* Left 7 cols: Horizontal broadsheet rows with left thumbnails */}
          <div className="md:col-span-7 md:pr-7 divide-y divide-[var(--border-hairline)]">
            {leftListArticles.map((art, idx) => (
              <article
                key={art.slug}
                className={`group flex items-start gap-4 ${idx === 0 ? 'pb-5' : 'py-5'}`}
              >
                <Link
                  href={`/articol/${art.slug}`}
                  className="w-28 sm:w-36 aspect-[4/3] shrink-0 overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-muted)]"
                >
                  <Image
                    src={withNewsImageWidth(art.coverImageUrl, 480, 360)}
                    alt={art.coverImageAlt || art.title}
                    width={480}
                    height={360}
                    sizes="144px"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                      {art.category}
                    </Link>
                    <time dateTime={art.publishedAt}>{formatRoDateTime(art.publishedAt)}</time>
                    <FreshnessBadge publishedAt={art.publishedAt} />
                  </div>
                  <h3 className="font-display text-xl sm:text-[22px] font-extrabold leading-[1.15] text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                    <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                  </h3>
                  <p className="font-slab text-xs sm:text-[13px] text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {art.excerpt}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Right 5 cols: Vertical photo cards with overlapping boxed title */}
          <div className="md:col-span-5 md:pl-7 divide-y divide-[var(--border-hairline)]">
            {rightCardArticles.map((art, idx) => (
              <article
                key={art.slug}
                className={`group ${idx === 0 ? 'pb-6' : 'py-6'}`}
              >
                <Link
                  href={`/articol/${art.slug}`}
                  className="block aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]"
                >
                  <Image
                    src={withNewsImageWidth(art.coverImageUrl, 480, 300)}
                    alt={art.coverImageAlt || art.title}
                    width={480}
                    height={300}
                    sizes="(max-width: 768px) 100vw, 320px"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </Link>
                <div className="-mt-6 relative z-10 px-2.5 text-center">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold">
                    <Link href={`/articol/${art.slug}`} className="uo-boxed-title">
                      {art.title}
                    </Link>
                  </h3>
                </div>
                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                    {art.category}
                  </Link>
                  <span>{normalizeAuthorName(art.authorName)}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Urban Observer Sharp Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Paginare articole"
          className="pt-5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-center gap-1.5"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => handlePageChange(safePage - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 font-display text-sm font-extrabold uppercase border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Anterior
          </button>

          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`e-${idx}`} className="px-2 text-xs text-[var(--text-muted)]">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => handlePageChange(item)}
                aria-current={item === safePage ? 'page' : undefined}
                className={`min-w-9 px-2.5 py-1.5 font-display text-sm font-extrabold border tabular-nums cursor-pointer transition-colors ${
                  item === safePage
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => handlePageChange(safePage + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 font-display text-sm font-extrabold uppercase border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            Următor <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </section>
  );
}
