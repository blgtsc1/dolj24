import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Sun,
  Wind,
} from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { getCraiovaWeather, type WeatherPayload } from '@/src/lib/externalData';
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

function DayIcon({ icon, className }: { icon: WeatherPayload['current']['icon']; className?: string }) {
  switch (icon) {
    case 'sun':
      return <Sun className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'snow':
      return <CloudSnow className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    default:
      return <CloudSun className={className} />;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const [page, settings] = await Promise.all([
    getPageBySlug('vreme-craiova'),
    getSiteSettings(),
  ]);
  const canonical = buildCanonicalUrl('/vreme/craiova', settings.siteUrl);
  const title = buildSeoTitle(page?.metaTitle || 'Vremea în Craiova: prognoză pe 5 zile');
  const description = buildMetaDescription(
    page?.metaDescription,
    '',
    'Prognoza meteo pentru Craiova și județul Dolj pe 5 zile: temperatura curentă, maxime și minime, vânt, umiditate și rezumatul vremii.'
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

export default async function VremeaCraiovaPage() {
  const [weather, editorialPage, allArticles, settings] = await Promise.all([
    getCraiovaWeather(),
    getPageBySlug('vreme-craiova'),
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonical = buildCanonicalUrl('/vreme/craiova', settings.siteUrl);
  const dateModified = editorialPage?.updatedAt || weather.updatedAtIso;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Acasă', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Vremea în Craiova', item: canonical },
    ],
  };

  const webPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: editorialPage?.title || 'Vremea în Craiova: prognoză pe 5 zile',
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
            <span className="text-[var(--accent)] font-semibold">Vremea în Craiova</span>
          </nav>

          <header className="pb-5 border-b border-[var(--border-hairline)]">
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-2">
              {editorialPage?.title || 'Vremea în Craiova: prognoză meteo pe 5 zile'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Craiova, Dolj ({weather.latitude}°N, {weather.longitude}°E) · Sursa Open-Meteo · actualizat la {weather.updatedAtHHMM}
            </p>
          </header>

          {/* Current Conditions */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <DayIcon icon={weather.current.icon} className="w-14 h-14 text-[var(--accent)]" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  Condiții actuale în Craiova
                </p>
                <p className="text-4xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
                  {weather.current.tempC}°C
                </p>
                <p className="text-sm text-[var(--text-secondary)]">{weather.current.condition}</p>
              </div>
            </div>

            <div className="flex sm:flex-col gap-4 sm:gap-2 text-sm text-[var(--text-secondary)] tabular-nums">
              <span className="inline-flex items-center gap-2">
                <Wind className="w-4 h-4 text-[var(--accent)]" /> Vânt: {weather.current.windKmh} km/h
              </span>
              <span className="inline-flex items-center gap-2">
                <Droplets className="w-4 h-4 text-[var(--accent)]" /> Umiditate: {weather.current.humidityPct}%
              </span>
            </div>
          </section>

          {/* Weekly Summary */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-2">
              Rezumatul vremii pentru această săptămână
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {weather.weeklySummary}
            </p>
          </section>

          {/* 5-Day Forecast Cards */}
          <section aria-labelledby="forecast-5d-heading">
            <h2
              id="forecast-5d-heading"
              className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-4"
            >
              Prognoza pe 5 zile în Craiova
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {weather.forecast.map((day) => (
                <div
                  key={day.date}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex sm:flex-col items-center sm:items-start justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-sm text-[var(--text-primary)]">{day.dayName}</p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">{day.date}</p>
                  </div>
                  <DayIcon icon={day.icon} className="w-7 h-7 text-[var(--accent)] my-1" />
                  <div className="text-right sm:text-left">
                    <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {day.tempMin}° / {day.tempMax}°C
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{day.condition}</p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      Ploaie: {day.precipitationChance}% · {day.windMaxKmh} km/h
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Editable Editorial Text */}
          {editorialPage?.body && (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-3">
                Clima din Craiova și județul Dolj
              </h2>
              <div
                className="article-prose"
                dangerouslySetInnerHTML={{ __html: sanitizeEditorialHtml(editorialPage.body) }}
              />
            </section>
          )}
        </div>

        <div className="lg:col-span-4">
          <SidebarWidgets mostRead={mostRead} showSport={false} />
        </div>
      </div>
    </SiteShell>
  );
}
