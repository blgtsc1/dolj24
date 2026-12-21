import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';
import { getArticleBySlug } from '@/src/lib/content';
import { checkRateLimit } from '@/src/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const socialCardCache = new Map<string, { buf: Buffer; ts: number }>();
const SOCIAL_CACHE_TTL_MS = 60 * 60 * 1000;
const SOCIAL_CACHE_MAX = 40;

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > maxCharsPerLine - 1
      ? `${last.slice(0, maxCharsPerLine - 2)}…`
      : `${last}…`;
  }
  return lines;
}

async function loadCoverBuffer(coverUrl: string): Promise<Buffer | null> {
  try {
    if (!coverUrl) return null;
    if (coverUrl.startsWith('/api/news-image/')) {
      const fileName = path.basename(coverUrl.split('?')[0]);
      const localPath = path.join(process.cwd(), 'data', 'news-images', fileName);
      if (fs.existsSync(localPath)) return fs.readFileSync(localPath);
    }
    if (coverUrl.startsWith('/media/') || coverUrl.startsWith('/')) {
      const pubPath = path.join(process.cwd(), 'public', coverUrl.replace(/^\/+/, ''));
      if (fs.existsSync(pubPath)) return fs.readFileSync(pubPath);
    }
    const fetchUrl = coverUrl.startsWith('http')
      ? coverUrl
      : `http://127.0.0.1:3000${coverUrl.startsWith('/') ? '' : '/'}${coverUrl}`;
    const res = await fetch(fetchUrl, { signal: AbortSignal.timeout(7000) });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  } catch {}
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!checkRateLimit(req, 'social-card', 20, 10 * 60_000)) {
    return NextResponse.json(
      { error: 'Prea multe cereri de generare card social.' },
      { status: 429, headers: { 'X-Robots-Tag': 'noindex, nofollow' } }
    );
  }

  const { slug } = await context.params;
  const format = req.nextUrl.searchParams.get('format') === 'story' ? 'story' : 'square';
  const download = req.nextUrl.searchParams.get('download') === '1';

  const result = await getArticleBySlug(slug);
  const article = result.article;
  if (!article) {
    return NextResponse.json({ error: 'Articol negăsit' }, { status: 404 });
  }

  const cacheKey = `${article.slug}:${format}`;
  const cached = socialCardCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < SOCIAL_CACHE_TTL_MS) {
    const cachedHeaders: Record<string, string> = {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Robots-Tag': 'noindex, nofollow',
    };
    if (download) {
      const safeSlug = article.slug.replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'stire';
      cachedHeaders['Content-Disposition'] = `attachment; filename="dolj24-${safeSlug}-${format}.png"`;
    }
    return new NextResponse(new Uint8Array(cached.buf), { status: 200, headers: cachedHeaders });
  }

  const W = 1080;
  const H = format === 'story' ? 1920 : 1080;
  const isStory = format === 'story';

  const coverBuf = await loadCoverBuffer(article.coverImageUrl);

  let baseCanvas: sharp.Sharp;
  if (coverBuf) {
    baseCanvas = sharp(coverBuf)
      .rotate()
      .resize(W, H, { fit: 'cover', position: 'attention' });
  } else {
    baseCanvas = sharp({
      create: {
        width: W,
        height: H,
        channels: 4,
        background: { r: 15, g: 23, b: 42, alpha: 1 },
      },
    });
  }

  const categoryText = escapeXml((article.category || 'DOLJ24').toUpperCase().slice(0, 26));
  const titleLines = wrapLines(article.title, isStory ? 22 : 26, isStory ? 5 : 4);
  const fontSize = isStory ? 62 : 52;
  const lineHeight = isStory ? 78 : 66;
  const footerY = H - 72;
  const titleStartY = footerY - 76 - (titleLines.length - 1) * lineHeight;

  const dateLabel = escapeXml(
    new Intl.DateTimeFormat('ro-RO', {
      timeZone: 'Europe/Bucharest',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(article.publishedAt || Date.now()))
  );

  const catPillWidth = Math.max(170, categoryText.length * 19 + 54);
  const topY = isStory ? 110 : 56;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="64" y="${titleStartY + idx * lineHeight}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="800" fill="#FFFFFF">${escapeXml(line)}</text>`
    )
    .join('\n');

  const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="topGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="botGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#020617" stop-opacity="0"/>
      <stop offset="38%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.96"/>
    </linearGradient>
  </defs>

  <!-- Gradient sus & jos -->
  <rect x="0" y="0" width="${W}" height="${isStory ? 340 : 220}" fill="url(#topGrad)"/>
  <rect x="0" y="${isStory ? 860 : 380}" width="${W}" height="${isStory ? 1060 : 700}" fill="url(#botGrad)"/>

  <!-- Bandă roșie sus -->
  <rect x="0" y="0" width="${W}" height="12" fill="#DC2626"/>

  <!-- Categorie stânga sus -->
  <rect x="64" y="${topY}" width="${catPillWidth}" height="52" rx="4" fill="#DC2626"/>
  <text x="${64 + catPillWidth / 2}" y="${topY + 35}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="800" letter-spacing="1.5" fill="#FFFFFF">${categoryText}</text>

  <!-- Brand DOLJ24 dreapta sus -->
  <rect x="${W - 284}" y="${topY}" width="220" height="52" rx="4" fill="#0F172A" fill-opacity="0.88" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
  <text x="${W - 174}" y="${topY + 36}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="900" fill="#FFFFFF">DOLJ<tspan fill="#DC2626">24</tspan></text>

  <!-- Linie roșie accent deasupra titlului -->
  <rect x="64" y="${titleStartY - 82}" width="96" height="8" fill="#DC2626"/>

  <!-- Titlu articol -->
  ${titleSvg}

  <!-- Linie fină footer -->
  <rect x="64" y="${footerY - 34}" width="${W - 128}" height="2" fill="#FFFFFF" fill-opacity="0.25"/>

  <!-- Footer -->
  <text x="64" y="${footerY + 8}" font-family="DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="800" fill="#F8FAFC">DOLJ24.COM <tspan fill="#94A3B8" font-weight="500">· Știri din Craiova și Dolj</tspan></text>
  <text x="${W - 64}" y="${footerY + 8}" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="600" fill="#CBD5E1">${dateLabel}</text>
</svg>`;

  const pngBuffer = await baseCanvas
    .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
    .png({ compressionLevel: 8 })
    .toBuffer();

  if (socialCardCache.size >= SOCIAL_CACHE_MAX) {
    const oldestKey = socialCardCache.keys().next().value;
    if (oldestKey) socialCardCache.delete(oldestKey);
  }
  socialCardCache.set(cacheKey, { buf: pngBuffer, ts: Date.now() });

  const headers: Record<string, string> = {
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    'X-Robots-Tag': 'noindex, nofollow',
  };
  if (download) {
    const safeSlug = article.slug.replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'stire';
    headers['Content-Disposition'] = `attachment; filename="dolj24-${safeSlug}-${format}.png"`;
  }

  return new NextResponse(new Uint8Array(pngBuffer), { status: 200, headers });
}
