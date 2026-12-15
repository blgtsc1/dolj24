import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { GdprDeletionForm } from '@/components/GdprDeletionForm';
import {
  getMostReadArticles,
  getPageBySlug,
  getPublishedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import {
  buildCanonicalUrl,
  buildMetaDescription,
  buildSeoTitle,
  formatRomanianDate,
  getCanonicalBaseUrl,
  sanitizeEditorialHtml,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) {
    return {
      title: 'Pagină negăsită',
      robots: { index: false, follow: false },
    };
  }

  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl(`/pagina/${page.slug}`, settings.siteUrl);
  const title = buildSeoTitle(page.metaTitle || page.title);
  const description = buildMetaDescription(page.metaDescription, '', page.body);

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
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function StaticContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [page, allArticles, settings] = await Promise.all([
    getPageBySlug(slug),
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  if (!page) {
    notFound();
  }

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonicalUrl = buildCanonicalUrl(`/pagina/${page.slug}`, settings.siteUrl);
  const safeHtml = sanitizeEditorialHtml(page.body);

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
        name: page.title,
        item: canonicalUrl,
      },
    ],
  };

  const aboutPageJsonLd =
    page.slug === 'despre-noi'
      ? {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: page.title,
          url: canonicalUrl,
          inLanguage: 'ro-RO',
          mainEntity: {
            '@type': 'NewsMediaOrganization',
            '@id': `${baseUrl}/#organization`,
            name: settings.siteName || 'Dolj24',
            url: `${baseUrl}/`,
            publishingPrinciples: `${baseUrl}/pagina/despre-noi`,
            correctionsPolicy: `${baseUrl}/pagina/politica-de-corecturi`,
          },
        }
      : null;

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {aboutPageJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutPageJsonLd) }}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <article className="lg:col-span-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <nav
            aria-label="Navigare ierarhică"
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mb-4"
          >
            <Link href="/" className="hover:text-[var(--accent)]">
              Acasă
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[var(--accent)] font-semibold">{page.title}</span>
          </nav>

          <header className="pb-5 mb-6 border-b border-[var(--border-hairline)]">
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-2">
              {page.title}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Ultima actualizare editorială:{' '}
              <time dateTime={page.updatedAt}>{formatRomanianDate(page.updatedAt)}</time>
            </p>
          </header>

          <div
            className="article-prose"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />

          {page.slug === 'politica-de-confidentialitate' && <GdprDeletionForm />}
        </article>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
