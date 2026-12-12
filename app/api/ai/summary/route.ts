import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;

const globalRateStore = globalThis as unknown as {
  __doljAiSummaryHits?: Map<string, number[]>;
};

function isRateLimited(clientKey: string): boolean {
  if (!globalRateStore.__doljAiSummaryHits) {
    globalRateStore.__doljAiSummaryHits = new Map<string, number[]>();
  }
  const store = globalRateStore.__doljAiSummaryHits;
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (store.get(clientKey) || []).filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    store.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  store.set(clientKey, recent);

  if (store.size > 1000) {
    for (const [k, timestamps] of store.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        store.delete(k);
      }
    }
  }
  return false;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get('x-forwarded-for') || '';
    const clientIp =
      req.headers.get('x-real-ip') || forwarded.split(',')[0]?.trim() || 'unknown';
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: 'Prea multe cereri de rezumat AI. Încearcă din nou peste câteva minute.' },
        { status: 429, headers: NOINDEX_HEADERS }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Serviciul de rezumat AI nu este configurat pe server (lipsește GEMINI_API_KEY).' },
        { status: 503, headers: NOINDEX_HEADERS }
      );
    }

    const payload = (await req.json()) as { title?: unknown; body?: unknown };
    const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 220) : '';
    const rawBody = typeof payload.body === 'string' ? stripTags(payload.body).slice(0, 8000) : '';

    if (title.length < 3 || rawBody.length < 40) {
      return NextResponse.json(
        { error: 'Textul articolului este prea scurt pentru a genera un rezumat.' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Rezumă următorul articol de presă în exact 3 puncte scurte, clare și obiective, în limba română corectă (cu diacritice). Nu inventa fapte care nu apar în text.

Titlu: ${title}
Articol: ${rawBody}`,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exact 3 propoziții scurte în limba română care rezumă articolul.',
            },
          },
          required: ['bullets'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: 'Nu am putut genera rezumatul în acest moment.' },
        { status: 502, headers: NOINDEX_HEADERS }
      );
    }

    const parsed = JSON.parse(text) as { bullets?: unknown };
    const bullets = Array.isArray(parsed.bullets)
      ? parsed.bullets
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 3)
      : [];

    if (bullets.length === 0) {
      return NextResponse.json(
        { error: 'Formatul rezumatului AI a fost invalid.' },
        { status: 502, headers: NOINDEX_HEADERS }
      );
    }

    return NextResponse.json({ bullets }, { status: 200, headers: NOINDEX_HEADERS });
  } catch (err) {
    console.error('AI summary error:', err);
    return NextResponse.json(
      { error: 'Rezumatul AI este temporar indisponibil. Încearcă din nou.' },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
