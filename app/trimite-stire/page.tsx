import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { ReporterTipForm } from '@/components/ReporterTipForm';
import { getMostReadArticles, getPublishedArticles, getSiteSettings } from '@/src/lib/content';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl('/trimite-stire', settings.siteUrl);
  return {
    title: { absolute: 'Trimite o știre · Fii Reporter | Dolj24' },
    description:
      'Ai surprins un eveniment, un accident sau o problemă în Craiova sau județul Dolj? Trimite fotografii și informații redacției Dolj24 direct de pe telefon.',
    alternates: { canonical },
  };
}

export default async function TrimiteStirePage() {
  const articles = await getPublishedArticles();
  const mostRead = getMostReadArticles(articles);

  return (
    <SiteShell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <header className="border-b border-[var(--border-hairline)] pb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1">
              Fii Reporter Dolj24
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Trimite o știre redacției
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)]">
              Ai fotografii de la un eveniment din Craiova sau din comunele județului Dolj? Trimite-le aici — poți rămâne complet anonim, iar redacția verifică și publică rapid.
            </p>
          </header>

          <ReporterTipForm />
        </div>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
