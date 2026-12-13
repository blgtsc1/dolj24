import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { getSiteUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

function resolveIndexNowKey(): string {
  const fromEnv = process.env.INDEXNOW_KEY?.trim();
  if (fromEnv) return fromEnv;
  const keyFile = path.join(process.cwd(), 'data', 'indexnow-key.txt');
  if (fs.existsSync(keyFile)) {
    return fs.readFileSync(keyFile, 'utf8').trim();
  }
  return '';
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  try {
    const key = resolveIndexNowKey();
    if (!key) {
      return NextResponse.json(
        { ok: false, error: 'Cheia IndexNow nu este configurată pe server.' },
        { status: 503, headers: HEADERS }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      slug?: unknown;
      urls?: unknown;
    };

    const baseUrl = getSiteUrl();
    const host = new URL(baseUrl).hostname;
    const candidates: string[] = [];

    if (typeof body.slug === 'string' && body.slug.trim()) {
      const cleanSlug = body.slug.trim().replace(/^\/+/, '');
      candidates.push(`${baseUrl}/articol/${cleanSlug}`);
      candidates.push(`${baseUrl}/`);
      candidates.push(`${baseUrl}/llms.txt`);
      candidates.push(`${baseUrl}/rss.xml`);
    }

    if (Array.isArray(body.urls)) {
      for (const raw of body.urls) {
        if (typeof raw === 'string' && raw.startsWith(`${baseUrl}/`)) {
          candidates.push(raw.trim());
        }
      }
    }

    const urlList = Array.from(new Set(candidates)).slice(0, 100);
    if (urlList.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Nu există URL-uri valide pentru IndexNow.' },
        { status: 400, headers: HEADERS }
      );
    }

    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${baseUrl}/${key}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(10000),
    });

    return NextResponse.json(
      { ok: res.ok, status: res.status, submitted: urlList.length, urlList },
      { status: res.ok ? 200 : 502, headers: HEADERS }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Eroare la trimiterea notificării IndexNow.' },
      { status: 502, headers: HEADERS }
    );
  }
}
