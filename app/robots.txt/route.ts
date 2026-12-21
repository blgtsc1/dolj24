import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

const SHARED_RULES = `Allow: /
Allow: /llms.txt
Allow: /api/news-image/
Allow: /api/author-photo
Allow: /api/listings/image/
Disallow: /admin
Disallow: /login
Disallow: /api/
Disallow: /cautare`;

export async function GET() {
  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const body = `# Dolj24 — Politica de indexare pentru motoare de căutare și sisteme AI
User-agent: *
${SHARED_RULES}

# Reguli explicite consistente pentru motoare de căutare și indexare AI
User-agent: Googlebot
${SHARED_RULES}

User-agent: Google-Extended
${SHARED_RULES}

User-agent: Bingbot
${SHARED_RULES}

User-agent: OAI-SearchBot
${SHARED_RULES}

User-agent: ChatGPT-User
${SHARED_RULES}

User-agent: GPTBot
${SHARED_RULES}

User-agent: PerplexityBot
${SHARED_RULES}

User-agent: ClaudeBot
${SHARED_RULES}

User-agent: Applebot-Extended
${SHARED_RULES}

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
