import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import {
  ArticleArchiveClient,
  type ArchiveArticleItem,
} from '@/components/ArticleArchiveClient';
import { getCategories, getPublishedArticles } from '@/src/lib/content';
import {
  estimateReadingMinutes,
  formatRomanianDate,
  normalizeAuthorName,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Căutare & Arhivă articole',
  description: 'Căutare instant și filtrare avansată în arhiva editorială Dolj24.',
  robots: {
    index: false,
    follow: true,
  },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q || '').trim().slice(0, 120);
  const [articles, categories] = await Promise.all([
    getPublishedArticles(),
    getCategories(),
  ]);

  const archiveItems: ArchiveArticleItem[] = articles.map((a) => {
    const plainBody = (a.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return {
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      bodyText: plainBody.slice(0, 1200),
      category: a.category,
      categorySlug: a.categorySlug,
      tags: Array.isArray(a.tags) ? a.tags : [],
      coverImageUrl: a.coverImageUrl,
      coverImageAlt: a.coverImageAlt || a.title,
      authorName: normalizeAuthorName(a.authorName),
      publishedAt: a.publishedAt,
      dateLabel: formatRomanianDate(a.publishedAt),
      readingMinutes: estimateReadingMinutes(plainBody || a.excerpt),
      viewsTotal: Number(a.viewsTotal || 0),
    };
  });

  return (
    <SiteShell>
      <ArticleArchiveClient
        articles={archiveItems}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        initialQuery={query}
        headingTitle={query ? `Căutare: „${query}”` : 'Căutare & Arhivă Articole'}
      />
    </SiteShell>
  );
}
