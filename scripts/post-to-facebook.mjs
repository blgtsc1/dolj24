import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dolj24.com').replace(/\/+$/, '');
const GRAPH_VERSION = process.env.FB_GRAPH_VERSION || 'v22.0';
const MIRROR_FILE = path.join(process.cwd(), 'data', 'firestore-mirror.json');
const POSTED_FILE = path.join(process.cwd(), 'data', 'fb-posted.json');

function loadPostedMap() {
  try {
    if (!fs.existsSync(POSTED_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(POSTED_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePostedMap(map) {
  fs.mkdirSync(path.dirname(POSTED_FILE), { recursive: true });
  const tmp = `${POSTED_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf8');
  fs.renameSync(tmp, POSTED_FILE);
}

function toAbsoluteUrl(urlPath) {
  if (!urlPath) return '';
  if (/^https?:\/\//i.test(urlPath)) return urlPath;
  return `${SITE_URL}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
}

function buildHashtags(article) {
  const base = ['#Dolj24', '#Craiova', '#Dolj'];
  if (article.category) {
    const clean = String(article.category)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '');
    if (clean && !base.some((h) => h.toLowerCase() === `#${clean.toLowerCase()}`)) {
      base.push(`#${clean}`);
    }
  }
  return base.join(' ');
}

function buildPayload(article) {
  const slug = String(article.slug || '').trim();
  const articleUrl = toAbsoluteUrl(`/articol/${slug}`);
  const imageUrl = toAbsoluteUrl(article.coverImageUrl || '');
  const title = String(article.title || '').trim();
  const excerpt = String(article.excerpt || '').trim();
  const hashtags = buildHashtags(article);
  const caption = [
    title,
    excerpt ? `\n\n${excerpt}` : '',
    '\n\n👉 Citește articolul complet în primul comentariu.',
    `\n\n${hashtags}`,
  ].join('');
  const commentText = `Citește tot articolul pe Dolj24: ${articleUrl}`;

  return {
    slug,
    title,
    excerpt,
    category: String(article.category || '').trim(),
    hashtags,
    caption,
    imageUrl,
    articleUrl,
    commentText,
  };
}

async function graphPost(endpoint, params) {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}`;
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') body.set(k, String(v));
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(`Meta Graph API (${endpoint}): ${json?.error?.message || `HTTP ${res.status}`}`);
  }
  return json;
}

export async function postArticleToFacebook(article, { force = false, detectOnly = false } = {}) {
  const makeWebhook = process.env.FB_MAKE_WEBHOOK_URL?.trim();
  const pageId = process.env.FB_PAGE_ID?.trim();
  const token = process.env.FB_PAGE_ACCESS_TOKEN?.trim();
  const linkInComment = (process.env.FB_LINK_IN_COMMENT ?? 'true').toLowerCase() !== 'false';

  const data = buildPayload(article);
  if (!data.slug) throw new Error('Articolul nu are slug.');

  const posted = loadPostedMap();
  if (!force && !detectOnly && posted[data.slug]) {
    return { skipped: true, reason: 'Deja postat pe Facebook', previous: posted[data.slug] };
  }

  // Mod principal: Make.com Webhook (postări publice fără Business Verification)
  if (makeWebhook) {
    const res = await fetch(makeWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Make Webhook HTTP ${res.status}: ${text}`);
    }

    if (!detectOnly) {
      posted[data.slug] = {
        mode: 'make-webhook',
        response: text.slice(0, 120),
        url: data.articleUrl,
        postedAt: new Date().toISOString(),
      };
      savePostedMap(posted);
    }

    return {
      ok: true,
      mode: detectOnly ? 'make-detect' : 'make-webhook',
      response: text,
      url: data.articleUrl,
      imageUrl: data.imageUrl,
    };
  }

  // Fallback: Meta Graph API direct
  if (!pageId || !token) {
    throw new Error('Lipsesc FB_MAKE_WEBHOOK_URL sau FB_PAGE_ID/FB_PAGE_ACCESS_TOKEN din .env.local');
  }

  let postId = null;
  let commentId = null;
  let mode = 'feed';

  if (linkInComment && data.imageUrl) {
    try {
      const photoRes = await graphPost(`${pageId}/photos`, {
        url: data.imageUrl,
        caption: data.caption,
        published: 'true',
        access_token: token,
      });
      postId = photoRes.post_id || photoRes.id;
      mode = 'photo+comment';
      try {
        const commentRes = await graphPost(`${postId}/comments`, {
          message: data.commentText,
          access_token: token,
        });
        commentId = commentRes.id || null;
      } catch (e) {
        console.warn('[FB] Comentariu eșuat:', e.message);
      }
    } catch (e) {
      console.warn('[FB] Upload poză eșuat, trec pe feed:', e.message);
    }
  }

  if (!postId) {
    const feedRes = await graphPost(`${pageId}/feed`, {
      message: [data.title, data.excerpt ? `\n\n${data.excerpt}` : '', `\n\n${data.hashtags}`].join(''),
      link: data.articleUrl,
      access_token: token,
    });
    postId = feedRes.id;
    mode = 'feed';
  }

  posted[data.slug] = { postId, commentId, mode, url: data.articleUrl, postedAt: new Date().toISOString() };
  savePostedMap(posted);
  return { ok: true, mode, postId, commentId, url: data.articleUrl };
}

async function runCli() {
  const args = process.argv.slice(2);
  const slugArg = args.find((a) => a.startsWith('--slug='))?.split('=')[1];
  const force = args.includes('--force');
  const latest = args.includes('--latest');
  const detectOnly = args.includes('--detect');

  if (!slugArg && !latest && !detectOnly) {
    console.log('Utilizare:');
    console.log('  node --env-file=.env.local scripts/post-to-facebook.mjs --detect');
    console.log('  node --env-file=.env.local scripts/post-to-facebook.mjs --latest');
    console.log('  node --env-file=.env.local scripts/post-to-facebook.mjs --slug=slug [--force]');
    process.exit(0);
  }

  if (!fs.existsSync(MIRROR_FILE)) {
    throw new Error(`Lipsește ${MIRROR_FILE}.`);
  }

  const mirror = JSON.parse(fs.readFileSync(MIRROR_FILE, 'utf8'));
  const articles = Array.isArray(mirror.articles) ? mirror.articles : [];
  if (articles.length === 0) throw new Error('Nu există articole în firestore-mirror.json.');

  let target = null;
  if (slugArg) {
    target = articles.find((a) => a.slug === slugArg);
    if (!target) throw new Error(`Nu am găsit slug: ${slugArg}`);
  } else if (detectOnly) {
    target = articles[0];
  } else {
    const posted = loadPostedMap();
    target = articles.find((a) => !posted[a.slug]) || (force ? articles[0] : null);
    if (!target) {
      console.log('Toate articolele recente sunt deja postate pe Facebook.');
      process.exit(0);
    }
  }

  const result = await postArticleToFacebook(target, { force, detectOnly });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((err) => {
    console.error('[FB ERROR]', err.message);
    process.exit(1);
  });
}
