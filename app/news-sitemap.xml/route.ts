import { NextResponse } from 'next/server';
import { getRealPublishedArticles, getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const [articles, settings] = await Promise.all([
    getRealPublishedArticles(),
    getSiteSettings(),
  ]);
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;

  // Google News sitemap prefers articles from the last 48 hours (fallback to latest 10 if quiet window, capped at 1000)
  const last48h = articles.filter((a) => {
    const ts = new Date(a.publishedAt).getTime();
    return !Number.isNaN(ts) && ts >= cutoff;
  });
  const recent = (last48h.length > 0 ? last48h : articles.slice(0, 10)).slice(0, 1000);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${recent
  .map(
    (a) => `  <url>
    <loc>${escapeXml(`${baseUrl}/articol/${a.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(settings.siteName || "Dolj24")}</news:name>
        <news:language>ro</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(a.publishedAt)}</news:publication_date>
      <news:title>${escapeXml(a.title)}</news:title>
    </news:news>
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
