import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dolj24.com').replace(/\/+$/, '');
const DATA_DIR = path.join(process.cwd(), 'data');
const MIRROR_FILE = path.join(DATA_DIR, 'firestore-mirror.json');
const CONFIG_FILE = path.join(DATA_DIR, 'fb-config.json');
const POSTED_FILE = path.join(DATA_DIR, 'fb-posted.json');
const LOG_FILE = path.join(DATA_DIR, 'fb-log.json');
const MAX_LOG_ENTRIES = 100;
const VALID_MODES = ['graph', 'graph_then_webhook', 'webhook_then_graph', 'webhook', 'disabled'];

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function loadPostedMap() {
  const parsed = readJson(POSTED_FILE, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function savePostedMap(map) {
  writeJsonAtomic(POSTED_FILE, map);
}

function appendLog(entry) {
  const current = readJson(LOG_FILE, []);
  const list = Array.isArray(current) ? current : [];
  const full = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  writeJsonAtomic(LOG_FILE, [full, ...list].slice(0, MAX_LOG_ENTRIES));
}

function sanitizeGraphVersion(raw) {
  const clean = String(raw || '').trim();
  return /^v\d+\.\d+$/.test(clean) ? clean : 'v22.0';
}

export function resolveFacebookConfig() {
  const storedRaw = readJson(CONFIG_FILE, {});
  const stored = storedRaw && typeof storedRaw === 'object' ? storedRaw : {};

  const pageId = String(stored.pageId || process.env.FB_PAGE_ID || '').trim();
  const pageAccessToken = String(
    stored.pageAccessToken || process.env.FB_PAGE_ACCESS_TOKEN || ''
  ).trim();
  const makeWebhookUrl = String(
    stored.makeWebhookUrl || process.env.FB_MAKE_WEBHOOK_URL || ''
  ).trim();
  const graphVersion = sanitizeGraphVersion(
    stored.graphVersion || process.env.FB_GRAPH_VERSION || 'v22.0'
  );
  const linkInComment =
    typeof stored.linkInComment === 'boolean'
      ? stored.linkInComment
      : (process.env.FB_LINK_IN_COMMENT ?? 'true').toLowerCase() !== 'false';
  const autoPostOnPublish =
    typeof stored.autoPostOnPublish === 'boolean' ? stored.autoPostOnPublish : true;
  const defaultHashtags = String(stored.defaultHashtags || '#Dolj24 #Craiova #Dolj').trim();
  const commentPrefix = String(
    stored.commentPrefix || 'Citește tot articolul pe Dolj24:'
  ).trim();

  let mode;
  if (stored.mode && VALID_MODES.includes(stored.mode)) {
    mode = stored.mode;
  } else if (pageId && pageAccessToken) {
    mode = 'graph';
  } else if (makeWebhookUrl) {
    mode = 'webhook_then_graph';
  } else {
    mode = 'graph';
  }

  return {
    mode,
    autoPostOnPublish,
    linkInComment,
    graphVersion,
    pageId,
    pageAccessToken,
    makeWebhookUrl,
    defaultHashtags,
    commentPrefix,
  };
}

export function isFacebookConfigured() {
  const cfg = resolveFacebookConfig();
  if (cfg.mode === 'disabled' || !cfg.autoPostOnPublish) return false;
  const hasGraph = Boolean(cfg.pageId && cfg.pageAccessToken);
  const hasWebhook = Boolean(cfg.makeWebhookUrl);
  if (cfg.mode === 'graph') return hasGraph;
  if (cfg.mode === 'webhook') return hasWebhook;
  return hasGraph || hasWebhook;
}

function toAbsoluteUrl(urlPath) {
  if (!urlPath) return '';
  if (/^https?:\/\//i.test(urlPath)) return urlPath;
  return `${SITE_URL}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
}

function buildHashtags(article, defaultHashtags) {
  const base = defaultHashtags
    .split(/\s+/)
    .map((h) => h.trim())
    .filter(Boolean)
    .map((h) => (h.startsWith('#') ? h : `#${h}`));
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

function buildPayload(article, cfg) {
  const slug = String(article.slug || '').trim();
  const articleUrl = toAbsoluteUrl(`/articol/${slug}`);
  const imageUrl = toAbsoluteUrl(article.coverImageUrl || '');
  const title = String(article.title || '').trim();
  const excerpt = String(article.excerpt || '').trim();
  const hashtags = buildHashtags(article, cfg.defaultHashtags);
  const caption = [
    title,
    excerpt ? `\n\n${excerpt}` : '',
    '\n\n👉 Citește articolul complet în primul comentariu.',
    `\n\n${hashtags}`,
  ].join('');
  const commentText = `${cfg.commentPrefix} ${articleUrl}`;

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

function formatMetaError(endpoint, status, err) {
  const baseMsg = err?.message || `HTTP ${status}`;
  const codePart = err?.code
    ? ` [cod ${err.code}${err.error_subcode ? `/${err.error_subcode}` : ''}]`
    : '';
  let hint = '';
  if (err?.code === 190) {
    hint = ' — Tokenul a expirat sau este invalid.';
  } else if (err?.code === 200 || err?.code === 10) {
    hint = ' — Lipsesc permisiunile pages_manage_posts / pages_read_engagement.';
  }
  return `Meta Graph API (${endpoint})${codePart}: ${baseMsg}${hint}`;
}

async function graphPost(graphVersion, endpoint, params) {
  const url = `https://graph.facebook.com/${graphVersion}/${endpoint}`;
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') body.set(k, String(v));
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    throw new Error(formatMetaError(endpoint, res.status, json.error));
  }
  return json;
}

async function postViaGraphApi(cfg, data) {
  if (!cfg.pageId || !cfg.pageAccessToken) {
    throw new Error('Lipsesc FB_PAGE_ID sau FB_PAGE_ACCESS_TOKEN (din Admin sau .env.local).');
  }

  let photoError = '';
  if (cfg.linkInComment && data.imageUrl) {
    try {
      const photoRes = await graphPost(cfg.graphVersion, `${cfg.pageId}/photos`, {
        url: data.imageUrl,
        caption: data.caption,
        published: 'true',
        access_token: cfg.pageAccessToken,
      });
      const postId = photoRes.post_id || photoRes.id || null;
      let commentId = null;
      let commentWarning;
      if (postId) {
        try {
          const commentRes = await graphPost(cfg.graphVersion, `${postId}/comments`, {
            message: data.commentText,
            access_token: cfg.pageAccessToken,
          });
          commentId = commentRes.id || null;
        } catch (e) {
          commentWarning = e.message;
          console.warn('[FB] Comentariu eșuat:', e.message);
        }
      }
      return { mode: 'photo+comment', postId, commentId, commentWarning };
    } catch (e) {
      photoError = e.message;
      console.warn('[FB] Upload poză eșuat, trec pe feed:', e.message);
    }
  }

  try {
    const feedRes = await graphPost(cfg.graphVersion, `${cfg.pageId}/feed`, {
      message: [data.title, data.excerpt ? `\n\n${data.excerpt}` : '', `\n\n${data.hashtags}`].join(
        ''
      ),
      link: data.articleUrl,
      access_token: cfg.pageAccessToken,
    });
    return { mode: 'feed', postId: feedRes.id || null, commentId: null };
  } catch (e) {
    throw new Error(photoError ? `${e.message} (anterior foto: ${photoError})` : e.message);
  }
}

async function postViaWebhook(cfg, data) {
  if (!cfg.makeWebhookUrl) {
    throw new Error('Lipsește URL-ul webhook (Make.com / alternativ).');
  }
  const res = await fetch(cfg.makeWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Webhook HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return { mode: 'webhook', response: text.slice(0, 120) };
}

export async function postArticleToFacebook(article, { force = false, detectOnly = false } = {}) {
  const cfg = resolveFacebookConfig();
  const data = buildPayload(article, cfg);
  if (!data.slug) throw new Error('Articolul nu are slug.');

  if (cfg.mode === 'disabled') {
    return { ok: true, skipped: true, reason: 'Postarea pe Facebook este dezactivată din setări.' };
  }

  const posted = loadPostedMap();
  if (!force && !detectOnly && posted[data.slug]) {
    return { ok: true, skipped: true, reason: 'Deja postat pe Facebook', previous: posted[data.slug] };
  }

  if (detectOnly) {
    return {
      ok: true,
      mode: `detect:${cfg.mode}`,
      hasGraph: Boolean(cfg.pageId && cfg.pageAccessToken),
      hasWebhook: Boolean(cfg.makeWebhookUrl),
      url: data.articleUrl,
      imageUrl: data.imageUrl,
    };
  }

  let fallbackUsed = false;

  const commitSuccess = (entry) => {
    posted[data.slug] = {
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      response: entry.response,
      url: data.articleUrl,
      postedAt: new Date().toISOString(),
      fallbackUsed: fallbackUsed || undefined,
    };
    savePostedMap(posted);
    appendLog({
      slug: data.slug,
      title: data.title,
      ok: true,
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      fallbackUsed: fallbackUsed || undefined,
      url: data.articleUrl,
      error: entry.commentWarning ? `Avertisment comentariu: ${entry.commentWarning}` : undefined,
      trigger: 'cli',
    });
    return {
      ok: true,
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      response: entry.response,
      fallbackUsed,
      url: data.articleUrl,
    };
  };

  const commitFailure = (message) => {
    appendLog({
      slug: data.slug,
      title: data.title,
      ok: false,
      mode: cfg.mode,
      url: data.articleUrl,
      error: message,
      trigger: 'cli',
    });
    throw new Error(message);
  };

  if (cfg.mode === 'graph') {
    try {
      return commitSuccess(await postViaGraphApi(cfg, data));
    } catch (err) {
      commitFailure(err.message);
    }
  }

  if (cfg.mode === 'graph_then_webhook') {
    try {
      return commitSuccess(await postViaGraphApi(cfg, data));
    } catch (err) {
      if (!cfg.makeWebhookUrl) commitFailure(err.message);
      fallbackUsed = true;
      try {
        return commitSuccess(await postViaWebhook(cfg, data));
      } catch (wbErr) {
        commitFailure(`Graph API: ${err.message} | Fallback Webhook: ${wbErr.message}`);
      }
    }
  }

  if (cfg.mode === 'webhook_then_graph') {
    try {
      return commitSuccess(await postViaWebhook(cfg, data));
    } catch (err) {
      if (!cfg.pageId || !cfg.pageAccessToken) commitFailure(err.message);
      fallbackUsed = true;
      try {
        return commitSuccess(await postViaGraphApi(cfg, data));
      } catch (gErr) {
        commitFailure(`Webhook: ${err.message} | Fallback Graph API: ${gErr.message}`);
      }
    }
  }

  try {
    return commitSuccess(await postViaWebhook(cfg, data));
  } catch (err) {
    commitFailure(err.message);
  }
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
