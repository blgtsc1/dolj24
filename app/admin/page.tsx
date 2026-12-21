'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BellRing,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  LayoutGrid,
  ListChecks,
  LogOut,
  Mail,
  MessageSquare,
  MessagesSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  Share2,
  Shield,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  DEMO_ARTICLES,
  DEMO_CATEGORIES,
  DEMO_NAVIGATION,
  DEMO_PAGES,
  DEMO_SETTINGS,
  DEMO_TICKER_MESSAGES,
  type ArticleRecord,
  type CategoryRecord,
  type NavItemRecord,
  type PageRecord,
  type PushNotificationRecord,
  type SiteSettingsRecord,
  type ThemeId,
  type TickerMessageRecord,
} from '@/src/data/mock';
import dynamic from 'next/dynamic';
import { slugifyRomanian } from '@/src/lib/slugify';
import { THEME_OPTIONS, useAuth } from '@/components/ThemeAndProviders';
import type { DailyPoint } from '@/components/AdminCharts';
import { AdminPollManager } from '@/components/AdminPollManager';
import { AdminFacebookManager } from '@/components/AdminFacebookManager';
import { AdminListingsManager } from '@/components/AdminListingsManager';
import { AdminCommunityManager } from '@/components/AdminCommunityManager';
import type { FacebookPostedEntry } from '@/src/lib/facebookService';

const AdminCharts = dynamic(
  () => import('@/components/AdminCharts').then((m) => m.AdminCharts),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 flex items-center justify-center text-xs text-[var(--text-muted)]">
        Se încarcă graficul...
      </div>
    ),
  }
);

type AdminTab =
  | 'dashboard'
  | 'articles'
  | 'pages'
  | 'navigation'
  | 'settings'
  | 'poll'
  | 'facebook'
  | 'listings'
  | 'community'
  | 'push'
  | 'comments'
  | 'subscribers';

interface AdminCommentRow {
  id: string;
  articleId: string;
  articleSlug?: string;
  authorName: string;
  authorUid: string;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtRaw: unknown;
  createdAtLabel: string;
}

interface AdminSubscriberRow {
  id: string;
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  source: string;
  createdAtLabel: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  role: 'admin' | 'editor';
}

interface StatsResponse {
  note: string;
  today: { pageViews: number; uniqueVisitorsApprox: number };
  last7Days: { pageViews: number; uniqueVisitorsApprox: number };
  last30Days: { pageViews: number; uniqueVisitorsApprox: number };
  dailySeries: DailyPoint[];
  topArticleToday: { slug: string; views: number } | null;
}

const COVER_PRESETS = [
  { label: 'Centrul Craiovei', url: '/media/dolj-craiova-center.jpg', w: 1280, h: 720 },
  { label: 'Stadion Ion Oblemenco', url: '/media/dolj-stadium-match.jpg', w: 1280, h: 720 },
  { label: 'Portul Calafat / Dunărea', url: '/media/dolj-danube-port.jpg', w: 1280, h: 720 },
  { label: 'Agricultură Dolj / Oltenia', url: '/media/dolj-agriculture-oltenia.jpg', w: 1280, h: 720 },
  { label: 'Teatrul Național Craiova', url: '/media/dolj-culture-theater.jpg', w: 1280, h: 720 },
  { label: 'Spitalul Clinic Județean', url: '/media/dolj-hospital-health.jpg', w: 1280, h: 720 },
];

function formatTs(raw: unknown): string {
  if (!raw) return '—';
  if (typeof raw === 'string') return raw.slice(0, 16).replace('T', ' ');
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw) {
    const d = (raw as { toDate: () => Date }).toDate();
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
  return '—';
}

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading, signInWithGoogle, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Data state
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [navItems, setNavItems] = useState<NavItemRecord[]>([]);
  const [tickerMessages, setTickerMessages] = useState<TickerMessageRecord[]>([]);
  const [settings, setSettings] = useState<SiteSettingsRecord>(DEMO_SETTINGS);
  const [comments, setComments] = useState<AdminCommentRow[]>([]);
  const [subscribers, setSubscribers] = useState<AdminSubscriberRow[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [pushNotifications, setPushNotifications] = useState<PushNotificationRecord[]>([]);
  const [fbPostedMap, setFbPostedMap] = useState<Record<string, FacebookPostedEntry>>({});
  const [fbPostingSlug, setFbPostingSlug] = useState<string | null>(null);

  // Filters
  const [articleSearch, setArticleSearch] = useState('');
  const [articleStatusFilter, setArticleStatusFilter] = useState<'all' | 'published' | 'draft' | 'scheduled'>('all');
  const [commentFilter, setCommentFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [subSearch, setSubSearch] = useState('');

  // Editors
  const [editingArticle, setEditingArticle] = useState<ArticleRecord | null>(null);
  const [originalSlugBeforeEdit, setOriginalSlugBeforeEdit] = useState<string>('');
  const [originalStatusBeforeEdit, setOriginalStatusBeforeEdit] = useState<ArticleRecord['status']>('draft');
  const [slugLockedManually, setSlugLockedManually] = useState(false);

  const [editingPage, setEditingPage] = useState<PageRecord | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIntro, setNewCategoryIntro] = useState('');
  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavHref, setNewNavHref] = useState('/categorie/');
  const [newNavLocation, setNewNavLocation] = useState<'header' | 'footer'>('header');
  const [newTickerText, setNewTickerText] = useState('');
  const [newTickerHref, setNewTickerHref] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [manualPushTitle, setManualPushTitle] = useState('');
  const [manualPushBody, setManualPushBody] = useState('');
  const [manualPushUrl, setManualPushUrl] = useState('/');
  const [importMode, setImportMode] = useState<'url' | 'text'>('url');
  const [importUrl, setImportUrl] = useState('');
  const [importText, setImportText] = useState('');
  const [importSource, setImportSource] = useState('');
  const [importImageUrl, setImportImageUrl] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [videoMap, setVideoMap] = useState<
    Record<string, { videoUrl: string; videoType?: ArticleRecord['videoType']; sourceUrl?: string }>
  >({});

  useEffect(() => {
    fetch('/api/videos')
      .then((r) => (r.ok ? r.json() : {}))
      .then((m) => {
        if (m && typeof m === 'object') {
          setVideoMap(
            m as Record<
              string,
              { videoUrl: string; videoType?: ArticleRecord['videoType']; sourceUrl?: string }
            >
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editingArticle?.slug) return;
    if (editingArticle.videoUrl !== undefined) return;
    const saved = videoMap[editingArticle.slug];
    if (saved?.videoUrl) {
      setEditingArticle((prev) =>
        prev && prev.slug === editingArticle.slug && prev.videoUrl === undefined
          ? { ...prev, videoUrl: saved.videoUrl, videoType: saved.videoType }
          : prev
      );
    }
  }, [editingArticle?.slug, editingArticle?.videoUrl, videoMap]);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    if (type === 'ok') { adminFetch('/api/cache/clear', { method: 'POST' }).catch(() => {}); }
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const handleManualFacebookPost = useCallback(
    async (art: ArticleRecord) => {
      const alreadyPosted = Boolean(fbPostedMap[art.slug]);
      setFbPostingSlug(art.slug);
      try {
        const res = await adminFetch('/api/facebook/post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug: art.slug,
            title: art.title,
            excerpt: art.excerpt,
            category: art.category,
            coverImageUrl: art.coverImageUrl,
            force: alreadyPosted,
            trigger: 'manual',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          mode?: string;
          postId?: string | null;
          commentId?: string | null;
          url?: string;
          commentWarning?: string;
          error?: string;
        };
        if (!res.ok || data.ok === false) {
          showToast('err', data.error || 'Postarea pe Facebook a eșuat.');
          return;
        }
        setFbPostedMap((prev) => ({
          ...prev,
          [art.slug]: {
            mode: data.mode || 'graph',
            postId: data.postId ?? null,
            commentId: data.commentId ?? null,
            url: data.url || `https://dolj24.com/articol/${art.slug}`,
            postedAt: new Date().toISOString(),
          },
        }));
        const extra = data.commentWarning ? ' (comentariul cu link a eșuat)' : '';
        showToast(
          'ok',
          `${alreadyPosted ? 'Repostat' : 'Postat'} pe Facebook (${data.mode || 'ok'})${extra}.`
        );
      } catch {
        showToast('err', 'Eroare de rețea la postarea pe Facebook.');
      } finally {
        setFbPostingSlug(null);
      }
    },
    [fbPostedMap, showToast]
  );

  const loadAllData = useCallback(async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      const [
        statsRes,
        artSnap,
        pageSnap,
        catSnap,
        navSnap,
        tickSnap,
        setSnap,
        comSnap,
        subSnap,
        admSnap,
        pushSnap,
        fbCfgRes,
      ] = await Promise.all([
        adminFetch('/api/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        getDocs(collection(db, 'articles')),
        getDocs(collection(db, 'pages')),
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'navigation')),
        getDocs(collection(db, 'tickerMessages')),
        getDoc(doc(db, 'settings', 'site')),
        getDocs(collection(db, 'comments')),
        getDocs(collection(db, 'subscribers')),
        getDocs(collection(db, 'admins')),
        getDocs(collection(db, 'pushNotifications')),
        adminFetch('/api/facebook/config').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (statsRes) setStats(statsRes as StatsResponse);
      if (fbCfgRes && typeof fbCfgRes === 'object' && 'postedMap' in fbCfgRes && fbCfgRes.postedMap) {
        setFbPostedMap(fbCfgRes.postedMap as Record<string, FacebookPostedEntry>);
      }

      const loadedArticles: ArticleRecord[] = artSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          slug: String(data.slug || d.id),
          title: String(data.title || ''),
          excerpt: String(data.excerpt || ''),
          body: String(data.body || ''),
          category: String(data.category || 'Local'),
          categorySlug: String(data.categorySlug || 'local'),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          coverImageUrl: String(data.coverImageUrl || '/media/dolj-craiova-center.jpg'),
          coverImageAlt: String(data.coverImageAlt || ''),
          coverImageWidth: Number(data.coverImageWidth || 1280),
          coverImageHeight: Number(data.coverImageHeight || 720),
          authorName: String(data.authorName || 'SILVIU'),
          status: (data.status as ArticleRecord['status']) || 'published',
          publishedAt: String(data.publishedAt || new Date().toISOString()),
          updatedAt: String(data.updatedAt || new Date().toISOString()),
          commentsEnabled: data.commentsEnabled !== false,
          metaTitle: data.metaTitle ? String(data.metaTitle) : '',
          metaDescription: data.metaDescription ? String(data.metaDescription) : '',
          views24h: Number(data.views24h || 0),
          viewsTotal: Number(data.viewsTotal || 0),
        };
      });
      loadedArticles.sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      setArticles(loadedArticles);

      setPages(
        pageSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            slug: String(data.slug || d.id),
            title: String(data.title || ''),
            body: String(data.body || ''),
            metaTitle: data.metaTitle ? String(data.metaTitle) : '',
            metaDescription: data.metaDescription ? String(data.metaDescription) : '',
            status: (data.status as PageRecord['status']) || 'published',
            updatedAt: String(data.updatedAt || new Date().toISOString()),
          };
        })
      );

      setCategories(
        catSnap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              slug: String(data.slug || d.id),
              name: String(data.name || ''),
              intro: String(data.intro || ''),
              metaTitle: data.metaTitle ? String(data.metaTitle) : '',
              metaDescription: data.metaDescription ? String(data.metaDescription) : '',
              order: Number(data.order || 0),
              visible: data.visible !== false,
            };
          })
          .sort((a, b) => a.order - b.order)
      );

      setNavItems(
        navSnap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              label: String(data.label || ''),
              href: String(data.href || '/'),
              order: Number(data.order || 0),
              visible: data.visible !== false,
              location: (data.location as 'header' | 'footer') || 'header',
            };
          })
          .sort((a, b) => a.order - b.order)
      );

      setTickerMessages(
        tickSnap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              text: String(data.text || ''),
              href: data.href ? String(data.href) : '',
              order: Number(data.order || 0),
              active: data.active !== false,
            };
          })
          .sort((a, b) => a.order - b.order)
      );

      if (setSnap.exists()) {
        setSettings({ ...DEMO_SETTINGS, ...(setSnap.data() as Partial<SiteSettingsRecord>) });
      }

      setComments(
        comSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            articleId: String(data.articleId || ''),
            articleSlug: data.articleSlug ? String(data.articleSlug) : '',
            authorName: String(data.authorName || 'Cititor'),
            authorUid: String(data.authorUid || ''),
            text: String(data.text || ''),
            status: (data.status as AdminCommentRow['status']) || 'pending',
            createdAtRaw: data.createdAt,
            createdAtLabel: formatTs(data.createdAt),
          };
        })
      );

      setSubscribers(
        subSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            email: String(data.email || ''),
            status: (data.status as AdminSubscriberRow['status']) || 'pending',
            source: String(data.source || 'popup'),
            createdAtLabel: formatTs(data.createdAt),
          };
        })
      );

      setAdminUsers(
        admSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            email: String(data.email || d.id),
            role: (data.role as 'admin' | 'editor') || 'admin',
          };
        })
      );

      setPushNotifications(
        pushSnap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              title: String(data.title || ''),
              body: String(data.body || ''),
              url: String(data.url || '/'),
              imageUrl: data.imageUrl ? String(data.imageUrl) : '',
              articleSlug: data.articleSlug ? String(data.articleSlug) : '',
              autoTriggered: Boolean(data.autoTriggered),
              createdAt: String(data.createdAt || ''),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
      } catch {
        showToast('err', 'Nu am putut încărca toate datele din Firestore.');
      }
    } finally {
      setBusy(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    if (isAdmin) {
      loadAllData();
    }
  }, [isAdmin, loadAllData]);

  // One-click explicit Firestore seed (only on explicit admin button click)
  const handleSeedDemoData = async () => {
    setBusy(true);
    try {
      const writes: Promise<void>[] = [];
      for (const art of DEMO_ARTICLES) {
        writes.push(
          setDoc(doc(db, 'articles', art.id), {
            slug: art.slug,
            title: art.title,
            excerpt: art.excerpt,
            body: art.body,
            category: art.category,
            categorySlug: art.categorySlug,
            tags: art.tags,
            coverImageUrl: art.coverImageUrl,
            coverImageAlt: art.coverImageAlt,
            coverImageWidth: art.coverImageWidth,
            coverImageHeight: art.coverImageHeight,
            authorName: art.authorName,
            status: art.status,
            publishedAt: art.publishedAt,
            updatedAt: art.updatedAt,
            commentsEnabled: art.commentsEnabled,
            metaTitle: art.metaTitle || '',
            metaDescription: art.metaDescription || '',
            views24h: art.views24h,
            viewsTotal: art.viewsTotal,
          })
        );
      }
      for (const p of DEMO_PAGES) {
        writes.push(
          setDoc(doc(db, 'pages', p.id), {
            slug: p.slug,
            title: p.title,
            body: p.body,
            metaTitle: p.metaTitle || '',
            metaDescription: p.metaDescription || '',
            status: p.status,
            updatedAt: p.updatedAt,
          })
        );
      }
      for (const c of DEMO_CATEGORIES) {
        writes.push(
          setDoc(doc(db, 'categories', c.id), {
            slug: c.slug,
            name: c.name,
            intro: c.intro,
            metaTitle: c.metaTitle || '',
            metaDescription: c.metaDescription || '',
            order: c.order,
            visible: c.visible,
          })
        );
      }
      for (const n of DEMO_NAVIGATION) {
        writes.push(
          setDoc(doc(db, 'navigation', n.id), {
            label: n.label,
            href: n.href,
            order: n.order,
            visible: n.visible,
            location: n.location,
          })
        );
      }
      for (const t of DEMO_TICKER_MESSAGES) {
        writes.push(
          setDoc(doc(db, 'tickerMessages', t.id), {
            text: t.text,
            href: t.href || '',
            order: t.order,
            active: t.active,
          })
        );
      }
      writes.push(
        setDoc(doc(db, 'settings', 'site'), {
          ...DEMO_SETTINGS,
          updatedAt: new Date().toISOString(),
        })
      );
      if (user?.email) {
        writes.push(
          setDoc(doc(db, 'admins', user.email.toLowerCase()), {
            email: user.email.toLowerCase(),
            role: 'admin',
            addedAt: new Date().toISOString(),
          })
        );
      }

      await Promise.all(writes);
      showToast('ok', 'Datele editoriale inițiale au fost salvate în Firestore.');
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('err', 'Eroare la popularea datelor în Firestore.');
    } finally {
      setBusy(false);
    }
  };

  // Save daily BNR & Gold snapshots into Firestore for 30-day history
  const handleSaveDailySnapshots = async () => {
    setBusy(true);
    try {
      const [bnrRes, goldRes] = await Promise.all([
        fetch('/api/widgets/bnr').then((r) => r.json()),
        fetch('/api/widgets/gold').then((r) => r.json()),
      ]);
      const todayKey = new Date().toISOString().slice(0, 10);
      const eur = bnrRes.rates?.find((r: { code: string }) => r.code === 'EUR')?.rate ?? 4.97;
      const usd = bnrRes.rates?.find((r: { code: string }) => r.code === 'USD')?.rate ?? 4.68;
      const gbp = bnrRes.rates?.find((r: { code: string }) => r.code === 'GBP')?.rate ?? 5.94;
      const chf = bnrRes.rates?.find((r: { code: string }) => r.code === 'CHF')?.rate ?? 5.31;

      await Promise.all([
        setDoc(doc(db, 'snapshots', `bnr_${todayKey}`), {
          type: 'bnr',
          date: todayKey,
          data: { EUR: eur, USD: usd, GBP: gbp, CHF: chf },
          updatedAt: new Date().toISOString(),
        }),
        setDoc(doc(db, 'snapshots', `gold_${todayKey}`), {
          type: 'gold',
          date: todayKey,
          data: {
            ounceUsd: goldRes.ounceUsd,
            gram24k: goldRes.gram24kRon,
            gram22k: goldRes.gram22kRon,
            gram18k: goldRes.gram18kRon,
          },
          updatedAt: new Date().toISOString(),
        }),
      ]);
      showToast('ok', `Snapshot-urile BNR și Aur pentru ${todayKey} au fost salvate.`);
    } catch {
      showToast('err', 'Nu am putut salva snapshot-urile zilnice.');
    } finally {
      setBusy(false);
    }
  };

  // Article CRUD
  const openNewArticle = () => {
    const nowIso = new Date().toISOString();
    setOriginalSlugBeforeEdit('');
    setOriginalStatusBeforeEdit('draft');
    setSlugLockedManually(false);
    setEditingArticle({
      id: `art_${Date.now()}`,
      slug: '',
      title: '',
      excerpt: '',
      body: '<p></p>',
      category: categories[1]?.name || 'Local',
      categorySlug: categories[1]?.slug || 'local',
      tags: ['Craiova', 'Dolj'],
      coverImageUrl: '/media/dolj-craiova-center.jpg',
      coverImageAlt: '',
      coverImageWidth: 1280,
      coverImageHeight: 720,
      authorName: 'SILVIU',
      status: 'published',
      publishedAt: nowIso,
      updatedAt: nowIso,
      commentsEnabled: true,
      metaTitle: '',
      metaDescription: '',
      views24h: 0,
      viewsTotal: 0,
    });
  };

  const handlePublishAllDrafts = async () => {
    const drafts = articles.filter((a) => a.status === 'draft');
    if (drafts.length === 0) return;
    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      await Promise.all(
        drafts.map((art) =>
          setDoc(doc(db, 'articles', art.id), {
            slug: art.slug,
            title: art.title.slice(0, 200),
            excerpt: (art.excerpt || art.title).slice(0, 400),
            body: (art.body || `<p>${art.title}</p>`).slice(0, 50000),
            category: art.category || 'Local',
            categorySlug: art.categorySlug || slugifyRomanian(art.category || 'local'),
            tags: art.tags.filter(Boolean).slice(0, 10),
            coverImageUrl: (art.coverImageUrl || '/media/dolj-craiova-center.jpg').slice(0, 500),
            coverImageAlt: (art.coverImageAlt || art.title || 'Dolj24').slice(0, 200),
            coverImageWidth: Number(art.coverImageWidth) || 1280,
            coverImageHeight: Number(art.coverImageHeight) || 720,
            authorName: (art.authorName || 'SILVIU').slice(0, 100),
            status: 'published',
            publishedAt: art.publishedAt || nowIso,
            updatedAt: nowIso,
            commentsEnabled: art.commentsEnabled !== false,
            metaTitle: (art.metaTitle || '').slice(0, 120),
            metaDescription: (art.metaDescription || '').slice(0, 200),
            views24h: Number(art.views24h || 0),
            viewsTotal: Number(art.viewsTotal || 0),
          })
        )
      );
      showToast('ok', `Au fost publicate ${drafts.length} articole și apar acum pe site.`);
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('err', 'Nu am putut publica toate ciornele.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportSilviuArticles = async () => {
    setBusy(true);
    try {
      const existingIds = new Set(articles.map((a) => a.id));
      const toImport = DEMO_ARTICLES.filter((a) => !existingIds.has(a.id));
      if (toImport.length === 0) {
        showToast('ok', 'Toate articolele inițiale semnate de SILVIU sunt deja salvate în Firestore.');
        return;
      }
      await Promise.all(
        toImport.map((art) =>
          setDoc(doc(db, 'articles', art.id), {
            slug: art.slug,
            title: art.title.slice(0, 200),
            excerpt: art.excerpt.slice(0, 400),
            body: art.body.slice(0, 50000),
            category: art.category,
            categorySlug: art.categorySlug,
            tags: art.tags.slice(0, 10),
            coverImageUrl: art.coverImageUrl.slice(0, 500),
            coverImageAlt: art.coverImageAlt.slice(0, 200),
            coverImageWidth: art.coverImageWidth,
            coverImageHeight: art.coverImageHeight,
            authorName: 'SILVIU',
            status: 'published',
            publishedAt: art.publishedAt,
            updatedAt: art.updatedAt,
            commentsEnabled: art.commentsEnabled,
            metaTitle: (art.metaTitle || '').slice(0, 120),
            metaDescription: (art.metaDescription || '').slice(0, 200),
            views24h: art.views24h,
            viewsTotal: art.viewsTotal,
          })
        )
      );
      showToast('ok', `Au fost importate ${toImport.length} articole reale semnate de SILVIU în Firestore.`);
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('err', 'Eroare la importul articolelor SILVIU în Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const openEditArticle = (art: ArticleRecord) => {
    setOriginalSlugBeforeEdit(art.slug);
    setOriginalStatusBeforeEdit(art.status);
    setSlugLockedManually(true);
    setEditingArticle({ ...art });
  };

  const dispatchPushAlert = useCallback(
    async (input: {
      title: string;
      body: string;
      url: string;
      imageUrl?: string;
      articleSlug?: string;
      autoTriggered: boolean;
    }) => {
      const cleanTitle = input.title.trim().slice(0, 155);
      const cleanBody = (input.body.trim() || 'Citește articolul complet pe Dolj24.').slice(0, 290);
      const cleanUrl = (input.url.trim() || '/').slice(0, 240);
      if (cleanTitle.length < 2 || cleanBody.length < 2) return false;

      const pushPayload: Record<string, unknown> = {
        title: cleanTitle,
        body: cleanBody,
        url: cleanUrl,
        autoTriggered: input.autoTriggered,
        createdAt: new Date().toISOString(),
      };
      if (input.imageUrl && input.imageUrl.trim().length > 0) {
        pushPayload.imageUrl = input.imageUrl.trim().slice(0, 490);
      }
      if (input.articleSlug && input.articleSlug.trim().length > 0) {
        pushPayload.articleSlug = input.articleSlug.trim().slice(0, 155);
      }

      await setDoc(doc(db, 'pushNotifications', `push_${Date.now()}`), pushPayload);

      try {
        await adminFetch('/api/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanTitle,
            body: cleanBody,
            url: cleanUrl,
            imageUrl: pushPayload.imageUrl,
          }),
        });
      } catch {
        // Non-blocking: Firestore push history already recorded
      }

      return true;
    },
    []
  );

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingArticle) return;

    const cleanTitle = editingArticle.title.trim();
    if (cleanTitle.length < 3) {
      showToast('err', 'Titlul articolului trebuie să aibă cel puțin 3 caractere.');
      return;
    }

    const cleanSlug = slugifyRomanian(editingArticle.slug || cleanTitle);
    if (!cleanSlug) {
      showToast('err', 'Titlul sau slug-ul articolului este obligatoriu.');
      return;
    }

    const resolvedAlt = (editingArticle.coverImageAlt.trim() || cleanTitle).slice(0, 200);

    // Check unique slug across other articles
    const conflict = articles.find((a) => a.slug === cleanSlug && a.id !== editingArticle.id);
    if (conflict) {
      showToast('err', `Slug-ul „${cleanSlug}” este deja folosit de alt articol.`);
      return;
    }

    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const catMatch = categories.find(
        (c) => c.slug === editingArticle.categorySlug || c.name === editingArticle.category
      );

      // dateModified updates only on actual editorial save; clamp fields to firestore.rules limits
      const payload = {
        slug: cleanSlug.slice(0, 160),
        title: cleanTitle.slice(0, 200),
        excerpt: (editingArticle.excerpt.trim() || cleanTitle).slice(0, 400),
        body: (editingArticle.body || `<p>${cleanTitle}</p>`).slice(0, 50000),
        category: (catMatch?.name || editingArticle.category || 'Local').slice(0, 80),
        categorySlug: (catMatch?.slug || slugifyRomanian(editingArticle.category || 'local')).slice(0, 80),
        tags: editingArticle.tags.filter(Boolean).slice(0, 10),
        coverImageUrl: (editingArticle.coverImageUrl.trim() || '/media/dolj-craiova-center.jpg').slice(0, 500),
        coverImageAlt: resolvedAlt,
        coverImageWidth: Number(editingArticle.coverImageWidth) || 1280,
        coverImageHeight: Number(editingArticle.coverImageHeight) || 720,
        authorName: (editingArticle.authorName.trim() || 'SILVIU').slice(0, 100),
        status: editingArticle.status,
        publishedAt: editingArticle.publishedAt || nowIso,
        updatedAt: nowIso,
        commentsEnabled: editingArticle.commentsEnabled,
        metaTitle: (editingArticle.metaTitle?.trim() || '').slice(0, 120),
        metaDescription: (editingArticle.metaDescription?.trim() || '').slice(0, 200),
        views24h: Number(editingArticle.views24h || 0),
        viewsTotal: Number(editingArticle.viewsTotal || 0),
      };

      await setDoc(doc(db, 'articles', editingArticle.id), payload);
      let fbAutoError = '';
      if (payload.status === 'published') {
        try {
          const fbRes = await adminFetch('/api/facebook/post', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              slug: payload.slug,
              title: payload.title,
              excerpt: payload.excerpt,
              category: payload.category,
              coverImageUrl: payload.coverImageUrl,
              trigger: 'auto',
            }),
          });
          const fbJson = (await fbRes.json().catch(() => ({}))) as {
            ok?: boolean;
            skipped?: boolean;
            mode?: string;
            postId?: string | null;
            commentId?: string | null;
            url?: string;
            error?: string;
          };
          if (!fbRes.ok || fbJson.ok === false) {
            fbAutoError = fbJson.error || `HTTP ${fbRes.status}`;
          } else if (!fbJson.skipped) {
            setFbPostedMap((prev) => ({
              ...prev,
              [payload.slug]: {
                mode: fbJson.mode || 'graph',
                postId: fbJson.postId ?? null,
                commentId: fbJson.commentId ?? null,
                url: fbJson.url || `https://dolj24.com/articol/${payload.slug}`,
                postedAt: new Date().toISOString(),
              },
            }));
          }
        } catch {
          fbAutoError = 'Eroare de rețea către /api/facebook/post.';
        }
        adminFetch('/api/cache/clear', { method: 'POST' }).catch(() => {});
        adminFetch('/api/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: payload.slug }),
        }).catch(() => {});
      }
      if (editingArticle.videoUrl !== undefined) {
        const cleanVideoUrl = editingArticle.videoUrl.trim();
        await adminFetch('/api/videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: payload.slug, videoUrl: cleanVideoUrl }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((resData) => {
            if (resData?.videos) setVideoMap(resData.videos);
          })
          .catch(() => {});
      }

      let autoPushSent = false;
      if (
        payload.status === 'published' &&
        originalStatusBeforeEdit !== 'published' &&
        settings.pushEnabled !== false &&
        settings.pushAutoOnPublish !== false
      ) {
        try {
          autoPushSent = await dispatchPushAlert({
            title: payload.title,
            body: payload.excerpt || `Știre nouă în categoria ${payload.category}.`,
            url: `/articol/${cleanSlug}`,
            imageUrl: payload.coverImageUrl,
            articleSlug: cleanSlug,
            autoTriggered: true,
          });
        } catch {
          // Non-blocking: article save already succeeded
        }
      }

      // If a published article's slug changed, automatically create a permanent 301 redirect!
      if (
        originalStatusBeforeEdit === 'published' &&
        originalSlugBeforeEdit &&
        originalSlugBeforeEdit !== cleanSlug
      ) {
        await setDoc(doc(db, 'redirects', originalSlugBeforeEdit), {
          fromSlug: originalSlugBeforeEdit,
          toSlug: cleanSlug,
          createdAt: nowIso,
        });
        showToast(
          fbAutoError ? 'err' : 'ok',
          fbAutoError
            ? `Articol salvat cu redirect 301, dar Facebook a eșuat: ${fbAutoError} (vezi tabul Facebook & Auto-Post).`
            : `Articol salvat și redirecționare 301 creată: /articol/${originalSlugBeforeEdit} → /articol/${cleanSlug}.`
        );
      } else if (fbAutoError) {
        showToast(
          'err',
          `Articol salvat în Firestore, dar Facebook a eșuat: ${fbAutoError} (vezi tabul Facebook & Auto-Post).`
        );
      } else if (autoPushSent) {
        showToast('ok', 'Articol publicat și notificare push trimisă automat abonaților.');
      } else {
        showToast('ok', 'Articolul a fost salvat în Firestore.');
      }

      setEditingArticle(null);
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('err', 'Nu am putut salva articolul. Verifică regulile și câmpurile.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFromUrl = async (publishNow: boolean) => {
    const trimmedUrl = importUrl.trim();
    const trimmedText = importText.trim();

    if (importMode === 'url' && !trimmedUrl) {
      showToast('err', 'Introdu link-ul știrii.');
      return;
    }
    if (importMode === 'text' && trimmedText.length < 40) {
      showToast('err', 'Lipește textul postării de pe Facebook sau comunicatului (minim 40 caractere).');
      return;
    }

    setImportBusy(true);
    try {
      const res = await adminFetch('/api/ai/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: importMode,
          url: importMode === 'url' ? trimmedUrl : undefined,
          rawText: importMode === 'text' ? trimmedText : undefined,
          sourceLabel: importMode === 'text' ? importSource.trim() : undefined,
          coverImageUrl: importMode === 'text' ? importImageUrl.trim() : undefined,
          categories: categories.map((c) => ({ name: c.name, slug: c.slug })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Nu am putut prelua știrea.');
        return;
      }

      const nowIso = new Date().toISOString();
      const newId = 'art_' + Date.now();
      const cleanTitle = String(data.title || 'Știre nouă').trim().slice(0, 200);
      let baseSlug = slugifyRomanian(cleanTitle).slice(0, 150) || 'stire-' + Date.now();
      if (articles.some((a) => a.slug === baseSlug)) {
        baseSlug = baseSlug.slice(0, 140) + '-' + Math.floor(Math.random() * 900 + 100);
      }

      const catMatch =
        categories.find(
          (c) =>
            c.slug === data.categorySlug ||
            c.name.toLowerCase() === String(data.category || '').toLowerCase()
        ) || categories[0];

      const payload = {
        slug: baseSlug.slice(0, 160),
        title: cleanTitle,
        excerpt: String(data.excerpt || cleanTitle).trim().slice(0, 400),
        body: String(data.body || '<p>' + cleanTitle + '</p>').slice(0, 50000),
        category: (catMatch?.name || 'Local').slice(0, 80),
        categorySlug: (catMatch?.slug || 'local').slice(0, 80),
        tags: Array.isArray(data.tags) ? data.tags.filter(Boolean).slice(0, 10) : [],
        coverImageUrl: (String(data.coverImageUrl || '').trim() || '/media/dolj-craiova-center.jpg').slice(0, 500),
        coverImageAlt: String(data.coverImageAlt || cleanTitle).trim().slice(0, 200),
        coverImageWidth: 1280,
        coverImageHeight: 720,
        authorName: 'SILVIU',
        status: (publishNow ? 'published' : 'draft') as ArticleRecord['status'],
        publishedAt: nowIso,
        updatedAt: nowIso,
        commentsEnabled: true,
        metaTitle: String(data.metaTitle || '').trim().slice(0, 120),
        metaDescription: String(data.metaDescription || '').trim().slice(0, 200),
        views24h: 0,
        viewsTotal: 0,
      };

      if (publishNow) {
        await setDoc(doc(db, 'articles', newId), payload);
        let fbImportError = '';
        try {
          const fbRes = await adminFetch('/api/facebook/post', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              slug: payload.slug,
              title: payload.title,
              excerpt: payload.excerpt,
              category: payload.category,
              coverImageUrl: payload.coverImageUrl,
              trigger: 'auto',
            }),
          });
          const fbJson = (await fbRes.json().catch(() => ({}))) as {
            ok?: boolean;
            skipped?: boolean;
            mode?: string;
            postId?: string | null;
            commentId?: string | null;
            url?: string;
            error?: string;
          };
          if (!fbRes.ok || fbJson.ok === false) {
            fbImportError = fbJson.error || `HTTP ${fbRes.status}`;
          } else if (!fbJson.skipped) {
            setFbPostedMap((prev) => ({
              ...prev,
              [payload.slug]: {
                mode: fbJson.mode || 'graph',
                postId: fbJson.postId ?? null,
                commentId: fbJson.commentId ?? null,
                url: fbJson.url || `https://dolj24.com/articol/${payload.slug}`,
                postedAt: new Date().toISOString(),
              },
            }));
          }
        } catch {
          fbImportError = 'Eroare de rețea către /api/facebook/post.';
        }
        adminFetch('/api/cache/clear', { method: 'POST' }).catch(() => {});
        adminFetch('/api/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: payload.slug }),
        }).catch(() => {});
        if (data.videoUrl) {
          await adminFetch('/api/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              slug: payload.slug,
              videoUrl: String(data.videoUrl),
              videoType: data.videoType,
              sourceUrl: importMode === 'url' ? trimmedUrl : '',
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((resData) => {
              if (resData?.videos) setVideoMap(resData.videos);
            })
            .catch(() => {});
        }
        if (settings.pushEnabled !== false && settings.pushAutoOnPublish !== false) {
          try {
            await dispatchPushAlert({
              title: payload.title,
              body: payload.excerpt || 'Știre nouă în categoria ' + payload.category + '.',
              url: '/articol/' + payload.slug,
              imageUrl: payload.coverImageUrl,
              articleSlug: payload.slug,
              autoTriggered: true,
            });
          } catch {}
        }
        setImportUrl('');
        setImportText('');
        setImportSource('');
        setImportImageUrl('');
        await loadAllData();
        if (fbImportError) {
          showToast(
            'err',
            `Știrea a fost publicată (${payload.title}), dar Facebook a eșuat: ${fbImportError}`
          );
        } else {
          showToast('ok', 'Știrea a fost procesată și publicată: ' + payload.title);
        }
      } else {
        setOriginalSlugBeforeEdit('');
        setOriginalStatusBeforeEdit('draft');
        setSlugLockedManually(false);
        setEditingArticle({ id: newId, ...payload });
        setImportUrl('');
        setImportText('');
        setImportSource('');
        setImportImageUrl('');
        showToast('ok', 'Știrea a fost generată în editor. Verifică și apasă Salvează.');
      }
    } catch (err) {
      console.error(err);
      showToast('err', 'Eroare la procesarea știrii.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleDuplicateArticle = async (art: ArticleRecord) => {
    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const newId = `art_${Date.now()}`;
      const newSlug = `${art.slug}-copie-${Math.floor(Math.random() * 900 + 100)}`;
      await setDoc(doc(db, 'articles', newId), {
        slug: newSlug,
        title: `${art.title} (Copie)`,
        excerpt: art.excerpt,
        body: art.body,
        category: art.category,
        categorySlug: art.categorySlug,
        tags: art.tags,
        coverImageUrl: art.coverImageUrl,
        coverImageAlt: art.coverImageAlt || art.title,
        coverImageWidth: art.coverImageWidth,
        coverImageHeight: art.coverImageHeight,
        authorName: art.authorName,
        status: 'draft',
        publishedAt: nowIso,
        updatedAt: nowIso,
        commentsEnabled: art.commentsEnabled,
        metaTitle: art.metaTitle || '',
        metaDescription: art.metaDescription || '',
        views24h: 0,
        viewsTotal: 0,
      });
      showToast('ok', 'Articolul a fost duplicat ca ciornă.');
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut duplica articolul.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleArticlePublish = async (art: ArticleRecord) => {
    const nextStatus = art.status === 'published' ? 'draft' : 'published';
    setBusy(true);
    try {
      await setDoc(
        doc(db, 'articles', art.id),
        {
          slug: art.slug,
          title: art.title,
          excerpt: art.excerpt,
          body: art.body,
          category: art.category,
          categorySlug: art.categorySlug,
          tags: art.tags,
          coverImageUrl: art.coverImageUrl,
          coverImageAlt: art.coverImageAlt || art.title,
          coverImageWidth: art.coverImageWidth,
          coverImageHeight: art.coverImageHeight,
          authorName: art.authorName,
          status: nextStatus,
          publishedAt: art.publishedAt || new Date().toISOString(),
          updatedAt: art.updatedAt, // preserve dateModified when only toggling status
          commentsEnabled: art.commentsEnabled,
          metaTitle: art.metaTitle || '',
          metaDescription: art.metaDescription || '',
          views24h: art.views24h,
          viewsTotal: art.viewsTotal,
        }
      );
      let autoPushSent = false;
      if (
        nextStatus === 'published' &&
        settings.pushEnabled !== false &&
        settings.pushAutoOnPublish !== false
      ) {
        try {
          autoPushSent = await dispatchPushAlert({
            title: art.title,
            body: art.excerpt || `Știre nouă în categoria ${art.category}.`,
            url: `/articol/${art.slug}`,
            imageUrl: art.coverImageUrl,
            articleSlug: art.slug,
            autoTriggered: true,
          });
        } catch {
          // Non-blocking
        }
      }
      showToast(
        'ok',
        nextStatus === 'published'
          ? autoPushSent
            ? 'Articol publicat și notificare push trimisă automat.'
            : 'Articol publicat.'
          : 'Articol retras în ciorne.'
      );
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut actualiza statusul articolului.');
    } finally {
      setBusy(false);
    }
  };

  // Pages CRUD
  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    const cleanSlug = slugifyRomanian(editingPage.slug || editingPage.title);
    if (!cleanSlug) {
      showToast('err', 'Slug-ul paginii este obligatoriu.');
      return;
    }
    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      await setDoc(doc(db, 'pages', editingPage.id), {
        slug: cleanSlug,
        title: editingPage.title.trim(),
        body: editingPage.body,
        metaTitle: editingPage.metaTitle?.trim() || '',
        metaDescription: editingPage.metaDescription?.trim() || '',
        status: editingPage.status,
        updatedAt: nowIso,
      });
      setEditingPage(null);
      showToast('ok', 'Pagina a fost salvată.');
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut salva pagina.');
    } finally {
      setBusy(false);
    }
  };

  // Categories & Navigation
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    const slug = slugifyRomanian(name);
    if (!name || !slug) return;
    setBusy(true);
    try {
      const id = `cat_${slug}`;
      await setDoc(doc(db, 'categories', id), {
        slug,
        name,
        intro: newCategoryIntro.trim(),
        order: categories.length + 1,
        visible: true,
      });
      setNewCategoryName('');
      setNewCategoryIntro('');
      showToast('ok', `Categoria „${name}” a fost adăugată.`);
      await loadAllData();
    } catch {
      showToast('err', 'Eroare la adăugarea categoriei.');
    } finally {
      setBusy(false);
    }
  };

  const handleReorderCategory = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= categories.length) return;
    const a = categories[idx];
    const b = categories[target];
    setBusy(true);
    try {
      await Promise.all([
        setDoc(doc(db, 'categories', a.id), {
          slug: a.slug,
          name: a.name,
          intro: a.intro,
          order: b.order,
          visible: a.visible,
        }),
        setDoc(doc(db, 'categories', b.id), {
          slug: b.slug,
          name: b.name,
          intro: b.intro,
          order: a.order,
          visible: b.visible,
        }),
      ]);
      await loadAllData();
    } finally {
      setBusy(false);
    }
  };

  const handleAddNavItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNavLabel.trim() || !newNavHref.trim()) return;
    setBusy(true);
    try {
      const id = `nav_${Date.now()}`;
      await setDoc(doc(db, 'navigation', id), {
        label: newNavLabel.trim(),
        href: newNavHref.trim(),
        order: navItems.length + 1,
        visible: true,
        location: newNavLocation,
      });
      setNewNavLabel('');
      setNewNavHref('/categorie/');
      showToast('ok', 'Link-ul de navigație a fost adăugat.');
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut adăuga link-ul.');
    } finally {
      setBusy(false);
    }
  };

  const handleReorderNav = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= navItems.length) return;
    const a = navItems[idx];
    const b = navItems[target];
    setBusy(true);
    try {
      await Promise.all([
        setDoc(doc(db, 'navigation', a.id), {
          label: a.label,
          href: a.href,
          order: b.order,
          visible: a.visible,
          location: a.location,
        }),
        setDoc(doc(db, 'navigation', b.id), {
          label: b.label,
          href: b.href,
          order: a.order,
          visible: b.visible,
          location: b.location,
        }),
      ]);
      await loadAllData();
    } finally {
      setBusy(false);
    }
  };

  // Ticker & Settings & Admins
  const handleAddTicker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTickerText.trim()) return;
    setBusy(true);
    try {
      const id = `tick_${Date.now()}`;
      await setDoc(doc(db, 'tickerMessages', id), {
        text: newTickerText.trim(),
        href: newTickerHref.trim(),
        order: tickerMessages.length + 1,
        active: true,
      });
      setNewTickerText('');
      setNewTickerHref('');
      showToast('ok', 'Mesajul de breaking news a fost adăugat.');
      await loadAllData();
    } catch {
      showToast('err', 'Eroare la adăugarea mesajului în ticker.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const normalizedUrl = settings.siteUrl
        .trim()
        .replace(/\/+$/, '');
      await setDoc(doc(db, 'settings', 'site'), {
        siteName: settings.siteName.trim() || 'Dolj24',
        siteUrl: normalizedUrl,
        tagline: settings.tagline.trim(),
        defaultTheme: settings.defaultTheme,
        footerText: settings.footerText.trim(),
        popupTitle: settings.popupTitle.trim(),
        popupText: settings.popupText.trim(),
        popupDelaySeconds: Math.min(120, Math.max(0, Number(settings.popupDelaySeconds) || 5)),
        popupEnabled: Boolean(settings.popupEnabled),
        pushEnabled: settings.pushEnabled !== false,
        pushAutoOnPublish: settings.pushAutoOnPublish !== false,
        contactEmail: settings.contactEmail.trim(),
        socialFacebook: settings.socialFacebook.trim(),
        socialInstagram: settings.socialInstagram.trim(),
        socialYoutube: settings.socialYoutube.trim(),
        googleSiteVerification: settings.googleSiteVerification.trim(),
        bingSiteVerification: settings.bingSiteVerification.trim(),
        ga4MeasurementId: settings.ga4MeasurementId.trim(),
        updatedAt: new Date().toISOString(),
      });
      setSettings((prev) => ({ ...prev, siteUrl: normalizedUrl }));
      showToast('ok', 'Setările site-ului, SEO și notificările push au fost salvate în Firestore.');
    } catch {
      showToast('err', 'Nu am putut salva setările.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendManualPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualPushTitle.trim().length < 2 || manualPushBody.trim().length < 2) {
      showToast('err', 'Completează titlul și mesajul notificării push.');
      return;
    }
    setBusy(true);
    try {
      await dispatchPushAlert({
        title: manualPushTitle,
        body: manualPushBody,
        url: manualPushUrl || '/',
        autoTriggered: false,
      });
      setManualPushTitle('');
      setManualPushBody('');
      setManualPushUrl('/');
      showToast('ok', 'Notificarea push a fost trimisă abonaților activi.');
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut trimite notificarea push.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newAdminEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setBusy(true);
    try {
      await setDoc(doc(db, 'admins', email), {
        email,
        role: 'admin',
        addedAt: new Date().toISOString(),
      });
      setNewAdminEmail('');
      showToast('ok', `Administratorul ${email} a fost adăugat.`);
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut adăuga administratorul.');
    } finally {
      setBusy(false);
    }
  };

  // Comments moderation
  const handleModerateComment = async (
    comment: AdminCommentRow,
    status: 'approved' | 'rejected'
  ) => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'comments', comment.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast('ok', status === 'approved' ? 'Comentariu aprobat.' : 'Comentariu respins.');
      await loadAllData();
    } catch {
      showToast('err', 'Nu am putut actualiza statusul comentariului.');
    } finally {
      setBusy(false);
    }
  };

  // Subscribers CSV export & GDPR actions
  const handleExportCsv = () => {
    const header = 'email,status,source,createdAt\n';
    const rows = subscribers
      .map(
        (s) =>
          `"${s.email.replace(/"/g, '""')}","${s.status}","${s.source}","${s.createdAtLabel}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dolj-stiri-abonati-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (articleStatusFilter !== 'all' && a.status !== articleStatusFilter) return false;
      if (articleSearch.trim()) {
        const q = articleSearch.trim().toLowerCase();
        return `${a.title} ${a.slug} ${a.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [articles, articleStatusFilter, articleSearch]);

  const filteredComments = useMemo(() => {
    if (commentFilter === 'all') return comments;
    return comments.filter((c) => c.status === commentFilter);
  }, [comments, commentFilter]);

  const filteredSubscribers = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter((s) => s.email.toLowerCase().includes(q));
  }, [subscribers, subSearch]);

  const handleAdminGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browserul a blocat fereastra pop-up Google. Permite ferestrele pop-up pentru acest site sau deschide aplicația într-o filă nouă.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Fereastra de autentificare Google a fost închisă înainte de finalizare.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Domeniul curent nu este autorizat în Firebase Auth. Deschide aplicația pe domeniul autorizat sau adaugă-l în Firebase Console.'
        );
      } else {
        setAuthError(`Autentificarea Google a eșuat${code ? ` (${code})` : ''}. Încearcă din nou.`);
      }
    } finally {
      setSigningIn(false);
    }
  };

  // Auth Gate
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="max-w-sm w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 text-center space-y-4">
          <RefreshCw className="w-5 h-5 text-[var(--accent)] animate-spin mx-auto" />
          <p className="text-sm text-[var(--text-secondary)]">
            Se verifică accesul de administrator...
          </p>
          <div className="pt-1 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleAdminGoogleSignIn}
              className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer disabled:opacity-60"
            >
              {signingIn ? 'Se deschide Google...' : 'Autentificare cu Google'}
            </button>
            <Link
              href="/"
              className="px-3 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Înapoi la site
            </Link>
          </div>
          {authError && (
            <p className="text-xs text-[var(--danger)] leading-relaxed">{authError}</p>
          )}
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="max-w-md w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Acces restricționat · Administrare</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {user
              ? `Contul ${user.email} nu are permisiuni de administrator.`
              : 'Autentifică-te cu un cont Google autorizat pentru a gestiona conținutul Dolj24.'}
          </p>
          {authError && (
            <p className="text-xs text-[var(--danger)] border border-[var(--danger)] bg-[var(--bg-canvas)] p-3 leading-relaxed">
              {authError}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            {!user ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleAdminGoogleSignIn}
                className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer disabled:opacity-60"
              >
                {signingIn ? 'Se deschide Google...' : 'Autentificare cu Google'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => logout()}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
              >
                Deconectare
              </button>
            )}
            <Link
              href="/"
              className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Înapoi la site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const fierbinteTop3 = [...articles]
    .filter((a) => a.status === 'published')
    .sort((a, b) => b.views24h - a.views24h)
    .slice(0, 3);

  const pendingCommentsCount = comments.filter((c) => c.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Admin Bar */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-editorial text-xl font-bold text-[var(--text-primary)]">
              Dolj24 · Admin
            </span>
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
            >
              Vezi site-ul <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadAllData}
              disabled={busy}
              className="p-2 border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              title="Reîmprospătează datele"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
            <span className="hidden md:inline text-xs text-[var(--text-muted)]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--danger)] hover:border-[var(--danger)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Ieșire
            </button>
          </div>
        </div>
      </header>

      {/* Inline Toast */}
      {toast && (
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`px-4 py-3 text-sm border flex items-center justify-between ${
              toast.type === 'ok'
                ? 'border-[var(--success)] bg-[var(--bg-surface)] text-[var(--success)]'
                : 'border-[var(--danger)] bg-[var(--bg-surface)] text-[var(--danger)]'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Inline Confirm Modal (replaces window.confirm) */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-md w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h2 className="font-editorial text-xl font-bold">{confirmAction.title}</h2>
            <p className="text-sm text-[var(--text-secondary)]">{confirmAction.message}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
                className="px-4 py-2 text-xs font-semibold bg-[var(--danger)] text-white cursor-pointer"
              >
                Confirmă ștergerea
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Tabs */}
        <nav className="lg:col-span-3 space-y-1">
          {[
            { id: 'dashboard', label: 'Panou & Statistici', icon: BarChart3 },
            { id: 'articles', label: `Articole (${articles.length})`, icon: FileText },
            { id: 'pages', label: `Pagini (${pages.length})`, icon: LayoutGrid },
            { id: 'navigation', label: 'Navigație & Categorii', icon: LayoutGrid },
            { id: 'settings', label: 'Ticker, Popup & Setări SEO', icon: Settings },
            { id: 'poll', label: 'Sondajul zilei', icon: ListChecks },
            { id: 'facebook', label: 'Facebook & Auto-Post', icon: Share2 },
            { id: 'listings', label: 'Anunțuri Dolj', icon: Tag },
            { id: 'community', label: 'Chat Live & Forum', icon: MessagesSquare },
            { id: 'push', label: `Notificări Push (${pushNotifications.length})`, icon: BellRing },
            {
              id: 'comments',
              label: `Comentarii (${pendingCommentsCount} noi)`,
              icon: MessageSquare,
            },
            { id: 'subscribers', label: `Abonați (${subscribers.length})`, icon: Mail },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Content Area */}
        <main className="lg:col-span-9 space-y-6">
          {/* TAB 1: DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-editorial text-2xl font-bold">Statistici și stare redacție</h1>
                  <p className="text-xs text-[var(--text-muted)]">
                    {stats?.note || 'Statistici aproximative bazate pe hash zilnic anonimizat (fără stocare IP).'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveDailySnapshots}
                    className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Database className="w-3.5 h-3.5 text-[var(--accent)]" /> Salvează snapshot BNR & Aur
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSeedDemoData}
                    className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Database className="w-3.5 h-3.5" /> Populează Firestore cu datele demo
                  </button>
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">Vizite azi</p>
                  <p className="text-2xl font-bold text-[var(--accent)] mt-1">
                    {stats?.today.pageViews.toLocaleString('ro-RO') ?? '—'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Unici (aprox.): {stats?.today.uniqueVisitorsApprox.toLocaleString('ro-RO') ?? '—'}
                  </p>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">Ultimele 7 zile</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.last7Days.pageViews.toLocaleString('ro-RO') ?? '—'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Unici (aprox.): {stats?.last7Days.uniqueVisitorsApprox.toLocaleString('ro-RO') ?? '—'}
                  </p>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">Ultimele 30 de zile</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.last30Days.pageViews.toLocaleString('ro-RO') ?? '—'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Unici (aprox.): {stats?.last30Days.uniqueVisitorsApprox.toLocaleString('ro-RO') ?? '—'}
                  </p>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">Conținut & Comunitate</p>
                  <p className="text-2xl font-bold mt-1">{articles.length} articole</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    {subscribers.length} abonați · {pendingCommentsCount} comentarii în așteptare
                  </p>
                </div>
              </div>

              {/* 30-day Chart */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider mb-4">
                  Evoluție vizite zilnice (30 zile)
                </h2>
                {stats?.dailySeries?.length ? (
                  <AdminCharts data={stats.dailySeries} />
                ) : (
                  <p className="text-sm text-[var(--text-muted)]">Se încarcă graficul...</p>
                )}
              </div>

              {/* Fierbinte & Top Article */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider mb-3 inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[var(--accent)]" /> Articole Fierbinți (24h)
                </h2>
                {fierbinteTop3.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    Nu există încă articole salvate în Firestore. Apasă „Populează Firestore cu datele demo” pentru a începe.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)] text-sm">
                    {fierbinteTop3.map((art) => (
                      <li key={art.id} className="py-2.5 flex items-center justify-between gap-3">
                        <Link
                          href={`/articol/${art.slug}`}
                          className="font-semibold hover:text-[var(--accent)] truncate"
                        >
                          {art.title}
                        </Link>
                          <a
                            href={`/api/social-card/${art.slug}?format=square&download=1`}
                            target="_blank"
                            rel="nofollow noopener noreferrer"
                            title="Descarcă card Facebook / Instagram (1080×1080)"
                            className="px-2 py-1 text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                          >
                            Card FB
                          </a>
                          <a
                            href={`/api/social-card/${art.slug}?format=story&download=1`}
                            target="_blank"
                            rel="nofollow noopener noreferrer"
                            title="Descarcă Story / Reels (1080×1920)"
                            className="px-2 py-1 text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                          >
                            Story
                          </a>
                        <span className="text-xs tabular-nums text-[var(--text-muted)] shrink-0">
                          {art.views24h} vizualizări / 24h
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ARTICLES */}
          {tab === 'articles' && (
            <div className="space-y-5">
              {!editingArticle && (
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <Download className="w-4 h-4 text-[var(--accent)]" />
                      Import știre automat (AI)
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setImportMode('url')}
                        className={`px-3 py-1 text-xs font-semibold border cursor-pointer ${
                          importMode === 'url'
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        Din link (Site / FB public)
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportMode('text')}
                        className={`px-3 py-1 text-xs font-semibold border cursor-pointer ${
                          importMode === 'text'
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        Din text (Facebook / Comunicat)
                      </button>
                    </div>
                  </div>

                  {importMode === 'url' ? (
                    <div className="flex flex-col md:flex-row gap-2">
                      <input
                        type="url"
                        value={importUrl}
                        onChange={(e) => setImportUrl(e.target.value)}
                        placeholder="https://exemplu.ro/stire... sau link postare publică Facebook"
                        disabled={importBusy}
                        className="flex-1 px-3 py-2 text-sm border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        disabled={importBusy || !importUrl.trim()}
                        onClick={() => handleImportFromUrl(false)}
                        className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {importBusy ? 'Se preia...' : 'Preia în editor'}
                      </button>
                      <button
                        type="button"
                        disabled={importBusy || !importUrl.trim()}
                        onClick={() => handleImportFromUrl(true)}
                        className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {importBusy ? 'Se procesează...' : 'Preia și publică'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <textarea
                        rows={5}
                        value={importText}
                        onChange={(e) => setImportText(e.target.value)}
                        placeholder="Dă copy-paste aici la textul postării de pe Facebook sau comunicatului (ex. ISU Dolj, IPJ Dolj, Primărie)..."
                        disabled={importBusy}
                        className="w-full px-3 py-2 text-sm border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <div className="flex flex-col md:flex-row gap-2">
                        <input
                          type="text"
                          value={importSource}
                          onChange={(e) => setImportSource(e.target.value)}
                          placeholder="Sursă (opțional, ex: Facebook / ISU Dolj)"
                          disabled={importBusy}
                          className="md:w-64 px-3 py-2 text-sm border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                        <input
                          type="url"
                          value={importImageUrl}
                          onChange={(e) => setImportImageUrl(e.target.value)}
                          placeholder="Link poză (opțional, Click dreapta -> Copy image address)"
                          disabled={importBusy}
                          className="flex-1 px-3 py-2 text-sm border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          disabled={importBusy || importText.trim().length < 40}
                          onClick={() => handleImportFromUrl(false)}
                          className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {importBusy ? 'Se generează...' : 'Preia în editor'}
                        </button>
                        <button
                          type="button"
                          disabled={importBusy || importText.trim().length < 40}
                          onClick={() => handleImportFromUrl(true)}
                          className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {importBusy ? 'Se publică...' : 'Preia și publică'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {editingArticle ? (
                <form
                  onSubmit={handleSaveArticle}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
                >
                  <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                    <h2 className="font-editorial text-2xl font-bold">
                      {originalSlugBeforeEdit ? 'Editează articol' : 'Articol nou'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setEditingArticle(null)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      ← Înapoi la listă
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Titlu *</label>
                      <input
                        type="text"
                        required
                        value={editingArticle.title}
                        onChange={(e) => {
                          const title = e.target.value;
                          setEditingArticle((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  title,
                                  slug: slugLockedManually ? prev.slug : slugifyRomanian(title),
                                }
                              : null
                          );
                        }}
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Slug URL (fără diacritice) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingArticle.slug}
                        onChange={(e) => {
                          setSlugLockedManually(true);
                          setEditingArticle((prev) =>
                            prev ? { ...prev, slug: slugifyRomanian(e.target.value) } : null
                          );
                        }}
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-mono"
                      />
                      {originalStatusBeforeEdit === 'published' &&
                        originalSlugBeforeEdit &&
                        editingArticle.slug !== originalSlugBeforeEdit && (
                          <p className="text-[11px] text-[var(--warning)] mt-1">
                            Schimbarea slug-ului va crea automat o redirecționare permanentă 301 de la /articol/{originalSlugBeforeEdit}.
                          </p>
                        )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Categorie *</label>
                      <select
                        value={editingArticle.categorySlug}
                        onChange={(e) => {
                          const slug = e.target.value;
                          const cat = categories.find((c) => c.slug === slug);
                          setEditingArticle((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  categorySlug: slug,
                                  category: cat?.name || slug,
                                }
                              : null
                          );
                        }}
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      >
                        {(categories.length ? categories : DEMO_CATEGORIES).map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Status</label>
                      <select
                        value={editingArticle.status}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev
                              ? { ...prev, status: e.target.value as ArticleRecord['status'] }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      >
                        <option value="draft">Ciornă (Draft)</option>
                        <option value="published">Publicat</option>
                        <option value="scheduled">Programat</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Data publicării / programării (ISO)
                      </label>
                      <input
                        type="datetime-local"
                        value={editingArticle.publishedAt.slice(0, 16)}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev
                              ? { ...prev, publishedAt: new Date(e.target.value).toISOString() }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Autor</label>
                      <input
                        type="text"
                        value={editingArticle.authorName}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev ? { ...prev, authorName: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Etichete (separate prin virgulă)
                      </label>
                      <input
                        type="text"
                        value={editingArticle.tags.join(', ')}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  tags: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  {/* Cover Image + Mandatory Alt Text + Discover 1200px Width Warning */}
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                      Imagine de copertă (SEO & Google Discover)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {COVER_PRESETS.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          onClick={() =>
                            setEditingArticle((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    coverImageUrl: p.url,
                                    coverImageWidth: p.w,
                                    coverImageHeight: p.h,
                                  }
                                : null
                            )
                          }
                          className="px-2.5 py-1 text-[11px] border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">URL Imagine</label>
                        <input
                          type="text"
                          value={editingArticle.coverImageUrl}
                          onChange={(e) =>
                            setEditingArticle((prev) =>
                              prev ? { ...prev, coverImageUrl: e.target.value } : null
                            )
                          }
                          className="w-full px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                        />
                        <label className="block text-xs font-semibold mb-1 mt-3">
                          URL Video (YouTube / MP4 / HLS — preluat automat sau manual)
                        </label>
                        <input
                          type="text"
                          placeholder="https://www.youtube.com/watch?v=... sau link .mp4 / .m3u8"
                          value={editingArticle.videoUrl ?? videoMap[editingArticle.slug]?.videoUrl ?? ''}
                          onChange={(e) =>
                            setEditingArticle((prev) =>
                              prev ? { ...prev, videoUrl: e.target.value } : null
                            )
                          }
                          className="w-full px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Lățime imagine (px)
                        </label>
                        <input
                          type="number"
                          value={editingArticle.coverImageWidth}
                          onChange={(e) =>
                            setEditingArticle((prev) =>
                              prev ? { ...prev, coverImageWidth: Number(e.target.value) } : null
                            )
                          }
                          className="w-full px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] tabular-nums"
                        />
                      </div>
                    </div>
                    {editingArticle.coverImageWidth < 1200 && (
                      <p className="text-xs text-[var(--warning)] inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Atenție: imaginea are lățimea sub 1200 px ({editingArticle.coverImageWidth} px). Google Discover recomandă minimum 1200 px lățime.
                      </p>
                    )}
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Text alternativ imagine (Alt text — se completează automat din titlu dacă rămâne gol)
                      </label>
                      <input
                        type="text"
                        value={editingArticle.coverImageAlt}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev ? { ...prev, coverImageAlt: e.target.value } : null
                          )
                        }
                        placeholder="Descrie clar ce apare în fotografie (ex: Piața Mihai Viteazul din Craiova)"
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Lead / Rezumat scurt (Excerpt) *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={editingArticle.excerpt}
                      onChange={(e) =>
                        setEditingArticle((prev) =>
                          prev ? { ...prev, excerpt: e.target.value } : null
                        )
                      }
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Conținut articol (HTML editorial curat: &lt;p&gt;, &lt;h2&gt;, &lt;ul&gt;, &lt;blockquote&gt;) *
                    </label>
                    <textarea
                      required
                      rows={10}
                      value={editingArticle.body}
                      onChange={(e) =>
                        setEditingArticle((prev) =>
                          prev ? { ...prev, body: e.target.value } : null
                        )
                      }
                      className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                    />
                  </div>

                  {/* SEO Meta fields */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Meta Title ({(editingArticle.metaTitle || editingArticle.title).length}/47 recomandat)
                      </label>
                      <input
                        type="text"
                        value={editingArticle.metaTitle || ''}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev ? { ...prev, metaTitle: e.target.value } : null
                          )
                        }
                        placeholder="Lasă gol pentru generare automată"
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Meta Description ({(editingArticle.metaDescription || '').length}/150-160 caractere)
                      </label>
                      <input
                        type="text"
                        value={editingArticle.metaDescription || ''}
                        onChange={(e) =>
                          setEditingArticle((prev) =>
                            prev ? { ...prev, metaDescription: e.target.value } : null
                          )
                        }
                        placeholder="Lasă gol pentru generare din lead"
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingArticle.commentsEnabled}
                      onChange={(e) =>
                        setEditingArticle((prev) =>
                          prev ? { ...prev, commentsEnabled: e.target.checked } : null
                        )
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>Permite comentarii moderate pe acest articol</span>
                  </label>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setEditingArticle(null)}
                      className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] cursor-pointer"
                    >
                      Renunță
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Salvează articolul
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="search"
                        value={articleSearch}
                        onChange={(e) => setArticleSearch(e.target.value)}
                        placeholder="Caută după titlu sau slug..."
                        className="px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                      <select
                        value={articleStatusFilter}
                        onChange={(e) =>
                          setArticleStatusFilter(e.target.value as typeof articleStatusFilter)
                        }
                        className="px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      >
                        <option value="all">Toate statusurile</option>
                        <option value="published">Publicate</option>
                        <option value="draft">Ciorne</option>
                        <option value="scheduled">Programate</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!articles.some((a) => a.id === 'art-craiova-transport') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleImportSilviuArticles}
                          className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5 text-[var(--accent)]" /> Importă articolele SILVIU în Firestore
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={openNewArticle}
                        className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Articol nou
                      </button>
                    </div>
                  </div>

                  {articles.some((a) => a.status === 'draft') && (
                    <div className="border border-[var(--warning)]/50 bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[var(--text-secondary)]">
                        Ai{' '}
                        <strong className="text-[var(--warning)]">
                          {articles.filter((a) => a.status === 'draft').length} articole salvate ca ciornă (draft)
                        </strong>
                        . Ciornele nu apar pe site până nu sunt trecute în statusul „Publicat”.
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePublishAllDrafts}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer shrink-0"
                      >
                        Publică toate ciornele acum
                      </button>
                    </div>
                  )}

                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
                    {filteredArticles.length === 0 ? (
                      <p className="p-6 text-sm text-[var(--text-muted)]">
                        Nu există articole care să corespundă filtrului.
                      </p>
                    ) : (
                      filteredArticles.map((art) => (
                        <div
                          key={art.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-[var(--text-muted)] mb-1">
                              <span
                                className={`font-bold uppercase ${
                                  art.status === 'published'
                                    ? 'text-[var(--success)]'
                                    : art.status === 'scheduled'
                                    ? 'text-[var(--warning)]'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {art.status}
                              </span>
                              {' · '}
                              <span>{art.category}</span>
                              {' · '}
                              <span className="font-mono">/articol/{art.slug}</span>
                            </p>
                            <p className="font-editorial text-base font-bold truncate">{art.title}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditArticle(art)}
                              className="px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                            >
                              Editează
                            </button>
                            {art.status === 'published' && (
                              <button
                                type="button"
                                disabled={fbPostingSlug === art.slug}
                                onClick={() => handleManualFacebookPost(art)}
                                title={
                                  fbPostedMap[art.slug]
                                    ? `Deja postat (${fbPostedMap[art.slug].mode}). Apasă pentru repostare.`
                                    : 'Postează acest articol pe Facebook'
                                }
                                className={`px-2.5 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                                  fbPostedMap[art.slug]
                                    ? 'border-[var(--success)]/50 text-[var(--success)] hover:border-[var(--accent)]'
                                    : 'border-[var(--border-hairline)] hover:border-[var(--accent)]'
                                }`}
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                {fbPostingSlug === art.slug
                                  ? '...'
                                  : fbPostedMap[art.slug]
                                  ? 'FB ✓'
                                  : 'Postează FB'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleArticlePublish(art)}
                              className="px-2.5 py-1.5 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                              title={art.status === 'published' ? 'Retrage' : 'Publică'}
                            >
                              {art.status === 'published' ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateArticle(art)}
                              className="px-2.5 py-1.5 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                              title="Duplică articol"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Șterge articolul?',
                                  message: `Articolul „${art.title}” va fi șters definitiv din Firestore.`,
                                  onConfirm: async () => {
                                    await deleteDoc(doc(db, 'articles', art.id));
                                    showToast('ok', 'Articol șters.');
                                    await loadAllData();
                                  },
                                })
                              }
                              className="px-2.5 py-1.5 text-xs border border-[var(--border-hairline)] text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
                              title="Șterge articol"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: PAGES */}
          {tab === 'pages' && (
            <div className="space-y-5">
              {editingPage ? (
                <form
                  onSubmit={handleSavePage}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
                    <h2 className="font-editorial text-2xl font-bold">Editează pagină</h2>
                    <button
                      type="button"
                      onClick={() => setEditingPage(null)}
                      className="text-xs text-[var(--text-muted)] cursor-pointer"
                    >
                      ← Înapoi
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Titlu</label>
                      <input
                        type="text"
                        required
                        value={editingPage.title}
                        onChange={(e) =>
                          setEditingPage((prev) =>
                            prev ? { ...prev, title: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Slug</label>
                      <input
                        type="text"
                        required
                        value={editingPage.slug}
                        onChange={(e) =>
                          setEditingPage((prev) =>
                            prev ? { ...prev, slug: slugifyRomanian(e.target.value) } : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Meta Title</label>
                      <input
                        type="text"
                        value={editingPage.metaTitle || ''}
                        onChange={(e) =>
                          setEditingPage((prev) =>
                            prev ? { ...prev, metaTitle: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Meta Description</label>
                      <input
                        type="text"
                        value={editingPage.metaDescription || ''}
                        onChange={(e) =>
                          setEditingPage((prev) =>
                            prev ? { ...prev, metaDescription: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Conținut HTML</label>
                    <textarea
                      rows={10}
                      required
                      value={editingPage.body}
                      onChange={(e) =>
                        setEditingPage((prev) =>
                          prev ? { ...prev, body: e.target.value } : null
                        )
                      }
                      className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingPage(null)}
                      className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] cursor-pointer"
                    >
                      Anulează
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                    >
                      Salvează pagina
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[var(--text-muted)]">
                      Include paginile statice și textele editoriale pentru /curs-valutar, /pret-aur și /vreme/craiova.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPage({
                          id: `page_${Date.now()}`,
                          slug: '',
                          title: '',
                          body: '<p></p>',
                          metaTitle: '',
                          metaDescription: '',
                          status: 'published',
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Pagină nouă
                    </button>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
                    {pages.map((p) => (
                      <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-sm">{p.title}</p>
                          <p className="text-xs font-mono text-[var(--text-muted)]">/pagina/{p.slug}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPage({ ...p })}
                            className="px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                          >
                            Editează
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                title: 'Șterge pagina?',
                                message: `Pagina „${p.title}” va fi ștearsă definitiv.`,
                                onConfirm: async () => {
                                  await deleteDoc(doc(db, 'pages', p.id));
                                  showToast('ok', 'Pagină ștearsă.');
                                  await loadAllData();
                                },
                              })
                            }
                            className="p-1.5 text-[var(--danger)] border border-[var(--border-hairline)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: NAVIGATION & CATEGORIES */}
          {tab === 'navigation' && (
            <div className="space-y-8">
              {/* Categories */}
              <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="font-editorial text-xl font-bold">Categorii și texte introductive</h2>
                <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nume categorie nouă"
                    className="px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <input
                    type="text"
                    value={newCategoryIntro}
                    onChange={(e) => setNewCategoryIntro(e.target.value)}
                    placeholder="Text introductiv categorie (SEO)"
                    className="px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                  >
                    + Adaugă categorie
                  </button>
                </form>

                <div className="divide-y divide-[var(--border-hairline)]">
                  {categories.map((cat, idx) => (
                    <div key={cat.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {cat.name}{' '}
                          <span className="text-xs font-mono text-[var(--text-muted)]">
                            (/categorie/{cat.slug})
                          </span>
                        </p>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-1">{cat.intro}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReorderCategory(idx, -1)}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                          title="Mută sus"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReorderCategory(idx, 1)}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                          title="Mută jos"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await setDoc(doc(db, 'categories', cat.id), {
                              slug: cat.slug,
                              name: cat.name,
                              intro: cat.intro,
                              order: cat.order,
                              visible: !cat.visible,
                            });
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                          title={cat.visible ? 'Ascunde' : 'Afișează'}
                        >
                          {cat.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Șterge categoria?',
                              message: `Categoria „${cat.name}” va fi ștearsă.`,
                              onConfirm: async () => {
                                await deleteDoc(doc(db, 'categories', cat.id));
                                await loadAllData();
                              },
                            })
                          }
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Header & Footer Navigation Links */}
              <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="font-editorial text-xl font-bold">Link-uri meniu & footer</h2>
                <form onSubmit={handleAddNavItem} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={newNavLabel}
                    onChange={(e) => setNewNavLabel(e.target.value)}
                    placeholder="Etichetă link"
                    className="px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <input
                    type="text"
                    required
                    value={newNavHref}
                    onChange={(e) => setNewNavHref(e.target.value)}
                    placeholder="/categorie/local"
                    className="px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <select
                    value={newNavLocation}
                    onChange={(e) => setNewNavLocation(e.target.value as 'header' | 'footer')}
                    className="px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  >
                    <option value="header">Meniu principal (Header)</option>
                    <option value="footer">Subsol (Footer)</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                  >
                    + Adaugă link
                  </button>
                </form>

                <div className="divide-y divide-[var(--border-hairline)]">
                  {navItems.map((item, idx) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {item.label}{' '}
                          <span className="text-xs text-[var(--accent)]">[{item.location}]</span>
                        </p>
                        <p className="text-xs font-mono text-[var(--text-muted)]">{item.href}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReorderNav(idx, -1)}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReorderNav(idx, 1)}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await setDoc(doc(db, 'navigation', item.id), {
                              label: item.label,
                              href: item.href,
                              order: item.order,
                              visible: !item.visible,
                              location: item.location,
                            });
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                        >
                          {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'navigation', item.id));
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: TICKER, POPUP, SETTINGS & ADMINS */}
          {tab === 'settings' && (
            <div className="space-y-8">
              {/* Ticker Messages */}
              <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="font-editorial text-xl font-bold">Banda Breaking News (Ticker)</h2>
                <form onSubmit={handleAddTicker} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newTickerText}
                    onChange={(e) => setNewTickerText(e.target.value)}
                    placeholder="Text știre breaking news..."
                    className="px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <input
                    type="text"
                    value={newTickerHref}
                    onChange={(e) => setNewTickerHref(e.target.value)}
                    placeholder="Link opțional (ex: /articol/...)"
                    className="px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                  >
                    + Adaugă în ticker
                  </button>
                </form>

                <ul className="divide-y divide-[var(--border-hairline)]">
                  {tickerMessages.map((msg) => (
                    <li key={msg.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <span className={msg.active ? '' : 'line-through text-[var(--text-muted)]'}>
                        {msg.text}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await setDoc(doc(db, 'tickerMessages', msg.id), {
                              text: msg.text,
                              href: msg.href || '',
                              order: msg.order,
                              active: !msg.active,
                            });
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                        >
                          {msg.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'tickerMessages', msg.id));
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* General, Popup, Theme & SEO Verification Settings */}
              <form
                onSubmit={handleSaveSettings}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5"
              >
                <h2 className="font-editorial text-xl font-bold">
                  Setări site, Popup abonare, Temă și SEO (fără variabile de mediu)
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Nume site</label>
                    <input
                      type="text"
                      value={settings.siteName}
                      onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Temă implicită</label>
                    <select
                      value={settings.defaultTheme}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultTheme: e.target.value as ThemeId })
                      }
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    >
                      {THEME_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Subtitlu (Tagline)</label>
                    <input
                      type="text"
                      value={settings.tagline}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Text Subsol (Footer)</label>
                    <textarea
                      rows={2}
                      value={settings.footerText}
                      onChange={(e) => setSettings({ ...settings, footerText: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Titlu Popup abonare</label>
                    <input
                      type="text"
                      value={settings.popupTitle}
                      onChange={(e) => setSettings({ ...settings, popupTitle: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Întârziere Popup (secunde, minim 5s)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={settings.popupDelaySeconds}
                      onChange={(e) =>
                        setSettings({ ...settings, popupDelaySeconds: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Text Popup abonare</label>
                    <input
                      type="text"
                      value={settings.popupText}
                      onChange={(e) => setSettings({ ...settings, popupText: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">E-mail contact redacție</label>
                    <input
                      type="email"
                      value={settings.contactEmail}
                      onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                </div>

                {/* SEO & Analytics Configuration (managed directly in Admin instead of env vars) */}
                <div className="border-t border-[var(--border-hairline)] pt-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Domeniu Canonic, Verificare Motoare de Căutare & Analytics (GA4)
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Toate cele 4 valori sunt salvate direct în baza de date și aplicate automat în canonical, sitemap.xml, robots.txt și meta tag-uri.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        URL Site Public (domeniu canonic & sitemap)
                      </label>
                      <input
                        type="url"
                        value={settings.siteUrl}
                        onChange={(e) => setSettings({ ...settings, siteUrl: e.target.value })}
                        placeholder="https://dolj24.com"
                        className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Google Analytics 4 ID (opțional, doar cu consimțământ)
                      </label>
                      <input
                        type="text"
                        value={settings.ga4MeasurementId}
                        onChange={(e) =>
                          setSettings({ ...settings, ga4MeasurementId: e.target.value })
                        }
                        placeholder="G-XXXXXXXXXX"
                        className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Google Search Console (cod verificare meta tag)
                      </label>
                      <input
                        type="text"
                        value={settings.googleSiteVerification}
                        onChange={(e) =>
                          setSettings({ ...settings, googleSiteVerification: e.target.value })
                        }
                        placeholder="cod verificare google-site-verification"
                        className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Bing Webmaster Tools (cod verificare msvalidate.01)
                      </label>
                      <input
                        type="text"
                        value={settings.bingSiteVerification}
                        onChange={(e) =>
                          setSettings({ ...settings, bingSiteVerification: e.target.value })
                        }
                        placeholder="cod verificare msvalidate.01"
                        className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.popupEnabled}
                      onChange={(e) => setSettings({ ...settings, popupEnabled: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <span>Activează popup-ul de abonare la newsletter</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.pushEnabled !== false}
                      onChange={(e) => setSettings({ ...settings, pushEnabled: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <span>Activează butonul de notificări push pentru cititori</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.pushAutoOnPublish !== false}
                      onChange={(e) =>
                        setSettings({ ...settings, pushAutoOnPublish: e.target.checked })
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>Trimite automat notificare push la publicarea unui articol nou</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Salvează setările
                </button>
              </form>

              {/* Admins Allowlist */}
              <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="font-editorial text-xl font-bold inline-flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--accent)]" /> Administratori autorizați
                </h2>
                <form onSubmit={handleAddAdminEmail} className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="editor@exemplu.ro"
                    className="flex-1 px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                  >
                    + Adaugă admin
                  </button>
                </form>
                <ul className="divide-y divide-[var(--border-hairline)] text-sm">
                  {adminUsers.map((adm) => (
                    <li key={adm.id} className="py-2 flex items-center justify-between">
                      <span>
                        {adm.email} <span className="text-xs text-[var(--text-muted)]">({adm.role})</span>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'admins', adm.id));
                          await loadAllData();
                        }}
                        className="p-1.5 text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {/* TAB 5B: PUSH NOTIFICATIONS */}
          {tab === 'push' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-editorial text-2xl font-bold inline-flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-[var(--accent)]" /> Notificări Push Automate
                </h1>
              </div>

              {/* Automatic Push Controls */}
              <form
                onSubmit={handleSaveSettings}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <h2 className="font-editorial text-xl font-bold">Automatizare la publicare</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Cititorii se pot abona direct din butonul „Notificări” din bara de sus. Când publici un articol nou (sau schimbi o ciornă în Publicat), alerta push pornește automat către toți cititorii abonați (notificare nativă în browser + alertă live în pagină).
                </p>
                <div className="space-y-2.5">
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.pushEnabled !== false}
                      onChange={(e) => setSettings({ ...settings, pushEnabled: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <span>Activează sistemul de notificări push pe site</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.pushAutoOnPublish !== false}
                      onChange={(e) =>
                        setSettings({ ...settings, pushAutoOnPublish: e.target.checked })
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>Trimite automat notificare push la fiecare articol nou publicat</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Salvează regulile push
                </button>
              </form>

              {/* Manual Breaking News Push */}
              <form
                onSubmit={handleSendManualPush}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <h2 className="font-editorial text-xl font-bold">
                  Trimite alertă Breaking News manual
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Titlu alertă *</label>
                    <input
                      type="text"
                      required
                      maxLength={155}
                      value={manualPushTitle}
                      onChange={(e) => setManualPushTitle(e.target.value)}
                      placeholder="Ex: Cod galben de furtuni în județul Dolj în următoarele ore"
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Mesaj scurt *</label>
                    <textarea
                      rows={2}
                      required
                      maxLength={290}
                      value={manualPushBody}
                      onChange={(e) => setManualPushBody(e.target.value)}
                      placeholder="Rezumatul scurt care apare în notificarea cititorilor..."
                      className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">
                      Link destinație (relativ, ex: /articol/slug-articol sau /vreme/craiova)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={manualPushUrl}
                      onChange={(e) => setManualPushUrl(e.target.value)}
                      placeholder="/articol/..."
                      className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Trimite notificare push acum
                </button>
              </form>

              {/* Sent Push History */}
              <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="font-editorial text-xl font-bold">
                  Istoric notificări trimise ({pushNotifications.length})
                </h2>
                {pushNotifications.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    Nu a fost trimisă încă nicio notificare push. Publică un articol sau folosește formularul de mai sus.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)]">
                    {pushNotifications.map((item) => (
                      <li
                        key={item.id}
                        className="py-3 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`px-2 py-0.5 font-bold uppercase ${
                                item.autoTriggered
                                  ? 'bg-[var(--bg-elevated)] text-[var(--accent)] border border-[var(--accent)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                              }`}
                            >
                              {item.autoTriggered ? 'Automat la publicare' : 'Manual'}
                            </span>
                            <span className="text-[var(--text-muted)] font-mono">
                              {formatTs(item.createdAt)}
                            </span>
                            <span className="text-[var(--text-muted)] font-mono truncate">
                              {item.url}
                            </span>
                          </div>
                          <p className="font-semibold text-sm text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">{item.body}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'pushNotifications', item.id));
                            showToast('ok', 'Notificarea a fost ștearsă din istoric.');
                            await loadAllData();
                          }}
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                          title="Șterge din istoric"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* TAB 6: COMMENTS MODERATION */}
          {tab === 'comments' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h1 className="font-editorial text-2xl font-bold">Moderare comentarii</h1>
                <select
                  value={commentFilter}
                  onChange={(e) => setCommentFilter(e.target.value as typeof commentFilter)}
                  className="px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                >
                  <option value="all">Toate ({comments.length})</option>
                  <option value="pending">În așteptare ({pendingCommentsCount})</option>
                  <option value="approved">Aprobate</option>
                  <option value="rejected">Respinse</option>
                </select>
              </div>

              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
                {filteredComments.length === 0 ? (
                  <p className="p-6 text-sm text-[var(--text-muted)]">Nu există comentarii în această listă.</p>
                ) : (
                  filteredComments.map((c) => (
                    <div key={c.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          <strong className="text-[var(--text-primary)]">{c.authorName}</strong> ·{' '}
                          {c.articleSlug ? `/articol/${c.articleSlug}` : c.articleId} · {c.createdAtLabel}
                        </span>
                        <span className="font-bold uppercase text-[var(--accent)]">{c.status}</span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)]">{c.text}</p>
                      <div className="flex items-center gap-2 pt-1">
                        {c.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleModerateComment(c, 'approved')}
                            className="px-3 py-1 text-xs font-semibold bg-[var(--success)] text-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Aprobă
                          </button>
                        )}
                        {c.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleModerateComment(c, 'rejected')}
                            className="px-3 py-1 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--warning)] cursor-pointer"
                          >
                            Respinge
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'comments', c.id));
                            showToast('ok', 'Comentariu șters.');
                            await loadAllData();
                          }}
                          className="px-3 py-1 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          Șterge
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 7: SUBSCRIBERS */}
          {tab === 'subscribers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h1 className="font-editorial text-2xl font-bold">Abonați Newsletter</h1>
                  <input
                    type="search"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder="Caută e-mail..."
                    className="px-3 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Exportă CSV
                </button>
              </div>

              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
                {filteredSubscribers.length === 0 ? (
                  <p className="p-6 text-sm text-[var(--text-muted)]">Nu există abonați înregistrați.</p>
                ) : (
                  filteredSubscribers.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{s.email}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Status: <strong className="text-[var(--accent)]">{s.status}</strong> · Sursă:{' '}
                          {s.source} · {s.createdAtLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.status !== 'confirmed' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await setDoc(doc(db, 'subscribers', s.id), {
                                email: s.email,
                                status: 'confirmed',
                                source: s.source,
                                confirmedAt: new Date().toISOString(),
                              });
                              await loadAllData();
                            }}
                            className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] text-[var(--success)] cursor-pointer"
                          >
                            Confirmă
                          </button>
                        )}
                        {s.status !== 'unsubscribed' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await setDoc(doc(db, 'subscribers', s.id), {
                                email: s.email,
                                status: 'unsubscribed',
                                source: s.source,
                              });
                              await loadAllData();
                            }}
                            className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] text-[var(--warning)] cursor-pointer"
                          >
                            Dezabonează
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Șterge datele abonatului (GDPR)?',
                              message: `Adresa ${s.email} va fi ștearsă definitiv din Firestore.`,
                              onConfirm: async () => {
                                await deleteDoc(doc(db, 'subscribers', s.id));
                                showToast('ok', 'Datele abonatului au fost șterse (GDPR).');
                                await loadAllData();
                              },
                            })
                          }
                          className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          Șterge GDPR
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: POLL */}
          {tab === 'poll' && <AdminPollManager showToast={showToast} />}

          {/* TAB: FACEBOOK */}
          {tab === 'facebook' && (
            <AdminFacebookManager
              articles={articles}
              showToast={showToast}
              onPostedMapChange={setFbPostedMap}
            />
          )}

          {/* TAB: LISTINGS MODERATION */}
          {tab === 'listings' && <AdminListingsManager showToast={showToast} />}

          {/* TAB: CHAT & FORUM MODERATION */}
          {tab === 'community' && <AdminCommunityManager showToast={showToast} />}
        </main>
      </div>
    </div>
  );
}
