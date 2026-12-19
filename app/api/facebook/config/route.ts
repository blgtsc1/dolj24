import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import {
  clearFacebookLogs,
  getSafeFacebookStatus,
  loadFacebookLogs,
  loadPostedMap,
  removePostedSlug,
  saveFacebookConfig,
  type FacebookMode,
} from '@/src/lib/facebookService';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

const VALID_MODES = new Set<FacebookMode>([
  'graph',
  'graph_then_webhook',
  'webhook_then_graph',
  'webhook',
  'disabled',
]);

export async function GET(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  return NextResponse.json(
    {
      config: getSafeFacebookStatus(),
      logs: loadFacebookLogs(40),
      postedMap: loadPostedMap(),
    },
    { headers: HEADERS }
  );
}

export async function PUT(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Date invalide.' }, { status: 400, headers: HEADERS });
    }

    const mode =
      typeof body.mode === 'string' && VALID_MODES.has(body.mode as FacebookMode)
        ? (body.mode as FacebookMode)
        : undefined;

    const config = saveFacebookConfig({
      mode,
      autoPostOnPublish:
        typeof body.autoPostOnPublish === 'boolean' ? body.autoPostOnPublish : undefined,
      linkInComment: typeof body.linkInComment === 'boolean' ? body.linkInComment : undefined,
      graphVersion: typeof body.graphVersion === 'string' ? body.graphVersion : undefined,
      pageId: typeof body.pageId === 'string' ? body.pageId : undefined,
      pageAccessToken: typeof body.pageAccessToken === 'string' ? body.pageAccessToken : undefined,
      clearPageAccessToken: body.clearPageAccessToken === true,
      makeWebhookUrl: typeof body.makeWebhookUrl === 'string' ? body.makeWebhookUrl : undefined,
      clearMakeWebhookUrl: body.clearMakeWebhookUrl === true,
      defaultHashtags: typeof body.defaultHashtags === 'string' ? body.defaultHashtags : undefined,
      commentPrefix: typeof body.commentPrefix === 'string' ? body.commentPrefix : undefined,
    });

    return NextResponse.json({ ok: true, config }, { headers: HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Eroare la salvarea setărilor Facebook.';
    return NextResponse.json({ error: message }, { status: 400, headers: HEADERS });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const slug = searchParams.get('slug');

  if (action === 'clear-logs') {
    clearFacebookLogs();
    return NextResponse.json({ ok: true }, { headers: HEADERS });
  }

  if (slug) {
    const removed = removePostedSlug(slug);
    return NextResponse.json({ ok: true, removed }, { headers: HEADERS });
  }

  return NextResponse.json(
    { error: 'Parametru invalid. Folosește ?action=clear-logs sau ?slug=...' },
    { status: 400, headers: HEADERS }
  );
}
