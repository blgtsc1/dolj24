import { NextResponse } from 'next/server';
import { getRealPublishedArticles, getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return String(str || '')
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
  const latest = articles.slice(0, 50);
  const lastBuild = latest[0]?.publishedAt
    ? new Date(latest[0].publishedAt).toUTCString()
    : new Date().toUTCString();

  const itemsXml = latest
    .map((art) => {
      const link = `${baseUrl}/articol/${art.slug}`;
      const pubDate = new Date(art.publishedAt || Date.now()).toUTCString();
      const imageUrl = art.coverImageUrl?.startsWith('http')
        ? art.coverImageUrl
        : `${baseUrl}${art.coverImageUrl || '/media/dolj-craiova-center.jpg'}`;
      const mime = imageUrl.endsWith('.webp')
        ? 'image/webp'
        : imageUrl.endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';

      return `    <item>
      <title>${escapeXml(art.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <dc:creator>${escapeXml(art.authorName || 'Enache Silviu')}</dc:creator>
      <category>${escapeXml(art.category || 'Local')}</category>
      <description>${escapeXml(art.excerpt || art.title)}</description>
      <enclosure url="${escapeXml(imageUrl)}" type="${mime}" length="0" />
      <media:content url="${escapeXml(imageUrl)}" medium="image" />
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Dolj24 — Știri locale din Craiova și județul Dolj</title>
    <link>${escapeXml(baseUrl)}/</link>
    <description>Ultimele știri din Craiova, județul Dolj, actualitate națională și sport.</description>
    <language>ro-RO</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${escapeXml(baseUrl)}/rss.xml" rel="self" type="application/rss+xml" />
    <image>
      <url>${escapeXml(baseUrl)}/logo.png</url>
      <title>Dolj24</title>
      <link>${escapeXml(baseUrl)}/</link>
    </image>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
