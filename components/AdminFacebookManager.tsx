'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  PlugZap,
  RefreshCw,
  Save,
  Send,
  Share2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { adminFetch } from '@/src/lib/adminFetch';
import type { ArticleRecord } from '@/src/data/mock';
import type {
  FacebookLogEntry,
  FacebookMode,
  FacebookPostedEntry,
  FacebookSafeStatus,
} from '@/src/lib/facebookService';

interface AdminFacebookManagerProps {
  articles: ArticleRecord[];
  showToast: (type: 'ok' | 'err', text: string) => void;
  onPostedMapChange?: (map: Record<string, FacebookPostedEntry>) => void;
}

interface FacebookConfigResponse {
  config: FacebookSafeStatus;
  logs: FacebookLogEntry[];
  postedMap: Record<string, FacebookPostedEntry>;
}

const MODE_OPTIONS: Array<{ value: FacebookMode; label: string; desc: string }> = [
  {
    value: 'graph',
    label: 'Direct Meta Graph API (recomandat)',
    desc: 'Postează direct pe pagina de Facebook fără Make.com.',
  },
  {
    value: 'graph_then_webhook',
    label: 'Meta Graph API → fallback Webhook',
    desc: 'Încearcă direct Meta Graph API; dacă eșuează, trimite la webhook.',
  },
  {
    value: 'webhook_then_graph',
    label: 'Webhook → fallback Meta Graph API',
    desc: 'Încearcă webhook-ul (Make/n8n/Zapier); dacă eșuează, postează direct prin Meta Graph API.',
  },
  {
    value: 'webhook',
    label: 'Doar Webhook (Make / n8n / Zapier)',
    desc: 'Trimite payload JSON doar către URL-ul webhook.',
  },
  {
    value: 'disabled',
    label: 'Dezactivat',
    desc: 'Oprește complet postările automate și manuale pe Facebook.',
  },
];

export function AdminFacebookManager({
  articles,
  showToast,
  onPostedMapChange,
}: AdminFacebookManagerProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [postingSlug, setPostingSlug] = useState<string | null>(null);
  const [articleFilter, setArticleFilter] = useState('');

  const [status, setStatus] = useState<FacebookSafeStatus | null>(null);
  const [logs, setLogs] = useState<FacebookLogEntry[]>([]);
  const [postedMap, setPostedMap] = useState<Record<string, FacebookPostedEntry>>({});

  // Form fields
  const [mode, setMode] = useState<FacebookMode>('graph');
  const [autoPostOnPublish, setAutoPostOnPublish] = useState(true);
  const [linkInComment, setLinkInComment] = useState(true);
  const [graphVersion, setGraphVersion] = useState('v22.0');
  const [pageId, setPageId] = useState('');
  const [pageAccessTokenInput, setPageAccessTokenInput] = useState('');
  const [makeWebhookUrlInput, setMakeWebhookUrlInput] = useState('');
  const [defaultHashtags, setDefaultHashtags] = useState('#Dolj24 #Craiova #Dolj');
  const [commentPrefix, setCommentPrefix] = useState('Citește tot articolul pe Dolj24:');

  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    pageLink?: string;
  } | null>(null);

  const applyConfig = useCallback((cfg: FacebookSafeStatus) => {
    setStatus(cfg);
    setMode(cfg.mode);
    setAutoPostOnPublish(cfg.autoPostOnPublish);
    setLinkInComment(cfg.linkInComment);
    setGraphVersion(cfg.graphVersion || 'v22.0');
    setPageId(cfg.pageId || '');
    setDefaultHashtags(cfg.defaultHashtags || '#Dolj24 #Craiova #Dolj');
    setCommentPrefix(cfg.commentPrefix || 'Citește tot articolul pe Dolj24:');
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/facebook/config');
      if (!res.ok) throw new Error('Nu am putut încărca setările Facebook.');
      const data = (await res.json()) as FacebookConfigResponse;
      if (data.config) applyConfig(data.config);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      const nextPosted = data.postedMap && typeof data.postedMap === 'object' ? data.postedMap : {};
      setPostedMap(nextPosted);
      onPostedMapChange?.(nextPosted);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Eroare la încărcarea datelor Facebook.');
    } finally {
      setLoading(false);
    }
  }, [applyConfig, onPostedMapChange, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch('/api/facebook/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          autoPostOnPublish,
          linkInComment,
          graphVersion: graphVersion.trim() || 'v22.0',
          pageId: pageId.trim(),
          pageAccessToken: pageAccessTokenInput.trim() || undefined,
          makeWebhookUrl: makeWebhookUrlInput.trim() || undefined,
          defaultHashtags: defaultHashtags.trim(),
          commentPrefix: commentPrefix.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        config?: FacebookSafeStatus;
        error?: string;
      };
      if (!res.ok || !data.config) {
        showToast('err', data.error || 'Nu am putut salva setările Facebook.');
        return;
      }
      applyConfig(data.config);
      setPageAccessTokenInput('');
      setMakeWebhookUrlInput('');
      showToast('ok', 'Setările Facebook au fost salvate.');
    } catch {
      showToast('err', 'Eroare de rețea la salvarea setărilor Facebook.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSecret = async (target: 'token' | 'webhook') => {
    setSaving(true);
    try {
      const res = await adminFetch('/api/facebook/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          target === 'token' ? { clearPageAccessToken: true } : { clearMakeWebhookUrl: true }
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        config?: FacebookSafeStatus;
        error?: string;
      };
      if (!res.ok || !data.config) {
        showToast('err', data.error || 'Nu am putut șterge valoarea salvată.');
        return;
      }
      applyConfig(data.config);
      if (target === 'token') setPageAccessTokenInput('');
      else setMakeWebhookUrlInput('');
      showToast(
        'ok',
        target === 'token'
          ? 'Suprascrierea Page Access Token din panou a fost eliminată.'
          : 'Suprascrierea URL Webhook din panou a fost eliminată.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await adminFetch('/api/facebook/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: pageId.trim() || undefined,
          pageAccessToken: pageAccessTokenInput.trim() || undefined,
          graphVersion: graphVersion.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        graphVersion?: string;
        page?: { id: string; name: string; link?: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.page) {
        setTestResult({
          ok: false,
          message: data.error || 'Conexiunea către Meta Graph API a eșuat.',
        });
        showToast('err', data.error || 'Conexiunea Meta Graph API a eșuat.');
        return;
      }
      const msg = `Conectat la pagina „${data.page.name}” (ID: ${data.page.id}, ${data.graphVersion}).`;
      setTestResult({ ok: true, message: msg, pageLink: data.page.link });
      showToast('ok', msg);
    } catch {
      setTestResult({ ok: false, message: 'Eroare de rețea la testarea conexiunii.' });
    } finally {
      setTesting(false);
    }
  };

  const handlePostArticle = async (art: ArticleRecord) => {
    const alreadyPosted = Boolean(postedMap[art.slug]);
    setPostingSlug(art.slug);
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
        commentWarning?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast('err', data.error || 'Postarea pe Facebook a eșuat.');
      } else {
        const extra = data.commentWarning ? ' (atenție: comentariul cu link a eșuat)' : '';
        showToast(
          'ok',
          `${alreadyPosted ? 'Repostat' : 'Postat'} pe Facebook (${data.mode || 'ok'})${extra}.`
        );
      }
      await loadData();
    } catch {
      showToast('err', 'Eroare de rețea la postarea pe Facebook.');
    } finally {
      setPostingSlug(null);
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await adminFetch('/api/facebook/config?action=clear-logs', {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      setLogs([]);
      showToast('ok', 'Jurnalul Facebook a fost golit.');
    } catch {
      showToast('err', 'Nu am putut goli jurnalul Facebook.');
    }
  };

  const publishedArticles = useMemo(() => {
    const q = articleFilter.trim().toLowerCase();
    return articles
      .filter((a) => a.status === 'published')
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q))
      .slice(0, 25);
  }, [articles, articleFilter]);

  const hasGraphReady = Boolean(status?.pageId && status?.hasPageAccessToken);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold inline-flex items-center gap-2">
            <Share2 className="w-5 h-5 text-[var(--accent)]" />
            Facebook &amp; Auto-Post
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Postează direct pe pagina Facebook prin Meta Graph API (fără dependență de Make.com), testează conexiunea și verifică erorile.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Reîncarcă
        </button>
      </div>

      {/* 1. Status & Test conexiune */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-semibold">
              Mod activ:{' '}
              <span className="text-[var(--accent)]">
                {MODE_OPTIONS.find((m) => m.value === (status?.mode || mode))?.label || mode}
              </span>
            </span>
            <span
              className={`px-2.5 py-1 border font-semibold inline-flex items-center gap-1 ${
                hasGraphReady
                  ? 'border-[var(--success)]/50 text-[var(--success)] bg-[var(--success)]/10'
                  : 'border-[var(--warning)]/50 text-[var(--warning)] bg-[var(--warning)]/10'
              }`}
            >
              {hasGraphReady ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              Meta Graph: {hasGraphReady ? 'Configurat' : 'Lipsă Page ID / Token'}
            </span>
            <span className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
              Webhook: {status?.hasWebhookUrl ? status.webhookUrlPreview : 'Neconfigurat'}
            </span>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={handleTestConnection}
            className="px-3.5 py-2 text-xs font-semibold border border-[var(--accent)] bg-[var(--bg-canvas)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <PlugZap className="w-3.5 h-3.5" />
            {testing ? 'Se testează...' : 'Testează conexiunea Meta Graph API'}
          </button>
        </div>

        {testResult && (
          <div
            className={`p-3 border text-xs flex flex-wrap items-center justify-between gap-2 ${
              testResult.ok
                ? 'border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)]'
                : 'border-[var(--danger)]/50 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              {testResult.message}
            </span>
            {testResult.pageLink && (
              <a
                href={testResult.pageLink}
                target="_blank"
                rel="noopener noreferrer"
                className="underline inline-flex items-center gap-1 font-semibold"
              >
                Deschide pagina <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* 2. Formular setări Facebook */}
      <form
        onSubmit={handleSaveConfig}
        className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5"
      >
        <h2 className="text-sm font-bold uppercase tracking-wider border-b border-[var(--border-hairline)] pb-2.5">
          Configurare postare Facebook
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Mod de postare</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as FacebookMode)}
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              {MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {MODE_OPTIONS.find((opt) => opt.value === mode)?.desc}
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={autoPostOnPublish}
              onChange={(e) => setAutoPostOnPublish(e.target.checked)}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span>Postează automat la publicarea unui articol</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={linkInComment}
              onChange={(e) => setLinkInComment(e.target.checked)}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span>Link în primul comentariu (poză + comentariu, reach mai bun)</span>
          </label>

          <div>
            <label className="block text-xs font-semibold mb-1">
              FB Page ID{' '}
              {status?.pageIdSource === 'env' && (
                <span className="text-[var(--text-muted)] font-normal">(din .env.local)</span>
              )}
            </label>
            <input
              type="text"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              placeholder="Ex: 1462173163652137"
              className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Versiune Graph API</label>
            <input
              type="text"
              value={graphVersion}
              onChange={(e) => setGraphVersion(e.target.value)}
              placeholder="v22.0"
              className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold">
                Page Access Token (Meta){' '}
                {status?.hasPageAccessToken && (
                  <span className="text-[var(--success)] font-normal">
                    · Salvat ({status.pageAccessTokenMask}, sursă: {status.tokenSource})
                  </span>
                )}
              </label>
              {status?.tokenSource === 'config' && (
                <button
                  type="button"
                  onClick={() => handleClearSecret('token')}
                  className="text-[11px] text-[var(--danger)] hover:underline cursor-pointer"
                >
                  Șterge tokenul salvat în panou
                </button>
              )}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={pageAccessTokenInput}
              onChange={(e) => setPageAccessTokenInput(e.target.value)}
              placeholder={
                status?.hasPageAccessToken
                  ? 'Lasă gol pentru a păstra tokenul existent'
                  : 'Lipește Page Access Token (EAA...)'
              }
              className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold">
                URL Webhook (opțional — Make / n8n / Zapier){' '}
                {status?.hasWebhookUrl && (
                  <span className="text-[var(--text-secondary)] font-normal">
                    · Salvat ({status.webhookUrlPreview}, sursă: {status.webhookSource})
                  </span>
                )}
              </label>
              {status?.webhookSource === 'config' && (
                <button
                  type="button"
                  onClick={() => handleClearSecret('webhook')}
                  className="text-[11px] text-[var(--danger)] hover:underline cursor-pointer"
                >
                  Șterge webhook-ul salvat în panou
                </button>
              )}
            </div>
            <input
              type="password"
              autoComplete="off"
              value={makeWebhookUrlInput}
              onChange={(e) => setMakeWebhookUrlInput(e.target.value)}
              placeholder={
                status?.hasWebhookUrl
                  ? 'Lasă gol pentru a păstra URL-ul existent'
                  : 'https://hook.eu2.make.com/...'
              }
              className="w-full px-3 py-2 text-sm font-mono bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Hashtag-uri implicite</label>
            <input
              type="text"
              value={defaultHashtags}
              onChange={(e) => setDefaultHashtags(e.target.value)}
              placeholder="#Dolj24 #Craiova #Dolj"
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Text înainte de link (comentariu)</label>
            <input
              type="text"
              value={commentPrefix}
              onChange={(e) => setCommentPrefix(e.target.value)}
              placeholder="Citește tot articolul pe Dolj24:"
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-secondary)] space-y-1">
          <p className="font-semibold text-[var(--text-primary)]">
            Pentru postare directă și publică prin Meta Graph API:
          </p>
          <p>
            Folosește un <strong>Page Access Token</strong> de tip never-expiring (prin System User în Meta Business sau prelungit) cu permisiunile{' '}
            <code className="font-mono">pages_manage_posts</code> și{' '}
            <code className="font-mono">pages_read_engagement</code>, iar aplicația din Meta Developers trebuie să fie trecută în modul <strong>Live</strong>.
            Tokenul este stocat local pe server în <code className="font-mono">data/fb-config.json</code> (ignorat de git) și nu este expus în browser.
          </p>
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--border-hairline)]">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Se salvează...' : 'Salvează setările Facebook'}
          </button>
        </div>
      </form>

      {/* 3. Postare / Repostare manuală articole */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider">
            Postare / Repostare manuală articole
          </h2>
          <input
            type="search"
            value={articleFilter}
            onChange={(e) => setArticleFilter(e.target.value)}
            placeholder="Filtrează după titlu sau slug..."
            className="px-3 py-1.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] min-w-[220px]"
          />
        </div>

        <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {publishedArticles.length === 0 ? (
            <p className="p-4 text-xs text-[var(--text-muted)]">
              Nu există articole publicate care să corespundă filtrului.
            </p>
          ) : (
            publishedArticles.map((art) => {
              const posted = postedMap[art.slug];
              const isPosting = postingSlug === art.slug;
              return (
                <div
                  key={art.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{art.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {posted ? (
                        <span className="text-[var(--success)] font-medium">
                          Postat ({posted.mode}) · {posted.postedAt.slice(0, 16).replace('T', ' ')}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Nepostat încă</span>
                      )}
                      {' · '}
                      <span className="font-mono">{art.slug}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isPosting}
                    onClick={() => handlePostArticle(art)}
                    className={`px-3 py-1.5 text-xs font-semibold border inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 ${
                      posted
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                        : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    {isPosting ? 'Se trimite...' : posted ? 'Repostează' : 'Postează pe FB'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 4. Jurnal postări & erori */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider">
            Jurnal postări &amp; erori Facebook ({logs.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Reîncarcă
            </button>
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={handleClearLogs}
              className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] text-[var(--danger)] hover:border-[var(--danger)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" /> Golește jurnalul
            </button>
          </div>
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-hairline)]">
          {logs.length === 0 ? (
            <p className="p-4 text-xs text-[var(--text-muted)]">
              Nu există încă intrări în jurnal. Erorile și confirmările de postare vor apărea aici automat.
            </p>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold uppercase border ${
                        entry.ok
                          ? 'border-[var(--success)]/50 text-[var(--success)] bg-[var(--success)]/10'
                          : entry.skipped
                          ? 'border-[var(--warning)]/50 text-[var(--warning)] bg-[var(--warning)]/10'
                          : 'border-[var(--danger)]/50 text-[var(--danger)] bg-[var(--danger)]/10'
                      }`}
                    >
                      {entry.ok ? 'OK' : entry.skipped ? 'OMIS' : 'EROARE'}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] truncate">
                      {entry.title || entry.slug}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      ({entry.mode}
                      {entry.fallbackUsed ? ', fallback' : ''} · {entry.trigger})
                    </span>
                  </div>
                  <span className="text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                    {entry.timestamp.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
                {entry.postId && (
                  <p className="text-[11px] text-[var(--text-muted)] font-mono">
                    Post ID: {entry.postId}
                    {entry.commentId ? ` · Comment ID: ${entry.commentId}` : ''}
                  </p>
                )}
                {entry.error && (
                  <p
                    className={`text-[11px] break-words ${
                      entry.ok ? 'text-[var(--warning)]' : 'text-[var(--danger)]'
                    }`}
                  >
                    {entry.error}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
