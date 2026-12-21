import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';
import { requireVerifiedUser } from '@/src/lib/adminAuth';
import { LISTING_IMAGES_DIR } from '@/src/lib/listingsStore';

export const dynamic = 'force-dynamic';

const MAX_FILES = 5;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function POST(req: NextRequest) {
  const auth = await requireVerifiedUser(req);
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const rawFiles = formData.getAll('files');
    const files = rawFiles.filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Selectează cel puțin o fotografie.' },
        { status: 400, headers: HEADERS }
      );
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Poți încărca cel mult ${MAX_FILES} fotografii per anunț.` },
        { status: 400, headers: HEADERS }
      );
    }

    fs.mkdirSync(LISTING_IMAGES_DIR, { recursive: true });
    const urls: string[] = [];

    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: 'Fiecare fotografie trebuie să aibă cel mult 8 MB.' },
          { status: 400, headers: HEADERS }
        );
      }
      if (!file.type.startsWith('image/')) {
        return NextResponse.json(
          { error: 'Sunt acceptate doar fișiere imagine (JPG, PNG, WebP).' },
          { status: 400, headers: HEADERS }
        );
      }

      const inputBuf = Buffer.from(await file.arrayBuffer());
      const outBuf = await sharp(inputBuf)
        .rotate()
        .resize({ width: 1280, height: 960, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();

      const fileName = `anunt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}.webp`;
      const outPath = path.join(LISTING_IMAGES_DIR, fileName);
      await fs.promises.writeFile(outPath, outBuf);
      urls.push(`/api/listings/image/${fileName}`);
    }

    return NextResponse.json({ ok: true, urls }, { headers: HEADERS });
  } catch (err) {
    console.error('POST /api/listings/upload error:', err);
    return NextResponse.json(
      { error: 'Nu am putut procesa fotografiile. Verifică formatul imaginilor.' },
      { status: 400, headers: HEADERS }
    );
  }
}
