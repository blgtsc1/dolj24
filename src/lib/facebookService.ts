import fs from 'node:fs';
import path from 'node:path';

export type FacebookMode =
  | 'graph'
  | 'graph_then_webhook'
  | 'webhook_then_graph'
  | 'webhook'
  | 'disabled';

export interface FacebookStoredConfig {
  mode?: FacebookMode;
  autoPostOnPublish?: boolean;
  linkInComment?: boolean;
  graphVersion?: string;
  pageId?: string;
  pageAccessToken?: string;
  makeWebhookUrl?: string;
  defaultHashtags?: string;
  commentPrefix?: string;
  updatedAt?: string;
}

export interface FacebookPostedEntry {
  mode: string;
  response?: string;
  postId?: string | null;
  commentId?: string | null;
  url: string;
  postedAt: string;
  fallbackUsed?: boolean;
}

export interface FacebookLogEntry {
  id: string;
  timestamp: string;
  slug: string;
  title: string;
  ok: boolean;
  skipped?: boolean;
  mode: string;
  postId?: string | null;
  commentId?: string | null;
  fallbackUsed?: boolean;
  url?: string;
  error?: string;
  trigger: 'auto' | 'manual' | 'cli';
}

export interface FacebookSafeStatus {
  mode: FacebookMode;
  autoPostOnPublish: boolean;
  linkInComment: boolean;
  graphVersion: string;
  pageId: string;
  pageIdSource: 'config' | 'env' | 'none';
  hasPageAccessToken: boolean;
  pageAccessTokenMask: string;
  tokenSource: 'config' | 'env' | 'none';
  hasWebhookUrl: boolean;
  webhookUrlPreview: string;
  webhookSource: 'config' | 'env' | 'none';
  defaultHashtags: string;
  commentPrefix: string;
  updatedAt: string | null;
}

export interface EffectiveFacebookConfig {
  mode: FacebookMode;
  autoPostOnPublish: boolean;
  linkInComment: boolean;
  graphVersion: string;
  pageId: string;
  pageAccessToken: string;
  makeWebhookUrl: string;
  defaultHashtags: string;
  commentPrefix: string;
}

export interface FacebookConfigPatch {
  mode?: FacebookMode;
  autoPostOnPublish?: boolean;
  linkInComment?: boolean;
  graphVersion?: string;
  pageId?: string;
  pageAccessToken?: string;
  clearPageAccessToken?: boolean;
  makeWebhookUrl?: string;
  clearMakeWebhookUrl?: boolean;
  defaultHashtags?: string;
  commentPrefix?: string;
}

export interface FacebookArticleInput {
  slug: string;
  title: string;
  excerpt?: string;
  category?: string;
  coverImageUrl?: string;
}

export interface FacebookPostResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  previous?: FacebookPostedEntry;
  mode?: string;
  postId?: string | null;
  commentId?: string | null;
  commentWarning?: string;
  response?: string;
  fallbackUsed?: boolean;
  url?: string;
  error?: string;
  status?: number;
}

const VALID_MODES: readonly FacebookMode[] = [
  'graph',
  'graph_then_webhook',
  'webhook_then_graph',
  'webhook',
  'disabled',
];

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dolj24.com').replace(/\/+$/, '');
const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'fb-config.json');
const POSTED_FILE = path.join(DATA_DIR, 'fb-posted.json');
const LOG_FILE = path.join(DATA_DIR, 'fb-log.json');
const MAX_LOG_ENTRIES = 100;

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function loadStoredConfig(): FacebookStoredConfig {
  const parsed = readJsonFile<FacebookStoredConfig>(CONFIG_FILE, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function maskToken(token: string): string {
  const clean = token.trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••';
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

function previewWebhookUrl(rawUrl: string): string {
  const clean = rawUrl.trim();
  if (!clean) return '';
  try {
    const u = new URL(clean);
    return `${u.protocol}//${u.host}/••••`;
  } catch {
    return 'URL configurat (ascuns)';
  }
}

function sanitizeGraphVersion(raw?: string): string {
  const clean = (raw || '').trim();
  return /^v\d+\.\d+$/.test(clean) ? clean : 'v22.0';
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function toAbsoluteUrl(urlPath: string): string {
  if (!urlPath) return '';
  if (/^https?:\/\//i.test(urlPath)) return urlPath;
  return `${SITE_URL}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
}

export function resolveEffectiveFacebookConfig(): EffectiveFacebookConfig {
  const stored = loadStoredConfig();

  const pageId = stored.pageId?.trim() || process.env.FB_PAGE_ID?.trim() || '';
  const pageAccessToken =
    stored.pageAccessToken?.trim() || process.env.FB_PAGE_ACCESS_TOKEN?.trim() || '';
  const makeWebhookUrl =
    stored.makeWebhookUrl?.trim() || process.env.FB_MAKE_WEBHOOK_URL?.trim() || '';
  const graphVersion = sanitizeGraphVersion(
    stored.graphVersion?.trim() || process.env.FB_GRAPH_VERSION?.trim() || 'v22.0'
  );
  const linkInComment =
    typeof stored.linkInComment === 'boolean'
      ? stored.linkInComment
      : (process.env.FB_LINK_IN_COMMENT ?? 'true').toLowerCase() !== 'false';
  const autoPostOnPublish =
    typeof stored.autoPostOnPublish === 'boolean' ? stored.autoPostOnPublish : true;
  const defaultHashtags = stored.defaultHashtags?.trim() || '#Dolj24 #Craiova #Dolj';
  const commentPrefix = stored.commentPrefix?.trim() || 'Citește tot articolul pe Dolj24:';

  let mode: FacebookMode;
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

export function getSafeFacebookStatus(): FacebookSafeStatus {
  const stored = loadStoredConfig();
  const effective = resolveEffectiveFacebookConfig();

  const pageIdSource: 'config' | 'env' | 'none' = stored.pageId?.trim()
    ? 'config'
    : process.env.FB_PAGE_ID?.trim()
    ? 'env'
    : 'none';
  const tokenSource: 'config' | 'env' | 'none' = stored.pageAccessToken?.trim()
    ? 'config'
    : process.env.FB_PAGE_ACCESS_TOKEN?.trim()
    ? 'env'
    : 'none';
  const webhookSource: 'config' | 'env' | 'none' = stored.makeWebhookUrl?.trim()
    ? 'config'
    : process.env.FB_MAKE_WEBHOOK_URL?.trim()
    ? 'env'
    : 'none';

  return {
    mode: effective.mode,
    autoPostOnPublish: effective.autoPostOnPublish,
    linkInComment: effective.linkInComment,
    graphVersion: effective.graphVersion,
    pageId: effective.pageId,
    pageIdSource,
    hasPageAccessToken: Boolean(effective.pageAccessToken),
    pageAccessTokenMask: maskToken(effective.pageAccessToken),
    tokenSource,
    hasWebhookUrl: Boolean(effective.makeWebhookUrl),
    webhookUrlPreview: previewWebhookUrl(effective.makeWebhookUrl),
    webhookSource,
    defaultHashtags: effective.defaultHashtags,
    commentPrefix: effective.commentPrefix,
    updatedAt: stored.updatedAt || null,
  };
}

export function saveFacebookConfig(patch: FacebookConfigPatch): FacebookSafeStatus {
  const current = loadStoredConfig();
  const next: FacebookStoredConfig = { ...current };

  if (patch.mode && VALID_MODES.includes(patch.mode)) {
    next.mode = patch.mode;
  }
  if (typeof patch.autoPostOnPublish === 'boolean') {
    next.autoPostOnPublish = patch.autoPostOnPublish;
  }
  if (typeof patch.linkInComment === 'boolean') {
    next.linkInComment = patch.linkInComment;
  }
  if (typeof patch.graphVersion === 'string') {
    next.graphVersion = sanitizeGraphVersion(patch.graphVersion);
  }
  if (typeof patch.pageId === 'string') {
    const clean = patch.pageId.trim();
    if (clean) next.pageId = clean;
    else delete next.pageId;
  }

  if (patch.clearPageAccessToken === true) {
    delete next.pageAccessToken;
  } else if (typeof patch.pageAccessToken === 'string' && patch.pageAccessToken.trim()) {
    next.pageAccessToken = patch.pageAccessToken.trim();
  }

  if (patch.clearMakeWebhookUrl === true) {
    delete next.makeWebhookUrl;
  } else if (typeof patch.makeWebhookUrl === 'string' && patch.makeWebhookUrl.trim()) {
    const cleanUrl = patch.makeWebhookUrl.trim();
    if (!isValidHttpUrl(cleanUrl)) {
      throw new Error('URL-ul webhook trebuie să înceapă cu http:// sau https://.');
    }
    next.makeWebhookUrl = cleanUrl;
  }

  if (typeof patch.defaultHashtags === 'string') {
    const clean = patch.defaultHashtags.trim().slice(0, 200);
    if (clean) next.defaultHashtags = clean;
    else delete next.defaultHashtags;
  }
  if (typeof patch.commentPrefix === 'string') {
    const clean = patch.commentPrefix.trim().slice(0, 200);
    if (clean) next.commentPrefix = clean;
    else delete next.commentPrefix;
  }

  next.updatedAt = new Date().toISOString();
  writeJsonAtomic(CONFIG_FILE, next);
  return getSafeFacebookStatus();
}

export function loadPostedMap(): Record<string, FacebookPostedEntry> {
  const parsed = readJsonFile<Record<string, FacebookPostedEntry>>(POSTED_FILE, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function savePostedMap(map: Record<string, FacebookPostedEntry>): void {
  writeJsonAtomic(POSTED_FILE, map);
}

export function removePostedSlug(slug: string): boolean {
  const clean = slug.trim();
  if (!clean) return false;
  const map = loadPostedMap();
  if (!(clean in map)) return false;
  delete map[clean];
  savePostedMap(map);
  return true;
}

export function loadFacebookLogs(limit = 50): FacebookLogEntry[] {
  const list = readJsonFile<FacebookLogEntry[]>(LOG_FILE, []);
  if (!Array.isArray(list)) return [];
  const cap = Math.max(1, Math.min(MAX_LOG_ENTRIES, Math.floor(limit)));
  return list.slice(0, cap);
}

export function appendFacebookLog(entry: Omit<FacebookLogEntry, 'id' | 'timestamp'>): void {
  const current = loadFacebookLogs(MAX_LOG_ENTRIES);
  const fullEntry: FacebookLogEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const next = [fullEntry, ...current].slice(0, MAX_LOG_ENTRIES);
  writeJsonAtomic(LOG_FILE, next);
}

export function clearFacebookLogs(): void {
  writeJsonAtomic(LOG_FILE, []);
}

function buildHashtags(category: string, defaultHashtags: string): string {
  const parts = defaultHashtags
    .split(/\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (p.startsWith('#') ? p : `#${p}`));
  if (category) {
    const clean = category
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '');
    if (clean && !parts.some((h) => h.toLowerCase() === `#${clean.toLowerCase()}`)) {
      parts.push(`#${clean}`);
    }
  }
  return parts.join(' ');
}

function formatMetaErrorMessage(
  endpoint: string,
  status: number,
  err?: { message?: string; code?: number; error_subcode?: number }
): string {
  const baseMsg = err?.message || `HTTP ${status}`;
  const codePart = err?.code ? ` [cod ${err.code}${err.error_subcode ? `/${err.error_subcode}` : ''}]` : '';
  let hint = '';
  if (err?.code === 190) {
    hint = ' — Tokenul a expirat sau este invalid. Generează un nou Page Access Token în Meta Developers.';
  } else if (err?.code === 200 || err?.code === 10) {
    hint = ' — Lipsesc permisiunile pages_manage_posts / pages_read_engagement pe Page Access Token.';
  }
  return `Meta Graph API (${endpoint})${codePart}: ${baseMsg}${hint}`;
}

async function graphPost(
  graphVersion: string,
  endpoint: string,
  params: Record<string, string>
): Promise<{ id?: string; post_id?: string }> {
  const url = `https://graph.facebook.com/${graphVersion}/${endpoint}`;
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) body.set(k, v);
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    id?: string;
    post_id?: string;
    error?: { message?: string; code?: number; error_subcode?: number };
  };
  if (!res.ok || json.error) {
    throw new Error(formatMetaErrorMessage(endpoint, res.status, json.error));
  }
  return json;
}

export async function verifyGraphConnection(override?: {
  pageId?: string;
  pageAccessToken?: string;
  graphVersion?: string;
}): Promise<
  | { ok: true; graphVersion: string; page: { id: string; name: string; link?: string } }
  | { ok: false; error: string }
> {
  const effective = resolveEffectiveFacebookConfig();
  const pageId = override?.pageId?.trim() || effective.pageId;
  const token = override?.pageAccessToken?.trim() || effective.pageAccessToken;
  const graphVersion = sanitizeGraphVersion(override?.graphVersion || effective.graphVersion);

  if (!pageId || !token) {
    return {
      ok: false,
      error: 'Lipsesc FB Page ID sau FB Page Access Token. Completează-le mai jos sau în .env.local.',
    };
  }

  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(
      pageId
    )}?fields=id,name,link&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      name?: string;
      link?: string;
      error?: { message?: string; code?: number; error_subcode?: number };
    };
    if (!res.ok || json.error || !json.id) {
      return {
        ok: false,
        error: formatMetaErrorMessage(`${pageId}`, res.status, json.error),
      };
    }
    return {
      ok: true,
      graphVersion,
      page: {
        id: json.id,
        name: json.name || pageId,
        link: json.link,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Eroare de rețea către graph.facebook.com.';
    return { ok: false, error: msg };
  }
}

interface BuiltPayload {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  hashtags: string;
  caption: string;
  imageUrl: string;
  articleUrl: string;
  commentText: string;
}

function buildPayload(input: FacebookArticleInput, cfg: EffectiveFacebookConfig): BuiltPayload {
  const slug = input.slug.trim();
  const title = input.title.trim();
  const excerpt = (input.excerpt || '').trim();
  const category = (input.category || '').trim();
  const articleUrl = toAbsoluteUrl(`/articol/${slug}`);
  const imageUrl = toAbsoluteUrl((input.coverImageUrl || '').trim());
  const hashtags = buildHashtags(category, cfg.defaultHashtags);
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
    category,
    hashtags,
    caption,
    imageUrl,
    articleUrl,
    commentText,
  };
}

async function postViaGraphApi(
  cfg: EffectiveFacebookConfig,
  payload: BuiltPayload
): Promise<{
  mode: 'photo+comment' | 'feed';
  postId: string | null;
  commentId: string | null;
  commentWarning?: string;
}> {
  if (!cfg.pageId || !cfg.pageAccessToken) {
    throw new Error(
      'Lipsesc FB Page ID sau FB Page Access Token pentru postarea directă prin Meta Graph API.'
    );
  }

  let photoError = '';
  if (cfg.linkInComment && payload.imageUrl) {
    try {
      const photoRes = await graphPost(cfg.graphVersion, `${cfg.pageId}/photos`, {
        url: payload.imageUrl,
        caption: payload.caption,
        published: 'true',
        access_token: cfg.pageAccessToken,
      });
      const postId = photoRes.post_id || photoRes.id || null;
      let commentId: string | null = null;
      let commentWarning: string | undefined;

      if (postId) {
        try {
          const commentRes = await graphPost(cfg.graphVersion, `${postId}/comments`, {
            message: payload.commentText,
            access_token: cfg.pageAccessToken,
          });
          commentId = commentRes.id || null;
        } catch (cErr) {
          commentWarning =
            cErr instanceof Error ? cErr.message : 'Comentariul cu link nu a putut fi adăugat.';
        }
      }

      return { mode: 'photo+comment', postId, commentId, commentWarning };
    } catch (err) {
      photoError = err instanceof Error ? err.message : String(err);
    }
  }

  try {
    const feedRes = await graphPost(cfg.graphVersion, `${cfg.pageId}/feed`, {
      message: [payload.title, payload.excerpt ? `\n\n${payload.excerpt}` : '', `\n\n${payload.hashtags}`].join(''),
      link: payload.articleUrl,
      access_token: cfg.pageAccessToken,
    });
    return { mode: 'feed', postId: feedRes.id || null, commentId: null };
  } catch (err) {
    const feedError = err instanceof Error ? err.message : String(err);
    throw new Error(photoError ? `${feedError} (anterior foto: ${photoError})` : feedError);
  }
}

async function postViaWebhook(
  cfg: EffectiveFacebookConfig,
  payload: BuiltPayload
): Promise<{ mode: 'webhook'; response: string }> {
  if (!cfg.makeWebhookUrl) {
    throw new Error('Lipsește URL-ul webhook (Make.com / alternativ).');
  }
  if (!isValidHttpUrl(cfg.makeWebhookUrl)) {
    throw new Error('URL-ul webhook configurat nu este valid.');
  }

  const res = await fetch(cfg.makeWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Webhook HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return { mode: 'webhook', response: text.slice(0, 120) };
}

export async function postArticleToFacebook(
  input: FacebookArticleInput,
  options: { force?: boolean; trigger?: 'auto' | 'manual' | 'cli' } = {}
): Promise<FacebookPostResult> {
  const trigger = options.trigger || 'auto';
  const force = options.force === true;
  const slug = (input.slug || '').trim();
  const title = (input.title || '').trim();

  if (!slug || !title) {
    return { ok: false, status: 400, error: 'Lipsesc slug sau titlu.' };
  }

  const cfg = resolveEffectiveFacebookConfig();
  const articleUrl = toAbsoluteUrl(`/articol/${slug}`);

  if (cfg.mode === 'disabled') {
    if (trigger === 'auto') {
      return {
        ok: true,
        skipped: true,
        reason: 'Postarea pe Facebook este dezactivată din setări.',
      };
    }
    return {
      ok: false,
      status: 400,
      error: 'Postarea pe Facebook este dezactivată din setări.',
    };
  }

  if (trigger === 'auto' && !cfg.autoPostOnPublish) {
    return {
      ok: true,
      skipped: true,
      reason: 'Auto-postarea la publicare este dezactivată din setări.',
    };
  }

  const posted = loadPostedMap();
  if (!force && posted[slug]) {
    return {
      ok: true,
      skipped: true,
      reason: 'Articolul a fost deja postat pe Facebook.',
      previous: posted[slug],
    };
  }

  const payload = buildPayload(input, cfg);
  let fallbackUsed = false;
  let primaryError = '';

  const recordSuccess = (entry: {
    mode: string;
    postId?: string | null;
    commentId?: string | null;
    commentWarning?: string;
    response?: string;
  }): FacebookPostResult => {
    posted[slug] = {
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      response: entry.response,
      url: articleUrl,
      postedAt: new Date().toISOString(),
      fallbackUsed: fallbackUsed || undefined,
    };
    savePostedMap(posted);
    appendFacebookLog({
      slug,
      title,
      ok: true,
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      fallbackUsed: fallbackUsed || undefined,
      url: articleUrl,
      error: entry.commentWarning ? `Avertisment comentariu: ${entry.commentWarning}` : undefined,
      trigger,
    });
    return {
      ok: true,
      mode: entry.mode,
      postId: entry.postId ?? null,
      commentId: entry.commentId ?? null,
      commentWarning: entry.commentWarning,
      response: entry.response,
      fallbackUsed,
      url: articleUrl,
    };
  };

  const recordFailure = (errorMessage: string): FacebookPostResult => {
    appendFacebookLog({
      slug,
      title,
      ok: false,
      mode: cfg.mode,
      url: articleUrl,
      error: errorMessage,
      trigger,
    });
    return {
      ok: false,
      status: 502,
      error: errorMessage,
      url: articleUrl,
    };
  };

  if (cfg.mode === 'graph') {
    try {
      const res = await postViaGraphApi(cfg, payload);
      return recordSuccess(res);
    } catch (err) {
      return recordFailure(err instanceof Error ? err.message : 'Eroare Meta Graph API.');
    }
  }

  if (cfg.mode === 'graph_then_webhook') {
    try {
      const res = await postViaGraphApi(cfg, payload);
      return recordSuccess(res);
    } catch (err) {
      primaryError = err instanceof Error ? err.message : String(err);
      if (!cfg.makeWebhookUrl) {
        return recordFailure(primaryError);
      }
      fallbackUsed = true;
      try {
        const wbRes = await postViaWebhook(cfg, payload);
        return recordSuccess(wbRes);
      } catch (wbErr) {
        const wbMsg = wbErr instanceof Error ? wbErr.message : String(wbErr);
        return recordFailure(`Graph API: ${primaryError} | Fallback Webhook: ${wbMsg}`);
      }
    }
  }

  if (cfg.mode === 'webhook_then_graph') {
    try {
      const wbRes = await postViaWebhook(cfg, payload);
      return recordSuccess(wbRes);
    } catch (err) {
      primaryError = err instanceof Error ? err.message : String(err);
      if (!cfg.pageId || !cfg.pageAccessToken) {
        return recordFailure(primaryError);
      }
      fallbackUsed = true;
      try {
        const gRes = await postViaGraphApi(cfg, payload);
        return recordSuccess(gRes);
      } catch (gErr) {
        const gMsg = gErr instanceof Error ? gErr.message : String(gErr);
        return recordFailure(`Webhook: ${primaryError} | Fallback Graph API: ${gMsg}`);
      }
    }
  }

  // cfg.mode === 'webhook'
  try {
    const wbRes = await postViaWebhook(cfg, payload);
    return recordSuccess(wbRes);
  } catch (err) {
    return recordFailure(err instanceof Error ? err.message : 'Eroare la webhook.');
  }
}
