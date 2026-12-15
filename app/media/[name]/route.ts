import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const ASSETS_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
let cachedPopupWebp: Buffer | null = null;

const ALLOWED_MEDIA: Record<string, string> = {
  'dolj-craiova-center.jpg': 'dolj_craiova_center_1796903123386.jpg',
  'dolj-stadium-match.jpg': 'dolj_stadium_match_1796903124565.jpg',
  'dolj-danube-port.jpg': 'dolj_danube_port_1796903124444.jpg',
  'dolj-agriculture-oltenia.jpg': 'dolj_agriculture_oltenia_1796903126265.jpg',
  'dolj-culture-theater.jpg': 'dolj_culture_theater_1796903128290.jpg',
  'dolj-hospital-health.jpg': 'dolj_hospital_health_1796903127743.jpg',
};

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="128" viewBox="0 0 512 128" role="img" aria-label="Dolj Stiri">
  <rect width="512" height="128" rx="12" fill="#0F1419"/>
  <rect x="20" y="24" width="80" height="80" rx="8" fill="#D97736"/>
  <text x="60" y="79" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#0F1419">DȘ</text>
  <text x="122" y="76" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#F4F1EA">Dolj24</text>
</svg>`;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;

  if (name === 'logo.svg') {
    return new NextResponse(LOGO_SVG, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  if (name === 'facebook-popup-banner.webp') {
    try {
      if (!cachedPopupWebp) {
        const srcPath = path.resolve(PUBLIC_DIR, 'facebook-popup-banner.jpg');
        cachedPopupWebp = await sharp(srcPath)
          .rotate()
          .resize({ width: 920, withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer();
      }
      return new NextResponse(new Uint8Array(cachedPopupWebp), {
        status: 200,
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return NextResponse.json({ error: 'Imagine indisponibilă.' }, { status: 404 });
    }
  }

  const mappedFilename = ALLOWED_MEDIA[name];
  if (!mappedFilename) {
    return NextResponse.json({ error: 'Fișier media inexistent.' }, { status: 404 });
  }

  const resolvedPath = path.resolve(ASSETS_DIR, mappedFilename);
  if (!resolvedPath.startsWith(ASSETS_DIR + path.sep)) {
    return NextResponse.json({ error: 'Acces neautorizat.' }, { status: 403 });
  }

  try {
    const fileBuffer = await fs.promises.readFile(resolvedPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Imagine indisponibilă.' }, { status: 404 });
  }
}
