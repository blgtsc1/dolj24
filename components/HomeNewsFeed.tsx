'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { ArticleRecord } from '@/src/data/mock';
import { FreshnessBadge } from './FreshnessBadge';

interface CategoryItem {
  id?: string;
  name: string;
  slug: string;
  visible?: boolean;
}

const PAGE_SIZE = 6;

function formatRoDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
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
  articles: ArticleRecord[];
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

  return (
    <section ref={sectionRef} id="stiri-feed" className="scroll-mt-24 space-y-6">
      {/* Header + Filtre Categorii */}
      <div className="flex flex-col gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
            Ultimele știri
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Pagina {safePage} din {totalPages} · {filteredArticles.length} articole
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectCategory('all')}
            className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent)]'
            }`}
          >
            Toate ({articles.length})
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => handleSelectCategory(cat.slug)}
              className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                selectedCat === cat.slug
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grid 2 coloane, 6 articole pe pagină */}
      {paginatedArticles.length === 0 ? (
        <div className="p-8 text-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-muted)]">
          Nu există articole în această categorie momentan.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {paginatedArticles.map((art) => (
            <article
              key={art.slug}
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden group flex flex-col"
            >
              <Link
                href={`/articol/${art.slug}`}
                className="block aspect-[16/10] w-full bg-[var(--bg-elevated)] overflow-hidden"
              >
                <Image
                  src={art.coverImageUrl || '/media/dolj-craiova-center.jpg'}
                  alt={art.coverImageAlt || art.title}
                  width={art.coverImageWidth || 1280}
                  height={art.coverImageHeight || 720}
                  sizes="(max-width: 640px) 100vw, 400px"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </Link>
              <div className="p-4 flex flex-col flex-1">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--text-muted)] mb-2">
                  <Link
                    href={`/categorie/${art.categorySlug}`}
                    className="text-[var(--accent)] font-semibold hover:underline"
                  >
                    {art.category}
                  </Link>
                  <span>·</span>
                  <time
                    dateTime={art.publishedAt}
                    className="inline-flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3" />
                    {formatRoDateTime(art.publishedAt)} <FreshnessBadge publishedAt={art.publishedAt} />
                  </time>
                  <span>·</span>
                  <span className="font-medium text-[var(--text-secondary)]">{art.authorName || 'Enache Silviu'}</span>
                </div>

                <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)] leading-snug mb-2 group-hover:text-[var(--accent)] transition-colors">
                  <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                </h3>

                <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3 mt-auto">
                  {art.excerpt}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Paginare 1, 2, 3, 4 ... */}
      {totalPages > 1 && (
        <nav
          aria-label="Paginare știri"
          className="pt-4 flex flex-wrap items-center justify-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => handlePageChange(safePage - 1)}
            disabled={safePage <= 1}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Înapoi</span>
          </button>

          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span
                key={`el-${idx}`}
                className="px-2 py-2 text-xs text-[var(--text-muted)]"
              >
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => handlePageChange(item)}
                aria-current={item === safePage ? 'page' : undefined}
                className={`min-w-[36px] px-3 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                  item === safePage
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent)]'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => handlePageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <span>Înainte</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </nav>
      )}
    </section>
  );
}
