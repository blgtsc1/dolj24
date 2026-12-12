import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function GET() {
  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const body = `User-agent: *
Allow: /
Allow: /llms.txt
Allow: /api/news-image/
Disallow: /admin
Disallow: /login
Disallow: /api/
Disallow: /cautare

Sitemap: ${baseUrl}/sitemap.xml
Sitemap: ${baseUrl}/news-sitemap.xml
# AI / LLM discovery directory: ${baseUrl}/llms.txt
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600',
    },
  });
}
