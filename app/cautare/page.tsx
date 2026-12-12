import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { getMostReadArticles, getPublishedArticles } from '@/src/lib/content';
import { estimateReadingMinutes, formatRomanianDate } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Căutare articole',
  description: 'Rezultatele căutării interne în arhiva editorială Dolj24.',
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
  const allArticles = await getPublishedArticles();
  const mostRead = getMostReadArticles(allArticles);

  const normalized = query.toLowerCase();
  const results = normalized
    ? allArticles.filter((a) => {
        const hay = `${a.title} ${a.excerpt} ${a.tags.join(' ')} ${a.category}`.toLowerCase();
        return hay.includes(normalized);
      })
    : [];

  return (
    <SiteShell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <header className="pb-5 mb-6 border-b border-[var(--border-hairline)]">
            <h1 className="font-editorial text-3xl font-bold text-[var(--text-primary)] mb-2">
              {query ? `Rezultate pentru „${query}”` : 'Căutare articole'}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {query
                ? `${results.length} ${results.length === 1 ? 'articol găsit' : 'articole găsite'} în titluri, rezumate și etichete.`
                : 'Folosește caseta de căutare pentru a găsi articole din Craiova și județul Dolj.'}
            </p>
          </header>

          {query && results.length === 0 ? (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm text-[var(--text-secondary)] mb-4">
                Nu am găsit niciun articol care să conțină „{query}”.
              </p>
              <Link
                href="/"
                className="inline-block px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Înapoi la prima pagină
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {results.map((art) => (
                <li
                  key={art.slug}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                >
                  <p className="text-xs text-[var(--text-muted)] mb-1.5">
                    <Link
                      href={`/categorie/${art.categorySlug}`}
                      className="text-[var(--accent)] font-semibold hover:underline"
                    >
                      {art.category}
                    </Link>
                    {' · '}
                    <time dateTime={art.publishedAt}>{formatRomanianDate(art.publishedAt)}</time>
                    {' · '}
                    <span>{art.authorName || 'Enache Silviu'}</span>
                  </p>
                  <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] mb-2 hover:text-[var(--accent)] transition-colors">
                    <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{art.excerpt}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
