'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

export interface CategoryArticleCardItem {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  publishedAt: string;
  formattedDate: string;
  authorName?: string;
  coverImageUrl: string;
  coverImageAlt?: string;
  coverImageWidth?: number;
  coverImageHeight?: number;
}

interface Props {
  articles: CategoryArticleCardItem[];
  emptyMessage: string;
  header: React.ReactNode;
  sidebar: React.ReactNode;
}

export function CategoryArticlesLayout({
  articles,
  emptyMessage,
  header,
  sidebar,
}: Props) {
  const [splitCount, setSplitCount] = useState(14);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const recalc = () => {
      if (window.innerWidth < 1024) return;
      const sidebarEl = sidebarRef.current;
      const gridEl = gridRef.current;
      if (!sidebarEl || !gridEl) return;

      const firstCard = gridEl.querySelector('article');
      if (!firstCard) return;

      const sidebarHeight = sidebarEl.getBoundingClientRect().height;
      const headerHeight = headerRef.current?.getBoundingClientRect().height || 0;
      const cardHeight = firstCard.getBoundingClientRect().height;
      if (cardHeight < 100 || sidebarHeight < 100) return;

      const rowStep = cardHeight + 24;
      const available = Math.max(0, sidebarHeight - headerHeight);
      const rows = Math.max(2, Math.ceil((available - 80) / rowStep));
      const nextSplit = rows * 2;

      setSplitCount((prev) => (prev === nextSplit ? prev : nextSplit));
    };

    recalc();
    const timer = window.setTimeout(recalc, 500);

    const observer = new ResizeObserver(recalc);
    if (sidebarRef.current) observer.observe(sidebarRef.current);
    if (headerRef.current) observer.observe(headerRef.current);
    window.addEventListener('resize', recalc);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', recalc);
    };
  }, [articles.length]);

  const topArticles = articles.slice(0, splitCount);
  const restArticles = articles.slice(splitCount);

  const renderCard = (
    article: CategoryArticleCardItem,
    idx: number,
    isFullWidth: boolean
  ) => (
    <article
      key={article.slug}
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden group flex flex-col"
    >
      <Link
        href={`/articol/${article.slug}`}
        className="block aspect-[16/10] bg-[var(--bg-elevated)] overflow-hidden"
      >
        <Image
          src={article.coverImageUrl}
          alt={article.coverImageAlt || article.title}
          width={article.coverImageWidth || 1280}
          height={article.coverImageHeight || 720}
          sizes={
            isFullWidth
              ? '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
              : '(max-width: 640px) 100vw, 400px'
          }
          priority={!isFullWidth && idx === 0}
          loading={!isFullWidth && idx === 0 ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
      </Link>
      <div className="p-5 flex-1 flex flex-col">
        <p className="text-xs text-[var(--text-muted)] mb-2">
          <span className="text-[var(--accent)] font-semibold">{article.category}</span>
          {' · '}
          <time dateTime={article.publishedAt}>{article.formattedDate}</time>
          {' · '}
          <span>{article.authorName || 'Enache Silviu'}</span>
        </p>
        <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)] leading-snug mb-2 group-hover:text-[var(--accent)] transition-colors">
          <Link href={`/articol/${article.slug}`}>{article.title}</Link>
        </h2>
        <p className="text-sm text-[var(--text-secondary)] line-clamp-3">
          {article.excerpt}
        </p>
      </div>
    </article>
  );

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <div ref={headerRef}>{header}</div>

          {articles.length === 0 ? (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              {emptyMessage}
            </div>
          ) : (
            <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {topArticles.map((article, idx) => renderCard(article, idx, false))}
            </div>
          )}
        </div>

        <div ref={sidebarRef} className="lg:col-span-4 lg:sticky lg:top-24">
          {sidebar}
        </div>
      </div>

      {restArticles.length > 0 && (
        <section className="mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restArticles.map((article, idx) => renderCard(article, idx, true))}
          </div>
        </section>
      )}
    </>
  );
}
