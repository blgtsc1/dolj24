import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Droplets, ExternalLink, Flame, Phone, Zap } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { getDoljAlerts } from '@/src/lib/doljUtilities';
import { getMostReadArticles, getPublishedArticles, getSiteSettings } from '@/src/lib/content';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl('/alerte-dolj', settings.siteUrl);
  return {
    title: { absolute: 'Alerte Dolj: Întreruperi curent și apă azi în Craiova | Dolj24' },
    description:
      'Verifică întreruperile programate de curent electric (Distribuție Oltenia), avariile și opririle de apă potabilă (CAO) și termoficare în Craiova și județul Dolj.',
    alternates: { canonical },
  };
}

export default async function AlerteDoljPage() {
  const [alerts, articles] = await Promise.all([
    getDoljAlerts(),
    getPublishedArticles(),
  ]);
  const mostRead = getMostReadArticles(articles);

  return (
    <SiteShell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <header className="border-b border-[var(--border-hairline)] pb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1">
              Servicii Publice · Craiova & Județul Dolj
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Alerte Dolj: Întreruperi curent și apă azi
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)]">
              Situația intervențiilor și întreruperilor programate anunțate de Distribuție Energie Oltenia, Compania de Apă Oltenia și Termo Urban Craiova. Actualizat la {alerts.updatedAtHHMM}.
            </p>
          </header>

          {/* Dispecerate rapide tap-to-call */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <a
              href="tel:0800500000"
              className="flex items-center gap-3 p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors"
            >
              <Zap className="w-5 h-5 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--text-muted)]">Deranjamente Curent</p>
                <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">0800 500 000</p>
              </div>
            </a>
            <a
              href="tel:0251422117"
              className="flex items-center gap-3 p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors"
            >
              <Droplets className="w-5 h-5 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--text-muted)]">Avarii Apă (CAO)</p>
                <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">0251 422 117</p>
              </div>
            </a>
            <a
              href="tel:0251593402"
              className="flex items-center gap-3 p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors"
            >
              <Flame className="w-5 h-5 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--text-muted)]">Termo Urban Craiova</p>
                <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">0251 593 402</p>
              </div>
            </a>
          </div>

          {/* 1. Compania de Apă Oltenia */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Droplets className="w-5 h-5 text-[var(--accent)]" /> Apă potabilă & Canalizare (CAO)
              </h2>
              <a
                href="https://www.apaoltenia.ro/index.php/category/anunturi-si-comunicate/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
              >
                Sursă oficială CAO <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {alerts.water.map((item) => (
                <article key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-1">
                    <span className="font-semibold text-[var(--accent)]">{item.providerLabel}</span>
                    <span>{item.dateLabel}</span>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                  >
                    {item.title}
                  </a>
                  {item.summary && (
                    <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                      {item.summary}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>

          {/* 2. Distribuție Oltenia */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Zap className="w-5 h-5 text-[var(--accent)]" /> Energie Electrică (Distribuție Oltenia · Dolj)
              </h2>
              <a
                href="https://www.distributieoltenia.ro/ro/suport/harta-intreruperi.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
              >
                Harta live întreruperi <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {alerts.power.map((item) => (
                <article key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-1">
                    <span className="font-semibold text-[var(--accent)]">{item.providerLabel}</span>
                    <span>{item.dateLabel}</span>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5"
                  >
                    {item.title} <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.summary}</p>
                </article>
              ))}
            </div>
          </section>

          {/* 3. Termo Urban Craiova */}
          {alerts.termo.length > 0 && (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
                <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[var(--accent)]" /> Termoficare (Termo Urban Craiova)
                </h2>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {alerts.termo.map((item) => (
                  <article key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-xs text-[var(--text-muted)] mb-1">{item.dateLabel}</p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                    >
                      {item.title}
                    </a>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Call to action Fii Reporter + Numere utile */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Ai o avarie neanunțată în cartierul sau comuna ta?
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                Semnalează redacției Dolj24 sau consultă toate numerele de urgență și farmaciile non-stop din Craiova.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/trimite-stire"
                className="px-4 py-2 text-xs font-bold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Semnalează avaria
              </Link>
              <Link
                href="/util-dolj"
                className="px-4 py-2 text-xs font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" /> Numere utile
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
