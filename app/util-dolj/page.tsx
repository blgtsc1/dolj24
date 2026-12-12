import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, Fuel, MapPin, Phone, Pill, ShieldAlert } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import {
  DOLJ_PHARMACIES,
  DOLJ_USEFUL_CONTACTS,
  getCraiovaFuelPrices,
} from '@/src/lib/doljUtilities';
import { getMostReadArticles, getPublishedArticles, getSiteSettings } from '@/src/lib/content';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl('/util-dolj', settings.siteUrl);
  return {
    title: { absolute: 'Farmacii Non-Stop Craiova, Numere Utile Dolj & Carburanți | Dolj24' },
    description:
      'Lista farmaciilor non-stop și cu program extins din Craiova, numerele de urgență și dispecerate din județul Dolj (apă, curent, gaze, poliție locală) și prețul carburanților azi.',
    alternates: { canonical },
  };
}

export default async function UtilDoljPage() {
  const [fuel, articles] = await Promise.all([
    getCraiovaFuelPrices(),
    getPublishedArticles(),
  ]);
  const mostRead = getMostReadArticles(articles);

  return (
    <SiteShell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <header className="border-b border-[var(--border-hairline)] pb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1">
              Ghid Rapid · Craiova & Județul Dolj
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Farmacii Non-Stop, Numere Utile & Carburanți Craiova
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)]">
              Toate telefoanele de urgență și dispecerate din Dolj cu apel direct de pe mobil, farmaciile deschise non-stop în Craiova și prețul carburanților actualizat zilnic.
            </p>
          </header>

          {/* 1. Preț Carburanți azi în Craiova */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Fuel className="w-5 h-5 text-[var(--accent)]" /> Preț carburanți azi în Craiova
              </h2>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {fuel.stationsCount} benzinării · actualizat la {fuel.updatedAtHHMM}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs text-[var(--text-muted)]">Benzină Standard (de la)</p>
                <p className="text-2xl font-bold tabular-nums text-[var(--accent)] mt-1">
                  {fuel.benzinaRon.toFixed(2)} <span className="text-xs font-normal text-[var(--text-muted)]">RON/L</span>
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs text-[var(--text-muted)]">Motorină Standard (de la)</p>
                <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
                  {fuel.motorinaRon.toFixed(2)} <span className="text-xs font-normal text-[var(--text-muted)]">RON/L</span>
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs text-[var(--text-muted)]">GPL Auto (estimat)</p>
                <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
                  {fuel.gplRon.toFixed(2)} <span className="text-xs font-normal text-[var(--text-muted)]">RON/L</span>
                </p>
              </div>
            </div>
          </section>

          {/* 2. Farmacii Non-Stop & Program extins Craiova */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Pill className="w-5 h-5 text-[var(--accent)]" /> Farmacii Non-Stop & Program Extins Craiova
              </h2>
              <span className="text-xs text-[var(--text-muted)]">Apel direct de pe telefon</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {DOLJ_PHARMACIES.map((ph) => (
                <div
                  key={ph.name}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">{ph.name}</h3>
                      {ph.nonStop && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--success)]/15 text-[var(--success)] border border-[var(--success)]/40 shrink-0">
                          24/7
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)] inline-flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                      <span>{ph.address}</span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{ph.schedule}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                    {ph.phone && (
                      <a
                        href={`tel:${ph.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[var(--accent)] text-[var(--accent-contrast)] tabular-nums"
                      >
                        <Phone className="w-3 h-3" /> {ph.phone}
                      </a>
                    )}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ph.name} ${ph.address}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                    >
                      Vezi pe hartă
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Numere Utile & Dispecerate Dolj */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[var(--accent)]" /> Numere Utile & Dispecerate Dolj
              </h2>
              <Link href="/alerte-dolj" className="text-xs font-semibold text-[var(--accent)] hover:underline">
                Vezi întreruperi curent/apă →
              </Link>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {DOLJ_USEFUL_CONTACTS.map((item) => (
                <div
                  key={item.service}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--text-primary)]">{item.service}</p>
                    <p className="text-xs font-medium text-[var(--accent)]">{item.institution}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.note}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {item.phones.map((num) => (
                      <a
                        key={num}
                        href={`tel:${num.replace(/\s+/g, '')}`}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tabular-nums transition-opacity hover:opacity-90 ${
                          item.urgent
                            ? 'bg-red-600 text-white'
                            : 'border border-[var(--accent)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)]'
                        }`}
                      >
                        <Phone className="w-3 h-3" /> {num}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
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
