import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { BnrConverterCard } from '@/components/BnrConverterCard';
import { getBnrRates } from '@/src/lib/externalData';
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

export const revalidate = 1800;

export async function generateMetadata(): Promise<Metadata> {
  const [page, settings] = await Promise.all([
    getPageBySlug('curs-valutar'),
    getSiteSettings(),
  ]);
  const canonical = buildCanonicalUrl('/curs-valutar', settings.siteUrl);
  const title = buildSeoTitle(page?.metaTitle || 'Curs valutar BNR azi: EUR, USD, GBP, CHF');
  const description = buildMetaDescription(
    page?.metaDescription,
    '',
    'Consultă cursul valutar oficial BNR de azi pentru Euro, Dolar, Liră sterlină și Franc elvețian, convertor instant în RON și evoluția pe ultimele 30 de zile.'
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

export default async function CursValutarPage() {
  const [bnr, editorialPage, allArticles, settings] = await Promise.all([
    getBnrRates(),
    getPageBySlug('curs-valutar'),
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonical = buildCanonicalUrl('/curs-valutar', settings.siteUrl);

  // dateModified reflects real BNR publishing date or editorial text update
  const dateModified =
    editorialPage && editorialPage.updatedAt > bnr.publishingDate
      ? editorialPage.updatedAt
      : `${bnr.publishingDate}T13:00:00.000Z`;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Acasă', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Curs valutar BNR', item: canonical },
    ],
  };

  const webPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: editorialPage?.title || 'Curs valutar BNR azi și evoluție pe 30 de zile',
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
            <span className="text-[var(--accent)] font-semibold">Curs valutar BNR</span>
          </nav>

          <header className="pb-5 border-b border-[var(--border-hairline)]">
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-2">
              {editorialPage?.title || 'Curs valutar BNR azi și evoluție pe 30 de zile'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Curs oficial publicat de BNR pentru data de <strong>{bnr.publishingDate}</strong> · actualizat la {bnr.updatedAtHHMM}
            </p>
          </header>

          {/* Current BNR Rates Grid */}
          <section aria-label="Cotații oficiale BNR azi">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {bnr.rates.map((item) => (
                <div
                  key={item.code}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {item.multiplier > 1 ? `${item.multiplier} ` : ''}
                      {item.code}
                    </span>
                    <span
                      className={`inline-flex items-center text-xs tabular-nums ${
                        item.direction === 'up'
                          ? 'text-[var(--success)]'
                          : item.direction === 'down'
                          ? 'text-[var(--danger)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {item.direction === 'up' ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : item.direction === 'down' ? (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                      {item.delta > 0 ? '+' : ''}
                      {item.delta.toFixed(4)}
                    </span>
                  </div>
                  <p className="text-2xl font-bold tabular-nums text-[var(--accent)]">
                    {item.rate.toFixed(4)}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">{item.label} (RON)</p>
                </div>
              ))}
            </div>
          </section>

          <BnrConverterCard rates={bnr.rates} />

          {/* Editable Editorial Explanation */}
          {editorialPage?.body && (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-3">
                Despre cursul de referință BNR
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
              Evoluție curs BNR pe ultimele 30 de zile
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums text-left">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 pr-4">Dată</th>
                    <th className="py-2.5 pr-4">EUR (RON)</th>
                    <th className="py-2.5 pr-4">USD (RON)</th>
                    <th className="py-2.5 pr-4">GBP (RON)</th>
                    <th className="py-2.5">CHF (RON)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--text-secondary)]">
                  {bnr.history30d.map((row) => (
                    <tr key={row.date} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">
                        {row.date}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-[var(--accent)]">
                        {row.EUR.toFixed(4)}
                      </td>
                      <td className="py-2 pr-4">{row.USD.toFixed(4)}</td>
                      <td className="py-2 pr-4">{row.GBP.toFixed(4)}</td>
                      <td className="py-2">{row.CHF.toFixed(4)}</td>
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
