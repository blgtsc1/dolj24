import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, ExternalLink, Mail, MessageCircle } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { AuthorAvatar } from '@/components/AuthorAvatar';
import { AUTHOR_PROFILE } from '@/components/AuthorCard';
import {
  getMostReadArticles,
  getPublishedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import {
  buildCanonicalUrl,
  formatRomanianDate,
  getCanonicalBaseUrl,
  slugifyRomanian,
  withNewsImageWidth,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

const PRIMARY_AUTHOR_SLUG = 'enache-silviu';

function isPrimaryAuthor(slug: string): boolean {
  return slug === PRIMARY_AUTHOR_SLUG || slug === 'silviu' || slug === 'redactia-dolj24';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);

  if (!isPrimaryAuthor(slug)) {
    return {
      title: 'Autor negăsit',
      robots: { index: false, follow: false },
    };
  }

  const canonical = buildCanonicalUrl(`/autor/${PRIMARY_AUTHOR_SLUG}`, settings.siteUrl);
  const title = `${AUTHOR_PROFILE.name} — ${AUTHOR_PROFILE.role} | Dolj24`;
  const description = `${AUTHOR_PROFILE.name}, ${AUTHOR_PROFILE.role}. ${AUTHOR_PROFILE.bio}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: 'profile',
      locale: 'ro_RO',
      siteName: 'Dolj24',
      title,
      description,
      url: canonical,
      images: [{ url: `${baseUrl}/api/author-photo`, width: 400, height: 400, alt: AUTHOR_PROFILE.name }],
    },
  };
}

export default async function AuthorPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isPrimaryAuthor(slug)) {
    notFound();
  }

  const [articles, settings] = await Promise.all([
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  const authorArticles = articles.filter((a) => {
    const aSlug = slugifyRomanian(a.authorName || AUTHOR_PROFILE.name);
    return !a.authorName || aSlug === PRIMARY_AUTHOR_SLUG || aSlug === 'silviu' || aSlug.includes('enache');
  });
  const displayArticles = authorArticles.length > 0 ? authorArticles : articles;
  const mostRead = getMostReadArticles(articles);

  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonicalUrl = buildCanonicalUrl(`/autor/${PRIMARY_AUTHOR_SLUG}`, settings.siteUrl);

  const profilePageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonicalUrl,
    inLanguage: 'ro-RO',
    mainEntity: {
      '@type': 'Person',
      name: AUTHOR_PROFILE.name,
      jobTitle: AUTHOR_PROFILE.role,
      description: AUTHOR_PROFILE.bio,
      url: canonicalUrl,
      image: `${baseUrl}/api/author-photo`,
      worksFor: {
        '@type': 'NewsMediaOrganization',
        '@id': `${baseUrl}/#organization`,
        name: settings.siteName || 'Dolj24',
        url: `${baseUrl}/`,
      },
      sameAs: [
        AUTHOR_PROFILE.facebookUrl,
        'https://github.com/blgtsc1/dolj24',
        'https://huggingface.co/dolj24',
      ],
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Acasă', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: AUTHOR_PROFILE.name, item: canonicalUrl },
    ],
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profilePageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"
          >
            <Link href="/" className="hover:text-[var(--accent)]">
              Acasă
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-[var(--text-primary)]">{AUTHOR_PROFILE.name}</span>
          </nav>

          {/* Author E-E-A-T Profile Card */}
          <section className="uo-hard-box p-6 sm:p-7 flex flex-col sm:flex-row items-start gap-5">
            <div className="shrink-0">
              <AuthorAvatar size="md" />
            </div>
            <div className="space-y-3 min-w-0">
              <div>
                <span className="uo-cat-tag mb-2">Redacția Dolj24</span>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)] leading-tight">
                  {AUTHOR_PROFILE.name}
                </h1>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1">
                  {AUTHOR_PROFILE.role} · {displayArticles.length} articole publicate
                </p>
              </div>
              <p className="font-slab text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {AUTHOR_PROFILE.bio}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" /> Contact redacție
                </Link>
                <a
                  href={AUTHOR_PROFILE.facebookUrl}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#145DBF] text-white hover:opacity-90 transition-opacity"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Facebook
                </a>
                <a
                  href={AUTHOR_PROFILE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#107A3F] text-white hover:opacity-90 transition-opacity"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp {AUTHOR_PROFILE.phoneDisplay}
                </a>
                <a
                  href="https://github.com/blgtsc1/dolj24"
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  GitHub
                </a>
              </div>
            </div>
          </section>

          {/* Published Articles List */}
          <section aria-labelledby="autor-articole-heading" className="space-y-5">
            <div className="uo-striped-band">
              <h2 id="autor-articole-heading" className="uo-striped-plaque text-[var(--text-primary)]">
                Articole semnate de {AUTHOR_PROFILE.name}
              </h2>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {displayArticles.slice(0, 30).map((art) => (
                <article key={art.slug} className="py-5 first:pt-2 flex flex-col sm:flex-row gap-4 group">
                  <Link
                    href={`/articol/${art.slug}`}
                    className="sm:w-44 aspect-[16/10] shrink-0 overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-muted)]"
                  >
                    <Image
                      src={withNewsImageWidth(art.coverImageUrl, 480, 300)}
                      alt={art.coverImageAlt || art.title}
                      width={480}
                      height={300}
                      sizes="180px"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <Link href={`/categorie/${art.categorySlug}`} className="uo-cat-tag">
                        {art.category}
                      </Link>
                      <time dateTime={art.publishedAt}>{formatRomanianDate(art.publishedAt)}</time>
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold leading-tight text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      <Link href={`/articol/${art.slug}`}>{art.title}</Link>
                    </h3>
                    <p className="font-slab text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {art.excerpt}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <div className="lg:col-span-4 lg:border-l lg:border-[var(--border-hairline)] lg:pl-7">
          <SidebarWidgets mostRead={mostRead} />
        </div>
      </div>
    </SiteShell>
  );
}
