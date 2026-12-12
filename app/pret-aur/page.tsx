import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Coins } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { getGoldPrice } from '@/src/lib/externalData';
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
  getCanonicalBaseUrl,
  sanitizeEditorialHtml,
} from '@/src/lib/slugify';

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const [page, settings] = await Promise.all([
    getPageBySlug('pret-aur'),
    getSiteSettings(),
  ]);
  const canonical = buildCanonicalUrl('/pret-aur', settings.siteUrl);
  const title = buildSeoTitle(page?.metaTitle || 'Preț aur azi pe gram: 24K, 22K și 18K în RON');
  const description = buildMetaDescription(
    page?.metaDescription,
    '',
    'Vezi prețul orientativ al aurului azi în România pe gram în RON pentru 24K, 22K și 18K, cotația unciei în USD și evoluția pe 30 de zile.'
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
    twitter: { card: 'summary', title, description },
  };
}

export default async function PretAurPage() {
  const [gold, editorialPage, allArticles, settings] = await Promise.all([
    getGoldPrice(),
    getPageBySlug('pret-aur'),
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonical = buildCanonicalUrl('/pret-aur', settings.siteUrl);
  const dateModified = editorialPage?.updatedAt || gold.updatedAtIso;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Acasă', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Preț aur azi', item: canonical },
    ],
  };

  const webPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: editorialPage?.title || 'Preț aur azi pe gram în RON (24K, 22K, 18K)',
    url: canonical,
    dateModified,
    inLanguage: 'ro-RO',
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <nav
            aria-label="Navigare ierarhică"
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"
          >
            <Link href="/" className="hover:text-[var(--accent)]">
              Acasă
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[var(--accent)] font-semibold">Preț aur azi</span>
          </nav>

          <header className="pb-5 border-b border-[var(--border-hairline)]">
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-2">
              {editorialPage?.title || 'Preț aur azi în România pe gram (24K, 22K, 18K)'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {gold.disclaimer} · Curs USD/RON BNR: {gold.usdToRon.toFixed(4)} · actualizat la {gold.updatedAtHHMM}
            </p>
          </header>

          {/* Karat Cards */}
          <section aria-label="Preț orientativ pe gram">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="border border-[var(--accent)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Aur 24K (999‰)
                </p>
                <p className="text-2xl font-bold tabular-nums text-[var(--accent)]">
                  {gold.gram24kRon.toFixed(2)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">RON / gram</p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Aur 22K (916‰)
                </p>
                <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {gold.gram22kRon.toFixed(2)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">RON / gram</p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Aur 18K (750‰)
                </p>
                <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {gold.gram18kRon.toFixed(2)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">RON / gram</p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1 inline-flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-[var(--accent)]" /> Uncie XAU
                </p>
                <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  ${gold.ounceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">USD / 31.1035 g</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Notă: <strong>{gold.disclaimer}</strong>. Prețul real practicat de casele de amanet, bănci sau magazinele de bijuterii din Craiova poate include comisioane de procesare și manoperă.
            </p>
          </section>

          {/* Editable Editorial Text */}
          {editorialPage?.body && (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-3">
                Cum se calculează prețul gramului de aur
              </h2>
              <div
                className="article-prose"
                dangerouslySetInnerHTML={{ __html: sanitizeEditorialHtml(editorialPage.body) }}
              />
            </section>
          )}

          {/* 30-day History Table */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-4">
              Istoric preț aur pe ultimele 30 de zile (orientativ)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums text-left">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 pr-4">Dată</th>
                    <th className="py-2.5 pr-4">24K (RON/g)</th>
                    <th className="py-2.5 pr-4">22K (RON/g)</th>
                    <th className="py-2.5 pr-4">18K (RON/g)</th>
                    <th className="py-2.5">Uncie (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--text-secondary)]">
                  {gold.history30d.map((row) => (
                    <tr key={row.date} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">
                        {row.date}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-[var(--accent)]">
                        {row.gram24k.toFixed(2)}
                      </td>
                      <td className="py-2 pr-4">{row.gram22k.toFixed(2)}</td>
                      <td className="py-2 pr-4">{row.gram18k.toFixed(2)}</td>
                      <td className="py-2">${row.ounceUsd.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
