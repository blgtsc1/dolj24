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
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) {
    return {
      title: 'Categorie negăsită',
      robots: { index: false, follow: false },
    };
  }

  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl(`/categorie/${category.slug}`, settings.siteUrl);
  const title = buildSeoTitle(category.metaTitle || `Știri ${category.name} Craiova și Dolj`);
  const description = buildMetaDescription(
    category.metaDescription,
    category.intro,
    `Ultimele articole din categoria ${category.name} pentru Craiova și județul Dolj pe Dolj24.`
  );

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
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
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

  const articles = rawArticles.map((article) => ({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    category: article.category,
    publishedAt: article.publishedAt,
    formattedDate: formatRomanianDate(article.publishedAt),
    authorName: article.authorName,
    coverImageUrl: article.coverImageUrl,
    coverImageAlt: article.coverImageAlt,
    coverImageWidth: article.coverImageWidth,
    coverImageHeight: article.coverImageHeight,
  }));

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonicalUrl = buildCanonicalUrl(`/categorie/${category.slug}`, settings.siteUrl);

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

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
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
    </SiteShell>
  );
}
