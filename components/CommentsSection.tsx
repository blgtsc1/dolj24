'use client';

import React, { useEffect, useState } from 'react';
import { LogIn, MessageSquare, Send } from 'lucide-react';
import { containsProfanity, formatRomanianDate } from '@/src/lib/slugify';
import { useAuth } from './ThemeAndProviders';

interface CommentRow {
  id: string;
  authorName: string;
  authorUid: string;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtIso: string;
}

const RATE_LIMIT_MS = 30_000;

export function CommentsSection({
  articleId,
  articleSlug,
  commentsEnabled,
}: {
  articleId: string;
  articleSlug: string;
  commentsEnabled: boolean;
}) {
  const { user, signInWithGoogle } = useAuth();
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!commentsEnabled) return;
    let active = true;

    async function loadComments() {
      try {
        const res = await fetch(
          `/api/comments?articleId=${encodeURIComponent(articleId)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const json = (await res.json()) as { comments?: CommentRow[] };
        if (active && Array.isArray(json.comments)) {
          setComments(json.comments);
        }
      } catch {
        // Fallback silently to empty list
      }
    }

    loadComments();
    return () => {
      active = false;
    };
  }, [articleId, commentsEnabled]);

  if (!commentsEnabled) {
    return (
      <section className="mt-10 pt-6 border-t border-[var(--border-hairline)]">
        <p className="text-xs text-[var(--text-muted)]">
          Comentariile sunt dezactivate pentru acest articol.
        </p>
      </section>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!user) {
      setError('Trebuie să te autentifici cu Google pentru a posta un comentariu.');
      return;
    }

    const clean = text.trim();
    if (clean.length < 2) {
      setError('Comentariul este prea scurt.');
      return;
    }
    if (clean.length > 1000) {
      setError('Comentariul nu poate depăși 1000 de caractere.');
      return;
    }
    if (containsProfanity(clean)) {
      setError('Comentariul conține termeni neadecvați și nu poate fi trimis.');
      return;
    }

    // 30-second rate limit per user
    try {
      const lastKey = `dolj_comment_last_${user.uid}`;
      const lastTs = Number(window.localStorage.getItem(lastKey) || '0');
      const remaining = Math.ceil((RATE_LIMIT_MS - (Date.now() - lastTs)) / 1000);
      if (remaining > 0) {
        setError(`Te rugăm să aștepți ${remaining} secunde înainte de următorul comentariu.`);
        return;
      }
    } catch {
      // ignore storage issues
    }

    setSubmitting(true);
    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const [{ doc, serverTimestamp, setDoc }, { db }] = await Promise.all([
        import('firebase/firestore'),
        import('@/src/lib/firebase'),
      ]);
      await setDoc(doc(db, 'comments', commentId), {
        articleId,
        articleSlug,
        authorName: (user.displayName || user.email?.split('@')[0] || 'Cititor').slice(0, 80),
        authorUid: user.uid,
        text: clean,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      try {
        window.localStorage.setItem(`dolj_comment_last_${user.uid}`, String(Date.now()));
      } catch {
        // ignore
      }

      setText('');
      setNotice(
        'Comentariul tău a fost trimis și va deveni vizibil public imediat ce este aprobat de redacție.'
      );
      setComments((prev) => [
        {
          id: commentId,
          authorName: user.displayName || 'Tu',
          authorUid: user.uid,
          text: clean,
          status: 'pending',
          createdAtIso: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      try {
        const { handleFirestoreError, OperationType } = await import('@/src/lib/firebase');
        handleFirestoreError(err, OperationType.CREATE, `comments/${commentId}`);
      } catch {
        setError('Nu am putut salva comentariul. Verifică autentificarea și încearcă din nou.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="comments-heading"
      className="mt-10 pt-8 border-t border-[var(--border-hairline)]"
    >
      <h2
        id="comments-heading"
        className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-4 inline-flex items-center gap-2"
      >
        <MessageSquare className="w-5 h-5 text-[var(--accent)]" /> Comentarii ({comments.length})
      </h2>

      {!user ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Pentru a preveni spam-ul, comentariile necesită autentificare cu contul Google și sunt moderate de redacție.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle().catch(() => setError('Fereastra de autentificare a fost închisă.'))}
            className="shrink-0 px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" /> Autentifică-te cu Google
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 mb-6 space-y-3"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>
              Comentezi ca <strong className="text-[var(--text-primary)]">{user.displayName || user.email}</strong>
            </span>
            <span className="tabular-nums">{text.length} / 1000</span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Scrie opinia ta civilizată despre acest subiect..."
            className="w-full p-3 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
          {notice && <p className="text-xs text-[var(--success)]">{notice}</p>}
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-[var(--text-muted)]">
              Comentariile apar după aprobarea unui editor. Limită: 1 comentariu / 30 secunde.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" /> {submitting ? 'Se trimite...' : 'Trimite comentariul'}
            </button>
          </div>
        </form>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          Nu există încă comentarii aprobate la acest articol. Fii primul care își exprimă punctul de vedere.
        </p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => (
            <li
              key={c.id}
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-2">
                <span className="font-semibold text-[var(--text-primary)]">{c.authorName}</span>
                <div className="flex items-center gap-2">
                  {c.status === 'pending' && (
                    <span className="text-[11px] font-semibold text-[var(--warning)]">
                      În așteptare moderare
                    </span>
                  )}
                  <time dateTime={c.createdAtIso}>{formatRomanianDate(c.createdAtIso)}</time>
                </div>
              </div>
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
                {c.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
