import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Flame } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { HomeNewsFeed } from '@/components/HomeNewsFeed';
import { CraiovaMatchCenter } from '@/components/CraiovaMatchCenter';
import { SidebarWidgets } from '@/components/SidebarWidgets';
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
  estimateReadingMinutes,
  formatRomanianDate,
  getCanonicalBaseUrl,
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

export default async function HomePage() {
  const [articles, categories, settings] = await Promise.all([
    getPublishedArticles(),
    getCategories(),
    getSiteSettings(),
  ]);

  const morningBriefing = getMorningBriefing(articles);
  const heroArticle = articles[0] || null;
  const fierbinte = getFierbinteArticles(articles);
  const mostRead = getMostReadArticles(articles);
  const feedArticles = heroArticle ? articles.slice(1) : articles;

  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: settings.siteName,
    url: `${baseUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}/logo.png`,
      width: 512,
      height: 128,
    },
    sameAs: (() => {
      const cleaned = [settings.socialFacebook, settings.socialInstagram, settings.socialYoutube]
        .map((u) => String(u || '').trim())
        .filter((u) => u && !/^https?:\/\/(www\.)?(facebook|instagram|youtube)\.com\/?$/i.test(u));
      const base = cleaned.length > 0 ? cleaned : ['https://www.facebook.com/profile.php?id=61594519910351'];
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
    name: settings.siteName,
    url: `${baseUrl}/`,
    inLanguage: 'ro-RO',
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Editorial Column (rendered first in DOM for Core Web Vitals) */}
        <div className="lg:col-span-8 space-y-10">
          <MorningBriefingCard briefing={morningBriefing} />

          {/* Primary Hero Article */}
          {heroArticle && (
            <section aria-label="Articol principal">
              <article className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden group">
                <Link
                  href={`/articol/${heroArticle.slug}`}
                  className="relative block aspect-[16/9] w-full overflow-hidden bg-[var(--bg-elevated)]"
                >
                  <Image
                    src={heroArticle.coverImageUrl}
                    alt={heroArticle.coverImageAlt || heroArticle.title}
                    width={heroArticle.coverImageWidth || 1280}
                    height={heroArticle.coverImageHeight || 720}
                    sizes="(max-width: 1024px) 100vw, 820px"
                    priority
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
                    <p className="text-xs font-semibold text-[#f8f2e7]/90 mb-2">
                      <span className="text-[var(--accent)] uppercase tracking-wider font-bold">
                        {heroArticle.category}
                      </span>
                      {' · '}
                      <time dateTime={heroArticle.publishedAt}>
                        {formatRomanianDate(heroArticle.publishedAt)}
                      </time>
                      {' · '}
                      <span>De {heroArticle.authorName || 'Enache Silviu'}</span>
                    </p>
                    <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-white leading-tight max-w-3xl">
                      {heroArticle.title}
                    </h1>
                  </div>
                </Link>

                <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--border-hairline)]">
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed flex-1">
                    {heroArticle.excerpt}
                  </p>
                  <Link
                    href={`/articol/${heroArticle.slug}`}
                    className="shrink-0 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors text-center whitespace-nowrap"
                  >
                    Citește articolul
                  </Link>
                </div>
              </article>
            </section>
          )}

          {/* Fierbinte 🔥 Block (Top 3 last 24h) */}
          {fierbinte.length > 0 && (
            <section
              aria-labelledby="fierbinte-heading"
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[var(--border-hairline)]">
                <h2
                  id="fierbinte-heading"
                  className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-2"
                >
                  <Flame className="w-4 h-4 text-[var(--accent)]" />
                  <span>Fierbinte 🔥</span>
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  Top 3 în ultimele 24 de ore
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
                {fierbinte.map((item, idx) => (
                  <article
                    key={item.slug}
                    className={idx > 0 ? 'pt-4 md:pt-0 md:pl-5' : ''}
                  >
                    <p className="text-xs text-[var(--text-muted)] mb-1.5 flex items-center gap-1.5">
                      <span className="font-bold text-[var(--accent)] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>·</span>
                      <Link
                        href={`/categorie/${item.categorySlug}`}
                        className="font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)]"
                      >
                        {item.category}
                      </Link>
                    </p>
                    <h3 className="font-editorial text-base font-bold text-[var(--text-primary)] leading-snug hover:text-[var(--accent)] transition-colors">
                      <Link href={`/articol/${item.slug}`}>{item.title}</Link>
                    </h3>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Interactive Category Filter Chips, News Grid & Sport Section */}
          <CraiovaMatchCenter compact />

          <HomeNewsFeed articles={feedArticles} categories={categories} />
        </div>

        {/* Deferred Sidebar Widgets Column */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <SidebarWidgets mostRead={mostRead} showSport />
        </div>
      </div>
    </SiteShell>
  );
}
