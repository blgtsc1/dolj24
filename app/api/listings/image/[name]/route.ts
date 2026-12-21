import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { LISTING_IMAGES_DIR } from '@/src/lib/listingsStore';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  if (!/^[a-z0-9_-]+\.webp$/i.test(name)) {
    return NextResponse.json({ error: 'Imagine invalidă.' }, { status: 400 });
  }

  const resolvedRoot = path.resolve(LISTING_IMAGES_DIR);
  const resolvedPath = path.resolve(resolvedRoot, name);
  if (!resolvedPath.startsWith(resolvedRoot + path.sep)) {
    return NextResponse.json({ error: 'Acces neautorizat.' }, { status: 403 });
  }

  try {
    const buf = await fs.promises.readFile(resolvedPath);
    return new NextResponse(new Uint8Array(buf), {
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
