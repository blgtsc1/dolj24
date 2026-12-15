import {
  DEMO_ARTICLES,
  DEMO_CATEGORIES,
  DEMO_NAVIGATION,
  DEMO_PAGES,
  DEMO_SETTINGS,
  DEMO_TICKER_MESSAGES,
  type ArticleRecord,
  type CategoryRecord,
  type NavItemRecord,
  type PageRecord,
  type SiteSettingsRecord,
  type TickerMessageRecord,
} from '@/src/data/mock';
import { ensureMirrorLoaded, syncFirestoreMirror } from './firestoreMirror';

export function clearContentCache(): void {
  void syncFirestoreMirror({ force: true });
}

export async function getRealPublishedArticles(): Promise<ArticleRecord[]> {
  const mirror = await ensureMirrorLoaded();
  return mirror?.articles ?? [];
}

export async function getPublishedArticles(): Promise<ArticleRecord[]> {
  const real = await getRealPublishedArticles();
  return real.length > 0 ? real : DEMO_ARTICLES;
}

export async function getArticleBySlug(slug: string): Promise<{
  article: ArticleRecord | null;
  redirectToSlug?: string;
}> {
  const mirror = await ensureMirrorLoaded();
  const articles = mirror && mirror.articles.length > 0 ? mirror.articles : DEMO_ARTICLES;
  const match = articles.find((a) => a.slug === slug || a.id === slug);
  if (match) {
    return { article: match };
  }

  const redirectToSlug = mirror?.redirects?.[slug];
  if (redirectToSlug) {
    return { article: null, redirectToSlug };
  }

  return { article: null };
}

export async function getCategories(): Promise<CategoryRecord[]> {
  const mirror = await ensureMirrorLoaded();
  return mirror && mirror.categories.length > 0 ? mirror.categories : DEMO_CATEGORIES;
}

export async function getCategoryBySlug(slug: string): Promise<CategoryRecord | null> {
  const categories = await getCategories();
  return categories.find((c) => c.slug === slug) || null;
}

export async function getPublishedPages(): Promise<PageRecord[]> {
  const mirror = await ensureMirrorLoaded();
  if (!mirror || mirror.pages.length === 0) {
    return DEMO_PAGES;
  }
  const existingSlugs = new Set(mirror.pages.map((p) => p.slug));
  const missingCore = DEMO_PAGES.filter(
    (p) => p.slug === 'politica-de-corecturi' && !existingSlugs.has(p.slug)
  );
  return missingCore.length > 0 ? [...mirror.pages, ...missingCore] : mirror.pages;
}

export async function getPageBySlug(slug: string): Promise<PageRecord | null> {
  const pages = await getPublishedPages();
  return pages.find((p) => p.slug === slug) || null;
}

export async function getNavigation(): Promise<NavItemRecord[]> {
  const mirror = await ensureMirrorLoaded();
  return mirror && mirror.navigation.length > 0 ? mirror.navigation : DEMO_NAVIGATION;
}

export async function getTickerMessages(): Promise<TickerMessageRecord[]> {
  const mirror = await ensureMirrorLoaded();
  return mirror && mirror.tickerMessages.length > 0
    ? mirror.tickerMessages
    : DEMO_TICKER_MESSAGES;
}

export async function getSiteSettings(): Promise<SiteSettingsRecord> {
  const mirror = await ensureMirrorLoaded();
  const base = mirror?.settings ?? DEMO_SETTINGS;
  const socialFacebook =
    !base.socialFacebook || base.socialFacebook.includes('61594519910351')
      ? DEMO_SETTINGS.socialFacebook
      : base.socialFacebook;
  return {
    ...base,
    socialFacebook,
  };
}

export function getFierbinteArticles(articles: ArticleRecord[]): ArticleRecord[] {
  return [...articles].sort((a, b) => b.views24h - a.views24h).slice(0, 3);
}

export function getMostReadArticles(articles: ArticleRecord[]): ArticleRecord[] {
  return [...articles].sort((a, b) => b.viewsTotal - a.viewsTotal).slice(0, 5);
}

export function getRelatedArticles(
  articles: ArticleRecord[],
  current: ArticleRecord,
  count = 4
): ArticleRecord[] {
  const sameCat = articles.filter(
    (a) => a.slug !== current.slug && a.categorySlug === current.categorySlug
  );
  const others = articles.filter(
    (a) => a.slug !== current.slug && a.categorySlug !== current.categorySlug
  );
  return [...sameCat, ...others].slice(0, count);
}
