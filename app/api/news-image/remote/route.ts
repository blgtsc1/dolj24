import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { getPublishedArticles } from '@/src/lib/content';

export const dynamic = 'force-dynamic';

const WEBP_CACHE_DIR = path.join(process.cwd(), 'data', 'news-images', '.webp-cache');
const ALLOWED_WIDTHS = [480, 800, 1200] as const;
const ALLOWED_CROPS = new Set(['480x300', '480x360', '800x500']);
const MAX_UPSTREAM_BYTES = 10 * 1024 * 1024; // 10 MB

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    /^0\./.test(h) ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return true;
  }
  return false;
}

export async function GET(req: NextRequest) {
  const rawUrl = (req.nextUrl.searchParams.get('url') || '').trim();
  if (!rawUrl || rawUrl.length > 2048) {
    return new NextResponse('Missing or invalid url', { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new NextResponse('Invalid url', { status: 400 });
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return new NextResponse('Unsupported protocol', { status: 400 });
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return new NextResponse('Blocked host', { status: 403 });
  }

  // Strict allowlist: only proxy image URLs actually referenced by published Dolj24 articles
  const articles = await getPublishedArticles();
  const isAllowedArticleImage = articles.some((a) => a.coverImageUrl === rawUrl);
  if (!isAllowedArticleImage) {
    return new NextResponse('Forbidden image URL', { status: 403 });
  }

  const reqW = Number(req.nextUrl.searchParams.get('w') || '1200');
  const reqH = Number(req.nextUrl.searchParams.get('h') || '0');
  const targetWidth = ALLOWED_WIDTHS.find((w) => w >= reqW) ?? 1200;
  const cropKey = reqH > 0 ? `${targetWidth}x${reqH}` : '';
  const targetHeight = ALLOWED_CROPS.has(cropKey) ? reqH : 0;

  const hash = crypto.createHash('sha256').update(rawUrl).digest('hex').slice(0, 24);
  const cacheName = targetHeight
    ? `remote-${hash}-${targetWidth}x${targetHeight}.webp`
    : `remote-${hash}-w${targetWidth}.webp`;
  const cachedPath = path.join(WEBP_CACHE_DIR, cacheName);

  try {
    if (!fs.existsSync(WEBP_CACHE_DIR)) {
      fs.mkdirSync(WEBP_CACHE_DIR, { recursive: true });
    }

    if (fs.existsSync(cachedPath)) {
      const cached = fs.readFileSync(cachedPath);
      return new NextResponse(new Uint8Array(cached), {
        status: 200,
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const upstream = await fetch(rawUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Dolj24ImageOptimizer/1.0)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    if (!upstream.ok) {
      return NextResponse.redirect(rawUrl, 307);
    }

    const finalUrl = new URL(upstream.url || rawUrl);
    if (isPrivateOrBlockedHost(finalUrl.hostname)) {
      return new NextResponse('Blocked redirect host', { status: 403 });
    }

    const contentLength = Number(upstream.headers.get('content-length') || '0');
    if (contentLength > MAX_UPSTREAM_BYTES) {
      return new NextResponse('Image too large', { status: 413 });
    }

    const rawBuf = Buffer.from(await upstream.arrayBuffer());
    if (rawBuf.length === 0 || rawBuf.length > MAX_UPSTREAM_BYTES) {
      return new NextResponse('Invalid upstream image size', { status: 413 });
    }

    const pipeline = sharp(rawBuf).rotate();
    if (targetHeight > 0) {
      pipeline.resize({
        width: targetWidth,
        height: targetHeight,
        fit: 'cover',
        position: 'attention',
      });
    } else {
      pipeline.resize({
        width: targetWidth,
        withoutEnlargement: true,
      });
    }

    const webpBuf = await pipeline
      .webp({ quality: targetWidth <= 480 ? 74 : 78, effort: 4 })
      .toBuffer();

    fs.writeFileSync(cachedPath, webpBuf);

    return new NextResponse(new Uint8Array(webpBuf), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.redirect(rawUrl, 307);
  }
}
