import { NextResponse } from 'next/server';
import {
  getCategories,
  getRealPublishedArticles,
  getPublishedPages,
  getSiteSettings,
} from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';
import { queryPublicListings } from '@/src/lib/listingsStore';
import { listForumTopics } from '@/src/lib/forumStore';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const UTILITY_SLUGS = new Set(['curs-valutar', 'pret-aur', 'vreme-craiova']);

export async function GET() {
  const [articles, categories, pages, settings] = await Promise.all([
    getRealPublishedArticles(),
    getCategories(),
    getPublishedPages(),
    getSiteSettings(),
  ]);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);

  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
    {
      loc: `${baseUrl}/`,
      lastmod: articles[0]?.updatedAt || new Date().toISOString(),
      changefreq: 'hourly',
      priority: '1.0',
    },
    {
      loc: `${baseUrl}/curs-valutar`,
      lastmod: pages.find((p) => p.slug === 'curs-valutar')?.updatedAt,
      changefreq: 'daily',
      priority: '0.9',
    },
    {
      loc: `${baseUrl}/pret-aur`,
      lastmod: pages.find((p) => p.slug === 'pret-aur')?.updatedAt,
      changefreq: 'daily',
      priority: '0.9',
    },
    {
      loc: `${baseUrl}/alerte-dolj`,
      changefreq: 'hourly',
      priority: '0.85',
    },
    {
      loc: `${baseUrl}/util-dolj`,
      changefreq: 'daily',
      priority: '0.85',
    },
    {
      loc: `${baseUrl}/trimite-stire`,
      changefreq: 'monthly',
      priority: '0.6',
    },
    {
      loc: `${baseUrl}/vreme/craiova`,
      lastmod: pages.find((p) => p.slug === 'vreme-craiova')?.updatedAt,
      changefreq: 'hourly',
      priority: '0.9',
    },
    {
      loc: `${baseUrl}/autor/enache-silviu`,
      lastmod: articles[0]?.publishedAt,
      changefreq: 'daily',
      priority: '0.7',
    },
    {
      loc: `${baseUrl}/anunturi`,
      changefreq: 'hourly',
      priority: '0.9',
    },
    {
      loc: `${baseUrl}/comunitate`,
      changefreq: 'hourly',
      priority: '0.8',
    },
    {
      loc: `${baseUrl}/comunitate/forum`,
      changefreq: 'daily',
      priority: '0.8',
    },
    {
      loc: `${baseUrl}/arhiva`,
      lastmod: articles[0]?.publishedAt,
      changefreq: 'daily',
      priority: '0.85',
    },
    {
      loc: `${baseUrl}/contact`,
      changefreq: 'monthly',
      priority: '0.6',
    },
  ];

  for (const cat of categories) {
    const latestCatArt =
      cat.slug === 'ultima-ora'
        ? articles[0]
        : articles.find((a) => a.categorySlug === cat.slug);
    urls.push({
      loc: `${baseUrl}/categorie/${cat.slug}`,
      lastmod: latestCatArt?.updatedAt || latestCatArt?.publishedAt,
      changefreq: 'daily',
      priority: '0.8',
    });
  }

  for (const art of articles) {
    urls.push({
      loc: `${baseUrl}/articol/${art.slug}`,
      lastmod: art.updatedAt || art.publishedAt,
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  for (const page of pages) {
    if (UTILITY_SLUGS.has(page.slug)) continue;
    urls.push({
      loc: `${baseUrl}/pagina/${page.slug}`,
      lastmod: page.updatedAt,
      changefreq: 'monthly',
      priority: '0.5',
    });
  }

  try {
    const { items: publicListings } = queryPublicListings({ limit: 36, page: 1 });
    for (const listing of publicListings) {
      urls.push({
        loc: `${baseUrl}/anunturi/${listing.id}`,
        lastmod: listing.updatedAt || listing.createdAt,
        changefreq: 'daily',
        priority: '0.7',
      });
    }
  } catch {}

  try {
    const forumTopics = listForumTopics().slice(0, 200);
    for (const topic of forumTopics) {
      urls.push({
        loc: `${baseUrl}/comunitate/forum/${topic.id}`,
        lastmod: topic.lastActivityAt || topic.createdAt,
        changefreq: 'daily',
        priority: '0.65',
      });
    }
  } catch {}

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
