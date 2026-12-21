import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { SidebarWidgets } from '@/components/SidebarWidgets';
import { AiSummaryButton } from '@/components/AiSummaryButton';
import { ListenArticleButton } from '@/components/ListenArticleButton';
import { ShareButtons } from '@/components/ShareButtons';
import { ArticleTagChips } from '@/components/ArticleTagChips';
import { SocialCardDownloadButtons } from '@/components/SocialCardDownloadButtons';
import { ArticleReactions } from '@/components/ArticleReactions';
import { AuthorCard } from '@/components/AuthorCard';
import { getArticleReactions } from '@/src/lib/reactionsStore';
import { CommentsSection } from '@/components/CommentsSection';
import nextDynamic from 'next/dynamic';
import { ArticleViewCounter } from '@/components/ArticleViewCounter';
import { getAllArticleVideos } from '@/src/lib/videoStore';

const ArticleVideoPlayer = nextDynamic(
  () => import('@/components/ArticleVideoPlayer').then((m) => m.ArticleVideoPlayer),
  { ssr: true }
);
import { getArticleViewCount } from '@/src/lib/analyticsStore';
import {
  getArticleBySlug,
  getMostReadArticles,
  getPublishedArticles,
  getRelatedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import {
  buildCanonicalUrl,
  buildMetaDescription,
  buildSeoTitle,
  estimateReadingMinutes,
  formatRomanianDate,
  getCanonicalBaseUrl,
  normalizeAuthorName,
  sanitizeEditorialHtml,
  withNewsImageWidth,
} from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  if (result.redirectToSlug) {
    return { title: 'Redirecționare...' };
  }
  const article = result.article;
  if (!article) {
    return {
      title: 'Articol negăsit',
      robots: { index: false, follow: false },
    };
  }

  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonical = buildCanonicalUrl(`/articol/${article.slug}`, settings.siteUrl);
  const title = buildSeoTitle(article.metaTitle || article.title, 'Dolj24');
  const description = buildMetaDescription(
    article.metaDescription,
    article.excerpt,
    article.body
  );
  const absoluteCover = article.coverImageUrl.startsWith('http')
    ? article.coverImageUrl
    : `${baseUrl}${article.coverImageUrl}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
    openGraph: {
      type: 'article',
      locale: 'ro_RO',
      siteName: 'Dolj24',
      title,
      description,
      url: canonical,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [normalizeAuthorName(article.authorName)],
      section: article.category,
      images: [
        {
          url: absoluteCover,
          width: article.coverImageWidth || 1200,
          height: article.coverImageHeight || 675,
          alt: article.coverImageAlt || article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteCover],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);

  if (result.redirectToSlug) {
    permanentRedirect(`/articol/${result.redirectToSlug}`);
  }

  const article = result.article;
  if (!article) {
    notFound();
  }

  const [allArticles, settings] = await Promise.all([
    getPublishedArticles(),
    getSiteSettings(),
  ]);

  const related = getRelatedArticles(allArticles, article, 4);
  const videoStoreMap = getAllArticleVideos();
  const currentVideo = article.videoUrl
    ? { videoUrl: article.videoUrl, videoType: article.videoType }
    : videoStoreMap[article.slug];
  const otherVideoArticles = allArticles
    .filter((a) => a.slug !== article.slug && Boolean(a.videoUrl || videoStoreMap[a.slug]?.videoUrl))
    .slice(0, 6)
    .map((a) => {
      const v = a.videoUrl
        ? { videoUrl: a.videoUrl, videoType: a.videoType }
        : videoStoreMap[a.slug];
      return {
        slug: a.slug,
        title: a.title,
        category: a.category,
        coverImageUrl: a.coverImageUrl,
        videoUrl: v.videoUrl,
        videoType: v.videoType,
        publishedAt: a.publishedAt,
      };
    });
  const mostRead = getMostReadArticles(allArticles);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const canonicalUrl = buildCanonicalUrl(`/articol/${article.slug}`, settings.siteUrl);
  const absoluteCover = article.coverImageUrl.startsWith('http')
    ? article.coverImageUrl
    : `${baseUrl}${article.coverImageUrl}`;
  const safeBodyHtml = sanitizeEditorialHtml(article.body);
  const readingMinutes = estimateReadingMinutes(article.body);
  const initialReactions = getArticleReactions(article.slug);
  const realViews = getArticleViewCount(article.slug);
  const authorName = normalizeAuthorName(article.authorName);
  const plainWords = article.body.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length;

  const cleanHeadline =
    article.title.length <= 110
      ? article.title
      : `${article.title.slice(0, 108).replace(/\s+\S*$/, '').trim()}…`;

  const newsArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: cleanHeadline,
    description: buildMetaDescription(
      article.metaDescription,
      article.excerpt,
      article.body
    ),
    url: canonicalUrl,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    inLanguage: 'ro-RO',
    isAccessibleForFree: true,
    articleSection: article.category,
    keywords: article.tags.join(', '),
    wordCount: plainWords,
    image: [
      {
        '@type': 'ImageObject',
        url: absoluteCover,
        width: article.coverImageWidth || 1200,
        height: article.coverImageHeight || 675,
      },
    ],
    author: {
      '@type': 'Person',
      name: authorName,
      url: `${baseUrl}/autor/enache-silviu`,
      sameAs: [
        'https://web.facebook.com/profile.php?id=61597470661104&locale=ro_RO',
        'https://github.com/blgtsc1/dolj24',
        'https://huggingface.co/dolj24',
      ],
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      '@id': `${baseUrl}/#organization`,
      name: settings.siteName || 'Dolj24',
      url: `${baseUrl}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}/logo.png`,
        width: 512,
        height: 128,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Acasă',
        item: `${baseUrl}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: article.category,
        item: buildCanonicalUrl(`/categorie/${article.categorySlug}`, settings.siteUrl),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: article.title,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(newsArticleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <article className="lg:col-span-8">
          <nav
            aria-label="Navigare ierarhică"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] mb-5"
          >
            <Link href="/" className="hover:text-[var(--accent)]">
              Acasă
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link
              href={`/categorie/${article.categorySlug}`}
              className="hover:text-[var(--accent)] text-[var(--accent)] font-semibold"
            >
              {article.category}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="truncate max-w-[260px] sm:max-w-md text-[var(--text-secondary)]">
              {article.title}
            </span>
          </nav>

          <header className="mb-6">
            <div className="mb-3">
              <Link href={`/categorie/${article.categorySlug}`} className="uo-cat-tag">
                {article.category}
              </Link>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[var(--text-primary)] leading-[1.08] mb-4">
              {article.title}
            </h1>

            <p className="font-slab text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed mb-4">
              {article.excerpt}
            </p>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-hairline)]">
              <span>
                De{' '}
                <Link
                  href="/autor/enache-silviu"
                  className="font-bold text-[var(--text-primary)] hover:text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  {authorName}
                </Link>
              </span>
              <span>·</span>
              <time dateTime={article.publishedAt}>
                Publicat: {formatRomanianDate(article.publishedAt)}
              </time>
              {article.updatedAt && article.updatedAt !== article.publishedAt && (
                <>
                  <span>·</span>
                  <time dateTime={article.updatedAt}>
                    Actualizat: {formatRomanianDate(article.updatedAt)}
                  </time>
                </>
              )}
              <span>·</span>
              <span>{readingMinutes} min citire</span>
              <span>·</span>
              <ArticleViewCounter slug={article.slug} initialViews={realViews} />
            </div>
          </header>

          {currentVideo?.videoUrl && (
            <ArticleVideoPlayer
              currentSlug={article.slug}
              title={article.title}
              poster={article.coverImageUrl}
              videoUrl={currentVideo.videoUrl}
              videoType={currentVideo.videoType}
              otherVideos={otherVideoArticles}
            />
          )}

          <figure className="mb-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <Image
              src={withNewsImageWidth(article.coverImageUrl, 1200)}
              alt={article.coverImageAlt || article.title}
              width={article.coverImageWidth || 1200}
              height={article.coverImageHeight || 675}
              sizes="(max-width: 1024px) 100vw, 820px"
              priority
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="w-full h-auto object-cover"
            />
            {article.coverImageAlt && (
              <figcaption className="px-4 py-2.5 text-xs text-[var(--text-muted)] border-t border-[var(--border-hairline)]">
                {article.coverImageAlt}
              </figcaption>
            )}
          </figure>

          <ListenArticleButton title={article.title} excerpt={article.excerpt} body={article.body} />
          <AiSummaryButton title={article.title} body={article.body} />

          <div
            className="article-prose"
            dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
          />

          <ArticleTagChips tags={article.tags} />

          <ArticleReactions
            slug={article.slug}
            initialLikes={initialReactions.likes}
            initialDislikes={initialReactions.dislikes}
          />

          <AuthorCard />

          <SocialCardDownloadButtons slug={article.slug} />

          <ShareButtons url={canonicalUrl} title={article.title} />

          {related.length > 0 && (
            <section
              aria-labelledby="related-heading"
              className="mt-10 pt-8 border-t border-[var(--border-hairline)]"
            >
              <h2
                id="related-heading"
                className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-5"
              >
                Articole similare din {article.category}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {related.map((rel) => (
                  <article
                    key={rel.slug}
                    className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden group"
                  >
                    <Link
                      href={`/articol/${rel.slug}`}
                      className="block aspect-[16/10] bg-[var(--bg-elevated)] overflow-hidden"
                    >
                      <Image
                        src={withNewsImageWidth(rel.coverImageUrl, 480, 300)}
                        alt={rel.coverImageAlt || rel.title}
                        width={480}
                        height={300}
                        sizes="(max-width: 640px) 100vw, 380px"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>
                    <div className="p-4">
                      <p className="text-xs text-[var(--text-muted)] mb-1">
                        <span className="text-[var(--accent)] font-semibold">
                          {rel.category}
                        </span>
                        {' · '}
                        <time dateTime={rel.publishedAt}>
                          {formatRomanianDate(rel.publishedAt)}
                        </time>
                      </p>
                      <h3 className="font-editorial text-base font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent)] transition-colors">
                        <Link href={`/articol/${rel.slug}`}>{rel.title}</Link>
                      </h3>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <CommentsSection
            articleId={article.id}
            articleSlug={article.slug}
            commentsEnabled={article.commentsEnabled}
          />
        </article>

        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <SidebarWidgets mostRead={mostRead} showSport />
        </div>
      </div>
    </SiteShell>
  );
}
