import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import {
  ArticleArchiveClient,
  type ArchiveArticleItem,
} from '@/components/ArticleArchiveClient';
import { getCategories, getPublishedArticles } from '@/src/lib/content';
import {
  buildCanonicalUrl,
  estimateReadingMinutes,
  formatRomanianDate,
  normalizeAuthorName,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Arhivă completă articole — Știri Craiova și Dolj',
  description:
    'Caută și filtrează întreaga arhivă editorială Dolj24 după titlu, conținut, etichete, categorie, perioadă și popularitate.',
  alternates: {
    canonical: buildCanonicalUrl('/arhiva'),
  },
};

export default async function ArhivaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const initialQuery = (sp.q || '').trim().slice(0, 120);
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
        initialQuery={initialQuery}
        headingTitle="Arhivă Articole Dolj24"
      />
    </SiteShell>
  );
}
