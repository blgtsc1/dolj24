import { getArticleVideo } from '@/src/lib/videoStore';
import fs from 'node:fs';
import path from 'node:path';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { isFirebaseConfigured } from './firebaseConfig';
import {
  DEMO_PAGES,
  DEMO_SETTINGS,
  type ArticleRecord,
  type CategoryRecord,
  type NavItemRecord,
  type PageRecord,
  type SiteSettingsRecord,
  type TickerMessageRecord,
} from '@/src/data/mock';
import { normalizeAuthorName, slugifyRo } from './slugify';

export interface MirrorCommentRow {
  id: string;
  articleId: string;
  authorName: string;
  authorUid: string;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtIso: string;
}

export interface MirrorPushAlert {
  id: string;
  title: string;
  body: string;
  url: string;
  imageUrl?: string;
}

export interface FirestoreMirrorData {
  syncedAt: string;
  articles: ArticleRecord[];
  categories: CategoryRecord[];
  pages: PageRecord[];
  navigation: NavItemRecord[];
  tickerMessages: TickerMessageRecord[];
  settings: SiteSettingsRecord | null;
  redirects: Record<string, string>;
  commentsByArticle: Record<string, MirrorCommentRow[]>;
  latestPush: MirrorPushAlert | null;
  snapshots: {
    bnr: Record<string, unknown>[];
    gold: Record<string, unknown>[];
  };
}

export interface SyncResult {
  ok: boolean;
  skipped?: boolean;
  syncedAt: string | null;
  counts: {
    articles: number;
    categories: number;
    pages: number;
    navigation: number;
    tickerMessages: number;
    comments: number;
    redirects: number;
    bnrSnapshots: number;
    goldSnapshots: number;
  };
  errors: string[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const MIRROR_FILE = path.join(DATA_DIR, 'firestore-mirror.json');
const MIN_SYNC_GAP_MS = 15 * 1000;
const AUTO_RETRY_GAP_MS = 15 * 60 * 1000;

interface MirrorState {
  data: FirestoreMirrorData | null;
  diskChecked: boolean;
  lastSyncAttemptAt: number;
  inFlight: Promise<SyncResult> | null;
}

const g = globalThis as unknown as { __dolj24MirrorState?: MirrorState };
const state: MirrorState =
  g.__dolj24MirrorState ??
  (g.__dolj24MirrorState = {
    data: null,
    diskChecked: false,
    lastSyncAttemptAt: 0,
    inFlight: null,
  });

function toIsoString(val: unknown, fallback: string): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

function mapArticleDoc(id: string, data: Record<string, unknown>): ArticleRecord {
  const now = new Date().toISOString();
  const category = String(data.category || 'Local');
  return {
    id,
    slug: String(data.slug || id),
    title: String(data.title || 'Fără titlu'),
    excerpt: String(data.excerpt || ''),
    body: String(data.body || ''),
    category,
    categorySlug: String(data.categorySlug || slugifyRo(category)),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    coverImageUrl: String(data.coverImageUrl || '/media/dolj-craiova-center.jpg'),
    coverImageAlt: String(data.coverImageAlt || data.title || 'Dolj24'),
    coverImageWidth: typeof data.coverImageWidth === 'number' ? data.coverImageWidth : 1408,
    coverImageHeight: typeof data.coverImageHeight === 'number' ? data.coverImageHeight : 768,
    authorName: normalizeAuthorName(data.authorName ? String(data.authorName) : undefined),
    status: (data.status as ArticleRecord['status']) || 'published',
    publishedAt: toIsoString(data.publishedAt, now),
    updatedAt: toIsoString(data.updatedAt, toIsoString(data.publishedAt, now)),
    commentsEnabled: data.commentsEnabled !== false,
    metaTitle: data.metaTitle ? String(data.metaTitle) : undefined,
    metaDescription: data.metaDescription ? String(data.metaDescription) : undefined,
    videoUrl: data.videoUrl ? String(data.videoUrl) : getArticleVideo(String(data.slug || id))?.videoUrl,
    videoType:
      data.videoType === 'youtube' ||
      data.videoType === 'mp4' ||
      data.videoType === 'hls' ||
      data.videoType === 'embed'
        ? data.videoType
        : getArticleVideo(String(data.slug || id))?.videoType,
    sourceUrl: data.sourceUrl ? String(data.sourceUrl) : getArticleVideo(String(data.slug || id))?.sourceUrl,
    views24h: typeof data.views24h === 'number' ? data.views24h : 0,
    viewsTotal: typeof data.viewsTotal === 'number' ? data.viewsTotal : 0,
  };
}

export function getMirrorDataSync(): FirestoreMirrorData | null {
  if (state.data) return state.data;
  if (state.diskChecked) return null;
  state.diskChecked = true;
  try {
    if (!fs.existsSync(MIRROR_FILE)) return null;
    const raw = fs.readFileSync(MIRROR_FILE, 'utf8');
    const parsed = JSON.parse(raw) as FirestoreMirrorData;
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.articles)) {
      state.data = parsed;
      return parsed;
    }
  } catch {
    // Ignore unreadable mirror
  }
  return null;
}

export async function ensureMirrorLoaded(): Promise<FirestoreMirrorData | null> {
  const existing = getMirrorDataSync();
  if (existing && existing.articles.length > 0) {
    return existing;
  }
  if (!isFirebaseConfigured) {
    return existing;
  }
  const now = Date.now();
  if (now - state.lastSyncAttemptAt >= AUTO_RETRY_GAP_MS) {
    await syncFirestoreMirror({ force: true });
  }
  return getMirrorDataSync();
}

function buildCounts(data: FirestoreMirrorData | null): SyncResult['counts'] {
  if (!data) {
    return {
      articles: 0,
      categories: 0,
      pages: 0,
      navigation: 0,
      tickerMessages: 0,
      comments: 0,
      redirects: 0,
      bnrSnapshots: 0,
      goldSnapshots: 0,
    };
  }
  const commentsTotal = Object.values(data.commentsByArticle || {}).reduce(
    (sum, arr) => sum + arr.length,
    0
  );
  return {
    articles: data.articles.length,
    categories: data.categories.length,
    pages: data.pages.length,
    navigation: data.navigation.length,
    tickerMessages: data.tickerMessages.length,
    comments: commentsTotal,
    redirects: Object.keys(data.redirects || {}).length,
    bnrSnapshots: data.snapshots?.bnr?.length || 0,
    goldSnapshots: data.snapshots?.gold?.length || 0,
  };
}

export function getMirrorStatus() {
  const data = getMirrorDataSync();
  return {
    ready: Boolean(data && data.articles.length > 0),
    fileExists: fs.existsSync(MIRROR_FILE),
    syncedAt: data?.syncedAt || null,
    counts: buildCounts(data),
  };
}

export async function syncFirestoreMirror(options?: { force?: boolean }): Promise<SyncResult> {
  const prev = getMirrorDataSync();
  if (!isFirebaseConfigured) {
    return {
      ok: false,
      skipped: true,
      syncedAt: prev?.syncedAt || null,
      counts: buildCounts(prev),
      errors: [],
    };
  }

  if (state.inFlight) {
    return state.inFlight;
  }

  const now = Date.now();
  if (!options?.force && prev && now - state.lastSyncAttemptAt < MIN_SYNC_GAP_MS) {
    return {
      ok: true,
      skipped: true,
      syncedAt: prev.syncedAt,
      counts: buildCounts(prev),
      errors: [],
    };
  }

  if (options?.force && prev && now - state.lastSyncAttemptAt < 5000) {
    return {
      ok: true,
      skipped: true,
      syncedAt: prev.syncedAt,
      counts: buildCounts(prev),
      errors: [],
    };
  }

  state.lastSyncAttemptAt = now;

  const task = (async (): Promise<SyncResult> => {
    const errors: string[] = [];
    let anySuccess = false;

    const next: FirestoreMirrorData = prev
      ? {
          ...prev,
          snapshots: {
            bnr: prev.snapshots?.bnr || [],
            gold: prev.snapshots?.gold || [],
          },
        }
      : {
          syncedAt: '',
          articles: [],
          categories: [],
          pages: [],
          navigation: [],
          tickerMessages: [],
          settings: null,
          redirects: {},
          commentsByArticle: {},
          latestPush: null,
          snapshots: { bnr: [], gold: [] },
        };

    const recordError = (label: string, err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${label}: ${msg.slice(0, 140)}`);
    };

    try {
      const snap = await getDocs(
        query(collection(db, 'articles'), where('status', '==', 'published'), limit(2000))
      );
      const items = snap.docs.map((d) =>
        mapArticleDoc(d.id, d.data() as Record<string, unknown>)
      );
      items.sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      if (items.length > 0 || !prev || prev.articles.length === 0) {
        next.articles = items;
      }
      anySuccess = true;
    } catch (err) {
      recordError('articles', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'categories'), where('visible', '==', true), limit(40))
      );
      if (!snap.empty) {
        const cats: CategoryRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            slug: String(data.slug || d.id),
            name: String(data.name || d.id),
            intro: String(data.intro || ''),
            metaTitle: data.metaTitle ? String(data.metaTitle) : undefined,
            metaDescription: data.metaDescription ? String(data.metaDescription) : undefined,
            order: typeof data.order === 'number' ? data.order : 99,
            visible: data.visible !== false,
          };
        });
        cats.sort((a, b) => a.order - b.order);
        next.categories = cats;
      }
      anySuccess = true;
    } catch (err) {
      recordError('categories', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'pages'), where('status', '==', 'published'), limit(50))
      );
      const map = new Map<string, PageRecord>();
      for (const p of DEMO_PAGES) map.set(p.slug, p);
      for (const d of snap.docs) {
        const data = d.data();
        const slug = String(data.slug || d.id);
        map.set(slug, {
          id: d.id,
          slug,
          title: String(data.title || slug),
          body: String(data.body || ''),
          metaTitle: data.metaTitle ? String(data.metaTitle) : undefined,
          metaDescription: data.metaDescription ? String(data.metaDescription) : undefined,
          status: (data.status as PageRecord['status']) || 'published',
          updatedAt: toIsoString(data.updatedAt, new Date().toISOString()),
        });
      }
      next.pages = Array.from(map.values());
      anySuccess = true;
    } catch (err) {
      recordError('pages', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'navigation'), where('visible', '==', true), limit(40))
      );
      if (!snap.empty) {
        const items: NavItemRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            label: String(data.label || ''),
            href: String(data.href || '/'),
            order: typeof data.order === 'number' ? data.order : 99,
            visible: data.visible !== false,
            location: data.location === 'footer' ? 'footer' : 'header',
          };
        });
        items.sort((a, b) => a.order - b.order);
        next.navigation = items;
      }
      anySuccess = true;
    } catch (err) {
      recordError('navigation', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'tickerMessages'), where('active', '==', true), limit(25))
      );
      const items: TickerMessageRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          text: String(data.text || ''),
          href: data.href ? String(data.href) : undefined,
          order: typeof data.order === 'number' ? data.order : 99,
          active: data.active !== false,
        };
      });
      items.sort((a, b) => a.order - b.order);
      next.tickerMessages = items;
      anySuccess = true;
    } catch (err) {
      recordError('tickerMessages', err);
    }

    try {
      const snap = await getDoc(doc(db, 'settings', 'site'));
      if (snap.exists()) {
        const data = snap.data();
        next.settings = {
          ...DEMO_SETTINGS,
          ...data,
          updatedAt: toIsoString(data.updatedAt, DEMO_SETTINGS.updatedAt),
        } as SiteSettingsRecord;
      }
      anySuccess = true;
    } catch (err) {
      recordError('settings', err);
    }

    try {
      const snap = await getDocs(query(collection(db, 'redirects'), limit(300)));
      const map: Record<string, string> = {};
      for (const d of snap.docs) {
        const data = d.data();
        if (typeof data?.toSlug === 'string' && data.toSlug) {
          map[d.id] = data.toSlug;
        }
      }
      next.redirects = map;
    } catch (err) {
      recordError('redirects', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'comments'), where('status', '==', 'approved'), limit(500))
      );
      const byArticle: Record<string, MirrorCommentRow[]> = {};
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const articleId = String(data.articleId || '');
        if (!articleId) continue;
        const row: MirrorCommentRow = {
          id: d.id,
          articleId,
          authorName: String(data.authorName || 'Cititor'),
          authorUid: String(data.authorUid || ''),
          text: String(data.text || ''),
          status: 'approved',
          createdAtIso: toIsoString(data.createdAt, new Date().toISOString()),
        };
        if (!byArticle[articleId]) byArticle[articleId] = [];
        byArticle[articleId].push(row);
      }
      for (const list of Object.values(byArticle)) {
        list.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
      }
      next.commentsByArticle = byArticle;
    } catch (err) {
      recordError('comments', err);
    }

    try {
      const snap = await getDocs(
        query(collection(db, 'pushNotifications'), orderBy('createdAt', 'desc'), limit(1))
      );
      if (snap.empty) {
        next.latestPush = null;
      } else {
        const d = snap.docs[0];
        const data = d.data() as Record<string, unknown>;
        next.latestPush = {
          id: d.id,
          title: String(data.title || 'Știre nouă pe Dolj24'),
          body: String(data.body || ''),
          url: String(data.url || '/'),
          imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
        };
      }
    } catch (err) {
      recordError('pushNotifications', err);
    }

    for (const type of ['bnr', 'gold'] as const) {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'snapshots'),
            where('type', '==', type),
            orderBy('date', 'desc'),
            limit(30)
          )
        );
        if (!snap.empty) {
          next.snapshots[type] = snap.docs.map((d) => {
            const raw = d.data() as { date: string; data: Record<string, number> };
            return { date: raw.date, ...raw.data };
          });
        }
      } catch (err) {
        recordError(`snapshots:${type}`, err);
      }
    }

    if (anySuccess && (next.articles.length > 0 || !fs.existsSync(MIRROR_FILE))) {
      next.syncedAt = new Date().toISOString();
      state.data = next;
      state.diskChecked = true;
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmp = `${MIRROR_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(next), 'utf8');
        fs.renameSync(tmp, MIRROR_FILE);
      } catch (err) {
        recordError('disk-write', err);
      }
    }

    return {
      ok: anySuccess && next.articles.length > 0,
      syncedAt: next.syncedAt || null,
      counts: buildCounts(state.data),
      errors,
    };
  })();

  state.inFlight = task;
  try {
    return await task;
  } finally {
    state.inFlight = null;
  }
}
