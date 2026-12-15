import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

const IMG_DIR = path.join(process.cwd(), 'data', 'news-images');
const WEBP_CACHE_DIR = path.join(IMG_DIR, '.webp-cache');

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!filename || !/^[a-z0-9._-]+$/i.test(filename)) {
    return new NextResponse('Invalid filename', { status: 400 });
  }

  const filePath = path.join(IMG_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return new NextResponse('Not found', { status: 404 });
  }

  const ext = path.extname(filename).toLowerCase();
  const accept = req.headers.get('accept') || '';
  const ALLOWED_WIDTHS = [480, 800, 1200] as const;
  const ALLOWED_CROPS = new Set(['480x300', '480x360', '800x500']);
  const reqW = Number(req.nextUrl.searchParams.get('w') || '0');
  const reqH = Number(req.nextUrl.searchParams.get('h') || '0');
  const wantsResize = reqW > 0 && reqW < 1200 && ext !== '.gif';
  const targetWidth = wantsResize
    ? (ALLOWED_WIDTHS.find((w) => w >= reqW) ?? 1200)
    : 1200;
  const cropKey = reqH > 0 ? `${targetWidth}x${reqH}` : '';
  const targetHeight = ALLOWED_CROPS.has(cropKey) && ext !== '.gif' ? reqH : 0;
  const wantsWebp =
    (accept.includes('image/webp') && ext !== '.webp' && ext !== '.gif' && ext !== '.avif') ||
    ((wantsResize || targetHeight > 0) && (accept.includes('image/webp') || ext === '.webp'));

  if (wantsWebp) {
    try {
      if (!fs.existsSync(WEBP_CACHE_DIR)) {
        fs.mkdirSync(WEBP_CACHE_DIR, { recursive: true });
      }
      const cacheName = targetHeight
        ? `${filename}-${targetWidth}x${targetHeight}.webp`
        : targetWidth < 1200
        ? `${filename}-w${targetWidth}.webp`
        : `${filename}.webp`;
      const cachedPath = path.join(WEBP_CACHE_DIR, cacheName);
      let buf: Buffer;
      if (fs.existsSync(cachedPath)) {
        buf = fs.readFileSync(cachedPath);
      } else {
        const pipeline = sharp(filePath).rotate();
        if (targetHeight > 0) {
          pipeline.resize({
            width: targetWidth,
            height: targetHeight,
            fit: 'cover',
            position: 'attention',
          });
        } else {
          pipeline.resize({ width: targetWidth, withoutEnlargement: true });
        }
        buf = await pipeline
          .webp({ quality: targetWidth <= 480 ? 74 : 78, effort: 4 })
          .toBuffer();
        fs.writeFileSync(cachedPath, buf);
      }
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'image/webp',
          'Vary': 'Accept',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    } catch {
      // Fallback pe fisierul original
    }
  }

  const contentType = MIME_MAP[ext] || 'image/jpeg';
  const buffer = fs.readFileSync(filePath);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Vary': 'Accept',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
