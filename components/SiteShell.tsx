import React, { type ReactNode } from 'react';
import {
  getCategories,
  getNavigation,
  getPublishedArticles,
  getSiteSettings,
  getTickerMessages,
} from '@/src/lib/content';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { PublicVisitsBar } from './PublicVisitsBar';
import { FacebookFollowPopup } from './FacebookFollowPopup';
import { PageTransition } from './PageTransition';

export async function SiteShell({ children }: { children: ReactNode }) {
  const [settings, categories, allNav, tickerMessages, articles] =
    await Promise.all([
      getSiteSettings(),
      getCategories(),
      getNavigation(),
      getTickerMessages(),
      getPublishedArticles(),
    ]);

  const headerNav = allNav.filter((n) => n.location === 'header');
  const footerNav = allNav.filter((n) => n.location === 'footer');
  const ensureContact = (list: typeof allNav, loc: 'header' | 'footer') => {
    const exists = list.some((n: any) => (n.href || n.url) === '/contact' || (loc === 'footer' && String(n.href || n.url || '').includes('contact')));
    if (exists) return list;
    const sample: any = list[0] || {};
    const entry: any = {
      ...sample,
      id: `contact-${loc}`,
      location: loc,
      order: 999,
      visible: true,
    };
    if ('label' in sample || !('title' in sample)) entry.label = 'Contact';
    if ('title' in sample) entry.title = 'Contact';
    if ('href' in sample || !('url' in sample)) entry.href = '/contact';
    if ('url' in sample) entry.url = '/contact';
    return [...list, entry];
  };
  const headerNavWithContact = ensureContact(headerNav, 'header');
  const footerNavWithContact = ensureContact(footerNav, 'footer');

  const liveArticleTickers = articles.slice(0, 6).map((a, idx) => ({
    id: `live-${a.slug}`,
    text: `[${a.category}] ${a.title}`,
    href: `/articol/${a.slug}`,
    order: idx + 1,
    active: true,
  }));
  const manualActiveTickers = tickerMessages.filter(
    (t) => t.active && !String(t.id || '').startsWith('tick-')
  );
  const liveTickerMessages = [...manualActiveTickers, ...liveArticleTickers];

  const searchableArticles = articles.map((a) => ({
    slug: a.slug,
    title: a.title,
    excerpt: a.excerpt,
    category: a.category,
    tags: a.tags,
  }));

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader
        settings={settings}
        navItems={headerNavWithContact}
        tickerMessages={liveTickerMessages}
        searchableArticles={searchableArticles}
      />
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-7 sm:py-8">
        <PageTransition>{children}</PageTransition>
      </main>
      <PublicVisitsBar />
      <SiteFooter settings={settings} categories={categories} footerNav={footerNavWithContact} />
      <FacebookFollowPopup
        facebookUrl={settings.socialFacebook}
        delaySeconds={settings.popupDelaySeconds || 4}
      />
      {/* PushRealtimeListener dezactivat */}
    </div>
  );
}
