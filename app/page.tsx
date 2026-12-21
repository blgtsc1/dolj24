import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SiteShell } from '@/components/SiteShell';
import { HomeNewsFeed } from '@/components/HomeNewsFeed';
import { CraiovaMatchCenter } from '@/components/CraiovaMatchCenter';
import { HomeUtilitiesBar, SidebarWidgets } from '@/components/SidebarWidgets';
import { MorningBriefingCard } from '@/components/MorningBriefingCard';
import { getMorningBriefing } from '@/src/lib/doljUtilities';
import {
  getCategories,
  getFierbinteArticles,
  getMostReadArticles,
  getPublishedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import {
  buildCanonicalUrl,
  formatRomanianDate,
  getCanonicalBaseUrl,
  normalizeAuthorName,
  withNewsImageWidth,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const canonical = buildCanonicalUrl('/', settings.siteUrl);
  return {
    title: {
      absolute: 'Dolj24 | Știri locale din Craiova și Dolj',
    },
    description:
      'Citește cele mai noi știri din Craiova, Calafat, Băilești și județul Dolj, plus prognoza meteo pe 5 zile, cursul BNR azi și prețul aurului pe gram.',
    alternates: { canonical },
  };
}

function shortRoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export default async function HomePage() {
  const [articles, categories, settings] = await Promise.all([
    getPublishedArticles(),
    getCategories(),
    getSiteSettings(),
  ]);

  const homeFeedArticles = articles.map((a) => ({
    slug: a.slug,
    title: a.title,
    excerpt: a.excerpt,
    category: a.category,
    categorySlug: a.categorySlug,
    coverImageUrl: a.coverImageUrl,
    coverImageAlt: a.coverImageAlt,
    authorName: a.authorName,
    publishedAt: a.publishedAt,
  }));

  const morningBriefing = getMorningBriefing(articles);
  const mostRead = getMostReadArticles(articles);
  const fierbinte = getFierbinteArticles(articles);

  // Urban Observer PRO broadsheet distribution (with graceful fallbacks if fewer articles exist)
  const heroThree = articles.slice(0, 3);
  const secondaryFour = articles.slice(3, 7);
  const spotlightFeature = articles[7] || articles[0] || null;
  const topFiveList = (mostRead.length >= 5 ? mostRead : [...mostRead, ...articles]).slice(0, 5);
  const wireSeven = articles.slice(8, 14).length > 0 ? articles.slice(8, 14) : articles.slice(0, 6);
  const dontMissGrid = articles.slice(16, 20).length >= 2 ? articles.slice(16, 20) : articles.slice(1, 5);
  const dontMissText =
    articles.slice(20, 25).length >= 4
      ? articles.slice(20, 25)
      : [...fierbinte, ...articles.slice(3, 8)].slice(0, 5);

  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': `${baseUrl}/#organization`,
    name: settings.siteName,
    url: `${baseUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}/logo.png`,
      width: 512,
      height: 128,
    },
    publishingPrinciples: `${baseUrl}/pagina/despre-noi`,
    correctionsPolicy: `${baseUrl}/pagina/politica-de-corecturi`,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'editorial',
      email: settings.contactEmail || 'redactia@dolj24.com',
      areaServed: 'RO',
      availableLanguage: ['ro'],
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Str. A.I. Cuza nr. 14',
      addressLocality: 'Craiova',
      addressRegion: 'Dolj',
      addressCountry: 'RO',
    },
    sameAs: (() => {
      const cleaned = [settings.socialFacebook, settings.socialInstagram, settings.socialYoutube]
        .map((u) => String(u || '').trim())
        .filter((u) => u && !/^https?:\/\/(www\.)?(facebook|instagram|youtube)\.com\/?$/i.test(u));
      const base =
        cleaned.length > 0 ? cleaned : ['https://web.facebook.com/profile.php?id=61597470661104&locale=ro_RO'];
      return [
        ...new Set([
          ...base,
          'https://github.com/blgtsc1/dolj24',
          'https://huggingface.co/dolj24',
        ]),
      ];
    })(),
  };

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    name: (settings.siteName || 'Dolj24').trim(),
    alternateName: ['Dolj24.com', 'dolj24.com', 'Dolj 24'],
    url: `${baseUrl}/`,
    inLanguage: 'ro-RO',
    publisher: {
      '@id': `${baseUrl}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/cautare?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />

      <div className="space-y-10">
        <h1 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[var(--text-muted)] text-center pb-2 border-b border-[var(--border-muted)]">
          Dolj24 — Știri locale din Craiova și județul Dolj
        </h1>

        {/* ================================================================
            1. ABOVE-THE-FOLD 3-COLUMN URBAN OBSERVER HERO GRID
           ================================================================ */}
        {heroThree.length > 0 && (
          <section aria-label="Știri principale">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 lg:gap-0 lg:divide-x divide-[var(--border-hairline)]">
              {heroThree.map((art, idx) => (
                <article
                  key={art.slug}
                  className={`group flex flex-col ${
                    idx === 0
                      ? 'lg:pr-6'
                      : idx === 1
                      ? 'lg:px-6'
                      : 'lg:pl-6'
                  }`}
                >
                  <Link
                    href={`/articol/${art.slug}`}
                    className="block aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]"
                  >
                    <Image
                      src={withNewsImageWidth(art.coverImageUrl, 800, 500)}
                      alt={art.coverImageAlt || art.title}
                      width={800}
                      height={500}
                      sizes="(max-width: 1024px) 100vw, 400px"
                      priority={idx === 0}
                      fetchPriority={idx === 0 ? 'high' : 'auto'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </Link>

                  {/* Signature overlapped white multi-line boxed title */}
                  <div className="-mt-7 relative z-10 px-3 text-center">
                    <h2
                      className={
                        idx === 0
                          ? 'font-display text-2xl sm:text-[26px] font-extrabold'
                          : 'font-display text-2xl sm:text-[25px] font-extrabold'
                      }
                    >
                      <Link href={`/articol/${art.slug}`} className="uo-boxed-title">
                        {art.title}
                      </Link>
                    </h2>
                  </div>

                  {/* | CATEGORY | Author */}
                  <div className="mt-3.5 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                    <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                      {art.category}
                    </Link>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {normalizeAuthorName(art.authorName)}
                    </span>
                  </div>

                  {/* Roboto Slab Excerpt */}
                  <p className="mt-3 font-slab text-[14px] text-[var(--text-secondary)] leading-relaxed text-center line-clamp-3">
                    {art.excerpt}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ================================================================
            2. SECONDARY 4-COLUMN COMPACT OVERLAPPED ROW
           ================================================================ */}
        {secondaryFour.length > 0 && (
          <section
            aria-label="Alte știri importante"
            className="pt-8 border-t border-[var(--border-hairline)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-[var(--border-hairline)]">
              {secondaryFour.map((art, idx) => (
                <article
                  key={art.slug}
                  className={`group flex flex-col ${
                    idx === 0
                      ? 'lg:pr-5'
                      : idx === secondaryFour.length - 1
                      ? 'lg:pl-5'
                      : 'lg:px-5'
                  }`}
                >
                  <Link
                    href={`/articol/${art.slug}`}
                    className="block aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]"
                  >
                    <Image
                      src={withNewsImageWidth(art.coverImageUrl, 480, 300)}
                      alt={art.coverImageAlt || art.title}
                      width={480}
                      height={300}
                      sizes="(max-width: 640px) 100vw, 300px"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </Link>
                  <div className="-mt-5 relative z-10 px-2 text-center max-w-[92%] mx-auto">
                    <h3 className="font-display text-lg font-extrabold">
                      <Link href={`/articol/${art.slug}`} className="uo-boxed-title">
                        {art.title}
                      </Link>
                    </h3>
                  </div>
                  <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                      {art.category}
                    </Link>
                    <span className="font-medium text-[var(--text-secondary)]">
                      {normalizeAuthorName(art.authorName)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ================================================================
            3. URBAN OBSERVER BORDERED CTA BANNER + MORNING BRIEFING
           ================================================================ */}
        <section aria-label="Dolj24 comunitate și briefing" className="space-y-6">
          <div className="uo-hard-box p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 items-center gap-6">
            <div className="md:col-span-8 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
              <div className="shrink-0">
                <span className="font-masthead text-4xl sm:text-5xl font-black leading-none text-[var(--text-primary)] block">
                  {settings.siteName}
                </span>
                <span className="block h-[3px] w-20 bg-[var(--accent)] mt-1.5" />
              </div>
              <p className="font-slab text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Ai surprins un eveniment în Craiova sau în județul Dolj? Trimite-ne fotografii și detalii în 30 de secunde sau urmărește alertele locale în timp real.
              </p>
            </div>
            <div className="md:col-span-4 md:border-l md:border-[var(--border-hairline)] md:pl-6 flex flex-wrap sm:flex-nowrap md:flex-col lg:flex-row items-center justify-end gap-2.5">
              <Link
                href="/trimite-stire"
                className="w-full sm:w-auto text-center px-5 py-3 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-sm font-extrabold uppercase tracking-widest hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap"
              >
                Trimite o știre
              </Link>
              <Link
                href="/alerte-dolj"
                className="w-full sm:w-auto text-center px-4 py-3 border-2 border-[var(--border-hairline)] text-[var(--text-primary)] font-display text-sm font-extrabold uppercase tracking-widest hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] transition-colors whitespace-nowrap"
              >
                Alerte Dolj
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <MorningBriefingCard briefing={morningBriefing} />
            <CraiovaMatchCenter compact />
          </div>
        </section>

        {/* ================================================================
            4. 3-COLUMN ASYMMETRIC SPOTLIGHT (TOP 5 | FEATURE | WIRE)
           ================================================================ */}
        <section
          aria-label="Top 5 și prim-plan"
          className="pt-8 border-t-2 border-[var(--border-hairline)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 lg:divide-x divide-[var(--border-hairline)]">
            {/* LEFT (3 cols): Crimson Bar + Top 5 Ranked List with Giant Watermark Numerals */}
            <div className="lg:col-span-3 lg:pr-6">
              <div className="bg-[var(--accent)] text-[var(--accent-contrast)] px-3.5 py-2 mb-4">
                <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wide">
                  Top 5 Citite
                </h2>
              </div>

              <ol className="divide-y divide-[var(--border-hairline)]">
                {topFiveList.map((art, idx) => (
                  <li key={`${art.slug}-${idx}`} className="py-3.5 first:pt-1 relative group">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="font-slab text-[44px] leading-none font-normal text-[var(--numeral-ghost)] select-none shrink-0 w-7 text-center"
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link
                          href={`/categorie/${art.categorySlug}`}
                          className="uo-cat-tag"
                        >
                          {art.category}
                        </Link>
                        <h3 className="font-display text-[18px] font-extrabold leading-tight text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                          <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                        </h3>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* CENTER (6 cols): Oversized Spotlight Feature */}
            <div className="lg:col-span-6 lg:px-6">
              {spotlightFeature && (
                <article className="group">
                  <Link
                    href={`/articol/${spotlightFeature.slug}`}
                    className="block aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]"
                  >
                    <Image
                      src={withNewsImageWidth(spotlightFeature.coverImageUrl, 800, 500)}
                      alt={spotlightFeature.coverImageAlt || spotlightFeature.title}
                      width={800}
                      height={500}
                      sizes="(max-width: 1024px) 100vw, 620px"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  </Link>
                  <div className="-mt-8 relative z-10 px-4 text-center">
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                      <Link href={`/articol/${spotlightFeature.slug}`} className="uo-boxed-title">
                        {spotlightFeature.title}
                      </Link>
                    </h2>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                    <Link
                      href={`/categorie/${spotlightFeature.categorySlug}`}
                      className="uo-cat-tag"
                    >
                      {spotlightFeature.category}
                    </Link>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {normalizeAuthorName(spotlightFeature.authorName)}
                    </span>
                    <span>·</span>
                    <time dateTime={spotlightFeature.publishedAt}>
                      {formatRomanianDate(spotlightFeature.publishedAt)}
                    </time>
                  </div>
                  <p className="mt-3 font-slab text-[15px] text-[var(--text-secondary)] leading-relaxed text-center max-w-xl mx-auto">
                    {spotlightFeature.excerpt}
                  </p>
                </article>
              )}
            </div>

            {/* RIGHT (3 cols): Crisp Text-Only Stacked Wire */}
            <div className="lg:col-span-3 lg:pl-6">
              <div className="border-b-2 border-[var(--border-hairline)] pb-1.5 mb-3">
                <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
                  Flux Rapid
                </h2>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {wireSeven.map((art) => (
                  <article key={art.slug} className="py-3 first:pt-1 group space-y-1">
                    <h3 className="font-display text-[17px] font-extrabold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                        {art.category}
                      </Link>
                      <time dateTime={art.publishedAt}>{shortRoDate(art.publishedAt)}</time>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            5. "NU RATA" (DON'T MISS) STRIPED BAND + 2-COLUMN SPLIT
           ================================================================ */}
        {dontMissGrid.length > 0 && (
          <section aria-labelledby="nu-rata-heading" className="space-y-7">
            <div className="uo-striped-band">
              <h2 id="nu-rata-heading" className="uo-striped-plaque text-[var(--text-primary)]">
                Nu rata
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left 7 cols: 2x2 photo cards with overlapped titles */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {dontMissGrid.map((art) => (
                  <article key={art.slug} className="group flex flex-col">
                    <Link
                      href={`/articol/${art.slug}`}
                      className="block aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]"
                    >
                      <Image
                        src={withNewsImageWidth(art.coverImageUrl, 480, 300)}
                        alt={art.coverImageAlt || art.title}
                        width={480}
                        height={300}
                        sizes="(max-width: 640px) 100vw, 350px"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>
                    <div className="-mt-6 relative z-10 px-2.5 text-center">
                      <h3 className="font-display text-lg sm:text-xl font-extrabold">
                        <Link href={`/articol/${art.slug}`} className="uo-boxed-title">
                          {art.title}
                        </Link>
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                      <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                        {art.category}
                      </Link>
                      <time dateTime={art.publishedAt}>{shortRoDate(art.publishedAt)}</time>
                    </div>
                  </article>
                ))}
              </div>

              {/* Right 5 cols: 5 crisp text-only editorial picks (tightly stacked, zero voids) */}
              <div className="lg:col-span-5 lg:border-l lg:border-[var(--border-hairline)] lg:pl-7 flex flex-col divide-y divide-[var(--border-hairline)]">
                {dontMissText.map((art, idx) => (
                  <article
                    key={`${art.slug}-dm-${idx}`}
                    className={`group space-y-1.5 ${idx === 0 ? 'pb-4' : 'py-4'}`}
                  >
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-display text-sm font-extrabold text-[var(--accent)] tabular-nums">
                        0{idx + 1}
                      </span>
                      <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                        {art.category}
                      </Link>
                      <time dateTime={art.publishedAt}>{shortRoDate(art.publishedAt)}</time>
                    </div>
                    <h3 className="font-display text-xl font-extrabold leading-tight text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                    </h3>
                    <p className="font-slab text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {art.excerpt}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            6. "ULTIMELE ȘTIRI" STRIPED BAND + NEWS FEED + LIVE SIDEBAR
           ================================================================ */}
        <section aria-labelledby="ultimele-stiri-heading" className="space-y-7">
          <div className="uo-striped-band">
            <h2 id="ultimele-stiri-heading" className="uo-striped-plaque text-[var(--accent)]">
              Ultimele știri
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8">
              <HomeNewsFeed articles={homeFeedArticles} categories={categories} />
            </div>
            <div className="lg:col-span-4 lg:border-l lg:border-[var(--border-hairline)] lg:pl-7">
              <SidebarWidgets mostRead={mostRead} compactHome />
            </div>
          </div>
        </section>

        {/* ================================================================
            7. "UTILE ZILNIC ÎN DOLJ" FULL-WIDTH 4-COLUMN BROADSHEET BAR
           ================================================================ */}
        <section aria-labelledby="utile-dolj-heading" className="space-y-6">
          <div className="uo-striped-band">
            <h2 id="utile-dolj-heading" className="uo-striped-plaque text-[var(--text-primary)]">
              Utile zilnic în Dolj
            </h2>
          </div>
          <HomeUtilitiesBar initialFuel={null} />
        </section>
      </div>
    </SiteShell>
  );
}
