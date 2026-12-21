'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Eye,
  Lock,
  MessageSquare,
  MessagesSquare,
  Pin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from './ThemeAndProviders';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  FORUM_CATEGORIES,
  type ForumCategoryId,
  type ForumTopicSummary,
} from '@/src/lib/communityShared';

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export function CommunityForumClient({ initialTopics }: { initialTopics: ForumTopicSummary[] }) {
  const { user, signInWithGoogle } = useAuth();
  const router = useRouter();

  const [topics, setTopics] = useState<ForumTopicSummary[]>(initialTopics);
  const [category, setCategory] = useState<string>('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [formCategory, setFormCategory] = useState<ForumCategoryId>('administratie-urbanism');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadTopics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/community/forum?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { topics?: ForumTopicSummary[] };
      setTopics(data.topics || []);
    } finally {
      setLoading(false);
    }
  }, [category, q]);

  useEffect(() => {
    const timer = window.setTimeout(loadTopics, 180);
    return () => window.clearTimeout(timer);
  }, [loadTopics]);

  const handleOpenNewTopic = async () => {
    setNotice(null);
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        setNotice({ type: 'err', text: 'Autentifică-te cu Google pentru a deschide un subiect nou.' });
        return;
      }
    }
    setModalOpen(true);
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await adminFetch('/api/community/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category: formCategory, content }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        topic?: { id: string };
        error?: string;
      };
      if (!res.ok || !json.topic) {
        setNotice({ type: 'err', text: json.error || 'Nu am putut crea subiectul.' });
        return;
      }
      setTitle('');
      setContent('');
      setModalOpen(false);
      router.push(`/comunitate/forum/${json.topic.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const categoryLabel = (id: ForumCategoryId) =>
    FORUM_CATEGORIES.find((c) => c.id === id)?.label || id;

  return (
    <div className="space-y-6">
      <div className="uo-striped-band">
        <h1 className="uo-striped-plaque text-[var(--text-primary)]">Forum Discuții Dolj24</h1>
      </div>

      {/* Top Bar */}
      <div className="uo-hard-box p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-extrabold uppercase tracking-wide">
            Dezbateri locale pe categorii
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Administrație, mobilitate, recomandări locale, sport și educație în Craiova &amp; Dolj.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/comunitate"
            className="px-3.5 py-2 border-2 border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)]" /> Chat Live
          </Link>
          <button
            type="button"
            onClick={handleOpenNewTopic}
            className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-sm font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Subiect nou
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 border text-sm flex items-center justify-between ${
            notice.type === 'ok'
              ? 'border-[var(--success)] text-[var(--success)]'
              : 'border-[var(--danger)] text-[var(--danger)]'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Category Filters + Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider border cursor-pointer ${
              category === ''
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
            }`}
          >
            Toate categoriile
          </button>
          {FORUM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider border cursor-pointer ${
                category === cat.id
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Caută în subiectele forumului..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* Topics List */}
      <div className="uo-hard-box divide-y divide-[var(--border-hairline)]">
        {loading && topics.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--text-muted)]">Se încarcă subiectele...</p>
        ) : topics.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="font-display text-xl font-bold">Nu există subiecte în această selecție</p>
            <button
              type="button"
              onClick={handleOpenNewTopic}
              className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              Deschide primul subiect
            </button>
          </div>
        ) : (
          topics.map((topic) => (
            <article
              key={topic.id}
              className="p-4 sm:p-5 hover:bg-[var(--bg-subtle)]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {topic.pinned && (
                    <span className="px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                      <Pin className="w-3 h-3" /> Fixat
                    </span>
                  )}
                  {topic.locked && (
                    <span className="px-2 py-0.5 border border-[var(--warning)] text-[var(--warning)] font-display text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Blocat
                    </span>
                  )}
                  <span className="uo-cat-tag">{categoryLabel(topic.category)}</span>
                </div>

                <h2 className="font-display text-xl font-extrabold leading-snug text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors">
                  <Link href={`/comunitate/forum/${topic.id}`}>{topic.title}</Link>
                </h2>

                <p className="font-slab text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2">
                  {topic.excerpt}
                </p>

                <p className="text-[11px] text-[var(--text-muted)]">
                  De <strong className="text-[var(--text-primary)]">{topic.authorName}</strong>
                  {topic.authorRole === 'admin' && (
                    <span className="ml-1 text-[var(--accent)] font-bold uppercase">(Admin)</span>
                  )}
                  {' · '}Ultima activitate: {shortDate(topic.lastActivityAt)}
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-4 sm:gap-1.5 shrink-0 text-xs tabular-nums text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1 font-bold text-[var(--text-primary)]">
                  <MessagesSquare className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {topic.replyCount} {topic.replyCount === 1 ? 'răspuns' : 'răspunsuri'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {topic.views} vizualizări
                </span>
              </div>
            </article>
          ))
        )}
      </div>

      {/* New Topic Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Subiect nou pe forum"
        >
          <div className="uo-hard-box w-full max-w-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">
                Deschide un subiect nou
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 border border-[var(--border-hairline)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTopic} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Titlu subiect *</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Propunere piste de biciclete în Craiova"
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase mb-1">Categorie *</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as ForumCategoryId)}
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                >
                  {FORUM_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase mb-1">Conținut *</label>
                <textarea
                  rows={6}
                  required
                  minLength={15}
                  maxLength={5000}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Descrie subiectul clar și argumentat pentru comunitatea Dolj24..."
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase border border-[var(--border-hairline)] cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-extrabold uppercase tracking-wider bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Se publică...' : 'Publică subiectul'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
