import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';

export const dynamic = 'force-dynamic';

const SITE_URL = (
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  'https://dolj24.com'
).replace(/\/+$/, '');

const DEFAULT_ONESIGNAL_APP_ID = '294b0077-d0c5-4fe0-8d31-63ad144644ab';
const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

function toAbsoluteUrl(urlPath: string): string {
  const clean = urlPath.trim();
  if (!clean) return `${SITE_URL}/`;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${SITE_URL}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

async function sendToOneSignal(
  restApiKey: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch('https://api.onesignal.com/notifications?c=push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Key ${restApiKey}`,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { ok: res.ok && !data.errors, status: res.status, data };
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  try {
    const body = (await req.json()) as {
      title?: unknown;
      body?: unknown;
      url?: unknown;
      imageUrl?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 155) : '';
    const message = typeof body.body === 'string' ? body.body.trim().slice(0, 290) : '';
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '/';
    const rawImage = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

    if (title.length < 2 || message.length < 2) {
      return NextResponse.json(
        { error: 'Titlul și mesajul notificării sunt obligatorii.' },
        { status: 400, headers: NOINDEX_HEADERS }
      );
    }

    const appId = (
      process.env.ONESIGNAL_APP_ID ||
      process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID ||
      DEFAULT_ONESIGNAL_APP_ID
    ).trim();
    const restApiKey = (process.env.ONESIGNAL_REST_API_KEY || '').trim();

    if (!appId || !restApiKey) {
      return NextResponse.json(
        {
          ok: false,
          skipped: true,
          reason: 'missing_onesignal_rest_api_key',
          message:
            'Lipsește ONESIGNAL_REST_API_KEY în variabilele de mediu ale serverului.',
        },
        { status: 200, headers: NOINDEX_HEADERS }
      );
    }

    const targetUrl = toAbsoluteUrl(rawUrl);
    const defaultIconUrl = `${SITE_URL}/icon-192.png`;
    const resolvedImage =
      rawImage && !/\.svg(\?|$)/i.test(rawImage) ? toAbsoluteUrl(rawImage) : '';

    const preferredSegment = (process.env.ONESIGNAL_SEGMENT || '').trim();
    const candidateSegments = preferredSegment
      ? [preferredSegment]
      : ['Total Users', 'Total Subscriptions', 'Subscribed Users', 'All'];

    let lastResult: { ok: boolean; status: number; data: Record<string, unknown> } | null =
      null;

    for (const segment of candidateSegments) {
      const oneSignalPayload: Record<string, unknown> = {
        app_id: appId,
        target_channel: 'push',
        included_segments: [segment],
        headings: { en: title, ro: title },
        contents: { en: message, ro: message },
        url: targetUrl,
        chrome_web_icon: defaultIconUrl,
        firefox_icon: defaultIconUrl,
      };
      if (resolvedImage) {
        oneSignalPayload.chrome_web_image = resolvedImage;
      }

      const result = await sendToOneSignal(restApiKey, oneSignalPayload);
      lastResult = result;

      const errStr = JSON.stringify(result.data.errors ?? '').toLowerCase();
      if (result.status === 200 && errStr.includes('not subscribed')) {
        return NextResponse.json(
          {
            ok: true,
            sent: false,
            segment,
            recipients: 0,
            message: 'Niciun cititor abonat încă în OneSignal.',
          },
          { status: 200, headers: NOINDEX_HEADERS }
        );
      }

      if (result.ok) {
        return NextResponse.json(
          {
            ok: true,
            sent: true,
            segment,
            notificationId: result.data.id ?? null,
            recipients: result.data.recipients ?? null,
          },
          { status: 200, headers: NOINDEX_HEADERS }
        );
      }

      // Only retry next fallback segment if OneSignal rejected the segment name itself
      const isSegmentNameError =
        result.status === 400 &&
        (errStr.includes('segment') || errStr.includes('included_segments'));
      if (!isSegmentNameError) {
        break;
      }
    }

    return NextResponse.json(
      {
        ok: false,
        error: 'OneSignal API a respins notificarea.',
        details: lastResult?.data?.errors ?? lastResult?.data ?? null,
      },
      { status: 502, headers: NOINDEX_HEADERS }
    );
  } catch (err) {
    console.error('POST /api/push/send error:', err);
    return NextResponse.json(
      { error: 'Eroare internă la trimiterea notificării OneSignal.' },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
