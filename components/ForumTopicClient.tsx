'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Eye,
  Lock,
  LogIn,
  Pin,
  Send,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useAuth } from './ThemeAndProviders';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  FORUM_CATEGORIES,
  type ForumTopicDetail,
} from '@/src/lib/communityShared';

function formatRo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export function ForumTopicClient({ initialTopic }: { initialTopic: ForumTopicDetail }) {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const router = useRouter();

  const [topic, setTopic] = useState<ForumTopicDetail>(initialTopic);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const catLabel =
    FORUM_CATEGORIES.find((c) => c.id === topic.category)?.label || topic.category;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !replyText.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await adminFetch(`/api/community/forum/${topic.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: replyText }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        topic?: ForumTopicDetail;
        error?: string;
      };
      if (!res.ok || !json.topic) {
        setNotice({ type: 'err', text: json.error || 'Nu am putut publica răspunsul.' });
        return;
      }
      setTopic(json.topic);
      setReplyText('');
      setNotice({ type: 'ok', text: 'Răspunsul tău a fost adăugat.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAdminPatch = async (patch: {
    pinned?: boolean;
    locked?: boolean;
    deleteReplyId?: string;
  }) => {
    if (!isAdmin) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await adminFetch(`/api/community/forum/${topic.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = (await res.json().catch(() => ({}))) as {
        topic?: ForumTopicDetail;
        error?: string;
      };
      if (!res.ok || !json.topic) {
        setNotice({ type: 'err', text: json.error || 'Eroare la moderare.' });
        return;
      }
      setTopic(json.topic);
      setNotice({ type: 'ok', text: 'Modificare aplicată.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTopic = async () => {
    if (!window.confirm('Sigur vrei să ștergi definitiv acest subiect și toate răspunsurile?')) {
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch(`/api/community/forum/${topic.id}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/comunitate/forum');
      } else {
        setNotice({ type: 'err', text: 'Nu am putut șterge subiectul.' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/comunitate/forum"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Înapoi la Forum
        </Link>

        {(isAdmin || topic.isOwner) && (
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAdminPatch({ pinned: !topic.pinned })}
                  className="px-2.5 py-1.5 text-xs font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {topic.pinned ? 'Anulează fixarea' : 'Fixează'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAdminPatch({ locked: !topic.locked })}
                  className="px-2.5 py-1.5 text-xs font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--warning)] inline-flex items-center gap-1 cursor-pointer"
                >
                  {topic.locked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-[var(--success)]" /> Deblochează
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[var(--warning)]" /> Blochează
                    </>
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteTopic}
              className="px-2.5 py-1.5 text-xs font-bold border border-[var(--danger)] text-[var(--danger)] bg-[var(--bg-surface)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Șterge
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          className={`p-3 border text-sm ${
            notice.type === 'ok'
              ? 'border-[var(--success)] text-[var(--success)]'
              : 'border-[var(--danger)] text-[var(--danger)]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Main Topic Card */}
      <article className="uo-hard-box p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="uo-cat-tag">{catLabel}</span>
          {topic.pinned && (
            <span className="px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-[11px] font-extrabold uppercase inline-flex items-center gap-1">
              <Pin className="w-3 h-3" /> Fixat
            </span>
          )}
          {topic.locked && (
            <span className="px-2 py-0.5 border border-[var(--warning)] text-[var(--warning)] font-display text-[11px] font-extrabold uppercase inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Blocat
            </span>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight text-[var(--text-primary)]">
          {topic.title}
        </h1>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] pb-4 border-b border-[var(--border-hairline)]">
          <span className="font-bold text-[var(--text-primary)]">
            {topic.authorName}
            {topic.authorRole === 'admin' && (
              <span className="ml-1.5 px-1.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] text-[10px] uppercase">
                Admin
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> {formatRo(topic.createdAt)}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Eye className="w-3.5 h-3.5" /> {topic.views} vizualizări
          </span>
        </div>

        <div className="font-slab text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
          {topic.content}
        </div>
      </article>

      {/* Replies */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold uppercase tracking-wide">
          Răspunsuri ({topic.replies.length})
        </h2>

        {topic.replies.length === 0 ? (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
            Nu există încă răspunsuri. Fii primul care contribuie la această discuție!
          </div>
        ) : (
          <div className="space-y-3">
            {topic.replies.map((rep, idx) => (
              <article
                key={rep.id}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-[var(--border-muted)]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[var(--accent)] tabular-nums">#{idx + 1}</span>
                    <span className="font-bold text-[var(--text-primary)]">{rep.authorName}</span>
                    {rep.authorRole === 'admin' && (
                      <span className="px-1.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] text-[9px] font-extrabold uppercase">
                        Admin
                      </span>
                    )}
                    <time className="text-[var(--text-muted)]">{formatRo(rep.createdAt)}</time>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAdminPatch({ deleteReplyId: rep.id })}
                      className="text-[var(--danger)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Șterge
                    </button>
                  )}
                </div>
                <p className="font-slab text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                  {rep.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Quick Reply Form */}
      <section className="uo-hard-box p-5">
        {topic.locked && !isAdmin ? (
          <p className="text-sm font-semibold text-[var(--warning)] inline-flex items-center gap-2">
            <Lock className="w-4 h-4" /> Acest subiect a fost blocat de moderatori și nu mai acceptă răspunsuri.
          </p>
        ) : !user ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--text-secondary)]">
              Autentifică-te cu Google pentru a răspunde în această discuție.
            </p>
            <button
              type="button"
              onClick={() => signInWithGoogle().catch(() => {})}
              className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" /> Autentifică-te cu Google
            </button>
          </div>
        ) : (
          <form onSubmit={handleReply} className="space-y-3">
            <label className="block font-display text-sm font-extrabold uppercase tracking-wide">
              Răspuns rapid
            </label>
            <textarea
              rows={4}
              required
              minLength={2}
              maxLength={3000}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Scrie răspunsul tău..."
              className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="px-5 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {busy ? 'Se trimite...' : 'Trimite răspunsul'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
