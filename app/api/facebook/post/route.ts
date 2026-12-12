import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';

export const dynamic = 'force-dynamic';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dolj24.com').replace(/\/+$/, '');
const GRAPH_VERSION = process.env.FB_GRAPH_VERSION || 'v22.0';
const POSTED_FILE = path.join(process.cwd(), 'data', 'fb-posted.json');

interface PostedEntry {
  mode: string;
  response?: string;
  postId?: string | null;
  commentId?: string | null;
  url: string;
  postedAt: string;
}

function loadPostedMap(): Record<string, PostedEntry> {
  try {
    if (!fs.existsSync(POSTED_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(POSTED_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PostedEntry>) : {};
  } catch {
    return {};
  }
}

function savePostedMap(map: Record<string, PostedEntry>) {
  fs.mkdirSync(path.dirname(POSTED_FILE), { recursive: true });
  const tmp = `${POSTED_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf8');
  fs.renameSync(tmp, POSTED_FILE);
}

function toAbsoluteUrl(urlPath: string): string {
  if (!urlPath) return '';
  if (/^https?:\/\//i.test(urlPath)) return urlPath;
  return `${SITE_URL}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
}

function buildHashtags(category: string): string {
  const base = ['#Dolj24', '#Craiova', '#Dolj'];
  if (category) {
    const clean = category
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '');
    if (clean && !base.some((h) => h.toLowerCase() === `#${clean.toLowerCase()}`)) {
      base.push(`#${clean}`);
    }
  }
  return base.join(' ');
}

async function graphPost(endpoint: string, params: Record<string, string>) {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}`;
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) body.set(k, v);
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json()) as { id?: string; post_id?: string; error?: { message?: string } };
  if (!res.ok || json.error) {
    throw new Error(`Meta Graph API (${endpoint}): ${json?.error?.message || `HTTP ${res.status}`}`);
  }
  return json;
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  try {
    const body = (await req.json()) as {
      slug?: unknown;
      title?: unknown;
      excerpt?: unknown;
      category?: unknown;
      coverImageUrl?: unknown;
      force?: unknown;
    };

    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const coverImageUrl = typeof body.coverImageUrl === 'string' ? body.coverImageUrl.trim() : '';
    const force = body.force === true;

    if (!slug || !title) {
      return NextResponse.json({ error: 'Lipsesc slug sau titlu.' }, { status: 400 });
    }

    const posted = loadPostedMap();
    if (!force && posted[slug]) {
      return NextResponse.json({ ok: true, skipped: true, previous: posted[slug] });
    }

    const articleUrl = toAbsoluteUrl(`/articol/${slug}`);
    const imageUrl = toAbsoluteUrl(coverImageUrl);
    const hashtags = buildHashtags(category);
    const caption = [
      title,
      excerpt ? `\n\n${excerpt}` : '',
      '\n\n👉 Citește articolul complet în primul comentariu.',
      `\n\n${hashtags}`,
    ].join('');
    const commentText = `Citește tot articolul pe Dolj24: ${articleUrl}`;

    const makeWebhook = process.env.FB_MAKE_WEBHOOK_URL?.trim();
    const pageId = process.env.FB_PAGE_ID?.trim();
    const token = process.env.FB_PAGE_ACCESS_TOKEN?.trim();
    const linkInComment = (process.env.FB_LINK_IN_COMMENT ?? 'true').toLowerCase() !== 'false';

    if (makeWebhook) {
      const res = await fetch(makeWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          title,
          excerpt,
          category,
          hashtags,
          caption,
          imageUrl,
          articleUrl,
          commentText,
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        return NextResponse.json(
          { error: `Make Webhook HTTP ${res.status}: ${text}` },
          { status: 502 }
        );
      }
      posted[slug] = {
        mode: 'make-webhook',
        response: text.slice(0, 120),
        url: articleUrl,
        postedAt: new Date().toISOString(),
      };
      savePostedMap(posted);
      return NextResponse.json({ ok: true, mode: 'make-webhook', response: text, url: articleUrl });
    }

    if (!pageId || !token) {
      return NextResponse.json(
        { error: 'Lipsesc FB_MAKE_WEBHOOK_URL sau FB_PAGE_ID/FB_PAGE_ACCESS_TOKEN.' },
        { status: 500 }
      );
    }

    let postId: string | null = null;
    let commentId: string | null = null;
    let mode = 'feed';

    if (linkInComment && imageUrl) {
      try {
        const photoRes = await graphPost(`${pageId}/photos`, {
          url: imageUrl,
          caption,
          published: 'true',
          access_token: token,
        });
        postId = photoRes.post_id || photoRes.id || null;
        mode = 'photo+comment';
        if (postId) {
          try {
            const commentRes = await graphPost(`${postId}/comments`, {
              message: commentText,
              access_token: token,
            });
            commentId = commentRes.id || null;
          } catch {}
        }
      } catch {}
    }

    if (!postId) {
      const feedRes = await graphPost(`${pageId}/feed`, {
        message: [title, excerpt ? `\n\n${excerpt}` : '', `\n\n${hashtags}`].join(''),
        link: articleUrl,
        access_token: token,
      });
      postId = feedRes.id || null;
      mode = 'feed';
    }

    posted[slug] = {
      postId,
      commentId,
      mode,
      url: articleUrl,
      postedAt: new Date().toISOString(),
    };
    savePostedMap(posted);
    return NextResponse.json({ ok: true, mode, postId, commentId, url: articleUrl });
  } catch (err) {
    console.error('POST /api/facebook/post error:', err);
    return NextResponse.json({ error: 'Eroare la trimiterea pe Facebook.' }, { status: 500 });
  }
}
