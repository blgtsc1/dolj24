import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { CraiovaMatchCenter } from '@/components/CraiovaMatchCenter';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { UniversitateaCraiovaLiveWidget } from '@/components/UniversitateaCraiovaLiveWidget';
import { CategoryArticlesLayout } from '@/components/CategoryArticlesLayout';
import {
  getCategoryBySlug,
  getMostReadArticles,
  getPublishedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import {
  buildCanonicalUrl,
  buildMetaDescription,
  buildSeoTitle,
  formatRomanianDate,
  getCanonicalBaseUrl,
  normalizeAuthorName,
  withNewsImageWidth,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 24;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pagina?: string }>;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) {
    return {
      title: 'Categorie negăsită',
      robots: { index: false, follow: false },
    };
  }

  const pageNum = Math.max(1, Number(sp?.pagina || '1') || 1);
  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const baseCanonical = buildCanonicalUrl(`/categorie/${category.slug}`, settings.siteUrl);
  const canonical = pageNum > 1 ? `${baseCanonical}?pagina=${pageNum}` : baseCanonical;
  const baseTitle = category.metaTitle || `Știri ${category.name} Craiova și Dolj`;
  const title = buildSeoTitle(pageNum > 1 ? `${baseTitle} — Pagina ${pageNum}` : baseTitle);
  const description = buildMetaDescription(
    category.metaDescription,
    category.intro,
    `Ultimele articole din categoria ${category.name} pentru Craiova și județul Dolj pe Dolj24.`
  );
  const ogImage = `${baseUrl}/media/dolj-craiova-center.jpg`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      locale: 'ro_RO',
      siteName: 'Dolj24',
      title,
      description,
      url: canonical,
      images: [{ url: ogImage, width: 1280, height: 720, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [category, allArticles, settings] = await Promise.all([
    getCategoryBySlug(slug),
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  if (!category) {
    notFound();
  }

  const rawArticles =
    category.slug === 'ultima-ora'
      ? allArticles
      : allArticles.filter((a) => a.categorySlug === category.slug);

  const totalPages = Math.max(1, Math.ceil(rawArticles.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, Number(sp?.pagina || '1') || 1), totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageSlice = rawArticles.slice(startIndex, startIndex + PAGE_SIZE);

  const articles = pageSlice.map((article, idx) => ({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    category: article.category,
    publishedAt: article.publishedAt,
    formattedDate: formatRomanianDate(article.publishedAt),
    authorName: normalizeAuthorName(article.authorName),
    coverImageUrl: withNewsImageWidth(
      article.coverImageUrl,
      idx === 0 ? 800 : 480,
      idx === 0 ? 500 : 300
    ),
    coverImageAlt: article.coverImageAlt,
    coverImageWidth: idx === 0 ? 800 : 480,
    coverImageHeight: idx === 0 ? 500 : 300,
  }));

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonicalUrl = buildCanonicalUrl(`/categorie/${category.slug}`, settings.siteUrl);
  const pageUrl = currentPage > 1 ? `${canonicalUrl}?pagina=${currentPage}` : canonicalUrl;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Acasă',
        item: `${baseUrl}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: category.name,
        item: canonicalUrl,
      },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Știri ${category.name} — Craiova și Dolj`,
    url: pageUrl,
    inLanguage: 'ro-RO',
    isPartOf: {
      '@type': 'WebSite',
      url: `${baseUrl}/`,
      name: settings.siteName || 'Dolj24',
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: pageSlice.length,
      itemListElement: pageSlice.slice(0, 12).map((art, idx) => ({
        '@type': 'ListItem',
        position: startIndex + idx + 1,
        url: buildCanonicalUrl(`/articol/${art.slug}`, settings.siteUrl),
        name: art.title,
      })),
    },
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />

      <CategoryArticlesLayout
        articles={articles}
        emptyMessage={`Nu există încă articole publicate în categoria ${category.name}.`}
        header={
          <>
            <nav
              aria-label="Navigare ierarhică"
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mb-4"
            >
              <Link href="/" className="hover:text-[var(--accent)]">
                Acasă
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-[var(--accent)] font-semibold">{category.name}</span>
            </nav>

            <header className="pb-6 mb-8 border-b border-[var(--border-hairline)]">
              <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
                {category.name} · Craiova și Dolj
              </h1>
              {category.intro && (
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                  {category.intro}
                </p>
              )}
            </header>

            {category.slug === 'sport' && (
              <div className="mb-6">
                <CraiovaMatchCenter />
              </div>
            )}

            {category.slug === 'sport' && <UniversitateaCraiovaLiveWidget />}
          </>
        }
        sidebar={<SidebarWidgets mostRead={mostRead} showSport />}
      />

      {totalPages > 1 && (
        <nav
          aria-label={`Paginare ${category.name}`}
          className="mt-8 pt-6 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-center gap-2"
        >
          {currentPage > 1 && (
            <Link
              href={
                currentPage === 2
                  ? `/categorie/${category.slug}`
                  : `/categorie/${category.slug}?pagina=${currentPage - 1}`
              }
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] transition-colors"
            >
              ← Pagina anterioară
            </Link>
          )}
          <span className="px-3 py-2 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
            Pagina {currentPage} din {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={`/categorie/${category.slug}?pagina=${currentPage + 1}`}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] transition-colors"
            >
              Pagina următoare →
            </Link>
          )}
        </nav>
      )}
    </SiteShell>
  );
}
