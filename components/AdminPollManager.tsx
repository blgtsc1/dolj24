'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '@/src/lib/adminFetch';
import type { PollOption, PollRecord } from '@/src/lib/pollStore';

interface AdminPollManagerProps {
  showToast: (type: 'ok' | 'err', text: string) => void;
}

interface PollApiResponse {
  poll: PollRecord;
  totalVotes: number;
}

export function AdminPollManager({ showToast }: AdminPollManagerProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pollId, setPollId] = useState('');
  const [question, setQuestion] = useState('');
  const [active, setActive] = useState(true);
  const [options, setOptions] = useState<PollOption[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [startNewSession, setStartNewSession] = useState(false);

  const applyPoll = useCallback((poll: PollRecord) => {
    setPollId(poll.id);
    setQuestion(poll.question);
    setActive(Boolean(poll.active));
    setOptions(poll.options.map((o) => ({ id: o.id, label: o.label, votes: Number(o.votes || 0) })));
    setUpdatedAt(poll.updatedAt || '');
  }, []);

  const loadPoll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/poll', { cache: 'no-store' });
      if (!res.ok) throw new Error('Nu am putut încărca sondajul.');
      const data = (await res.json()) as PollApiResponse;
      if (data?.poll) applyPoll(data.poll);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Eroare la încărcarea sondajului.');
    } finally {
      setLoading(false);
    }
  }, [applyPoll, showToast]);

  useEffect(() => {
    loadPoll();
  }, [loadPoll]);

  const totalVotes = options.reduce((sum, o) => sum + Math.max(0, Number(o.votes || 0)), 0);

  const updateOption = (index: number, patch: Partial<PollOption>) => {
    setOptions((prev) => prev.map((opt, idx) => (idx === index ? { ...opt, ...patch } : opt)));
  };

  const moveOption = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= options.length) return;
    setOptions((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const addOption = () => {
    if (options.length >= 8) {
      showToast('err', 'Sondajul poate avea cel mult 8 opțiuni.');
      return;
    }
    const suffix = Date.now().toString(36).slice(-4);
    setOptions((prev) => [...prev, { id: `opt-${prev.length + 1}-${suffix}`, label: '', votes: 0 }]);
  };

  const removeOption = (index: number) => {
    if (options.length <= 2) {
      showToast('err', 'Sondajul trebuie să păstreze cel puțin 2 opțiuni.');
      return;
    }
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const submitPoll = async (resetVotesOnly: boolean) => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      showToast('err', 'Completează întrebarea sondajului.');
      return;
    }

    const cleanedOptions = options
      .map((opt) => ({
        id: opt.id,
        label: opt.label.trim(),
        votes: Math.max(0, Math.floor(Number(opt.votes || 0))),
      }))
      .filter((opt) => opt.label.length > 0);

    if (cleanedOptions.length < 2) {
      showToast('err', 'Adaugă cel puțin 2 opțiuni de răspuns completate.');
      return;
    }

    setSaving(true);
    try {
      const res = await adminFetch('/api/poll', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pollId,
          question: trimmedQuestion,
          active,
          options: cleanedOptions,
          resetVotes: resetVotesOnly,
          newSession: resetVotesOnly ? false : startNewSession,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        poll?: PollRecord;
        error?: string;
      };
      if (!res.ok || !data.poll) {
        showToast('err', data.error || 'Nu am putut salva sondajul.');
        return;
      }
      applyPoll(data.poll);
      setStartNewSession(false);
      showToast(
        'ok',
        resetVotesOnly
          ? 'Voturile sondajului au fost resetate la 0.'
          : startNewSession
          ? 'Sondaj nou publicat! Toți cititorii pot vota din nou.'
          : 'Sondajul a fost actualizat pe site.'
      );
    } catch {
      showToast('err', 'Eroare de rețea la salvarea sondajului.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitPoll(false);
  };

  const previewTotal = Math.max(1, totalVotes);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold inline-flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--accent)]" />
            Sondajul zilei
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Modifică întrebarea, opțiunile, voturile sau vizibilitatea sondajului afișat în sidebar.
          </p>
        </div>
        <button
          type="button"
          onClick={loadPoll}
          disabled={loading || saving}
          className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Reîncarcă
        </button>
      </div>

      {loading ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
          Se încarcă datele sondajului...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
                <span>Sondaj activ pe site</span>
              </label>
              <div className="text-xs text-[var(--text-muted)] tabular-nums">
                ID: <code className="font-mono text-[var(--text-secondary)]">{pollId || '—'}</code>
                {' · '}
                Total: <strong className="text-[var(--text-primary)]">{totalVotes}</strong> voturi
                {updatedAt && ` · Actualizat ${updatedAt.slice(0, 16).replace('T', ' ')}`}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Întrebarea sondajului *</label>
              <textarea
                rows={2}
                maxLength={240}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ex: Ce proiect ar trebui să fie prioritar în Craiova?"
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <p className="text-[11px] text-[var(--text-muted)] mt-1 text-right tabular-nums">
                {question.length}/240
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold">
                  Opțiuni de răspuns ({options.length}/8)
                </label>
                <button
                  type="button"
                  onClick={addOption}
                  disabled={options.length >= 8}
                  className="px-2.5 py-1 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Adaugă opțiune
                </button>
              </div>

              <div className="space-y-2">
                {options.map((opt, idx) => (
                  <div
                    key={`${opt.id}-${idx}`}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                  >
                    <div className="flex sm:flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveOption(idx, -1)}
                        disabled={idx === 0}
                        title="Mută mai sus"
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOption(idx, 1)}
                        disabled={idx === options.length - 1}
                        title="Mută mai jos"
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      maxLength={140}
                      value={opt.label}
                      onChange={(e) => updateOption(idx, { label: e.target.value })}
                      placeholder={`Opțiunea ${idx + 1}`}
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-[var(--text-muted)]">Voturi:</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={opt.votes}
                        onChange={(e) =>
                          updateOption(idx, { votes: Math.max(0, Number(e.target.value || 0)) })
                        }
                        className="w-20 px-2 py-1.5 text-xs tabular-nums bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      disabled={options.length <= 2}
                      title="Șterge opțiunea"
                      className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] hover:border-[var(--danger)] disabled:opacity-30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={startNewSession}
                onChange={(e) => setStartNewSession(e.target.checked)}
                className="accent-[var(--accent)] mt-0.5"
              />
              <span>
                <strong className="text-[var(--text-primary)]">
                  Pornește ca sondaj nou (resetează voturile și permite tuturor să voteze din nou)
                </strong>
                <br />
                <span className="text-[var(--text-muted)]">
                  Schimbă ID-ul sondajului astfel încât cititorii care au votat deja în sondajul anterior să poată vota la noua întrebare.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                disabled={saving}
                onClick={() => submitPoll(true)}
                className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--warning)] hover:border-[var(--warning)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resetează voturile la 0
              </button>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Se salvează...' : 'Salvează sondajul'}
              </button>
            </div>
          </form>

          <aside className="xl:col-span-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Previzualizare live
            </h2>
            <div
              className={`border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 ${
                !active ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-hairline)]">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" /> Sondajul zilei
                </span>
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {totalVotes} voturi
                </span>
              </div>

              {!active && (
                <p className="mb-2 text-[11px] font-semibold text-[var(--warning)]">
                  Ascuns momentan pe site (bifează „Sondaj activ pe site”).
                </p>
              )}

              <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug mb-3.5">
                {question.trim() || 'Întrebarea sondajului va apărea aici...'}
              </p>

              <div className="space-y-2">
                {options.map((opt, idx) => {
                  const pct = totalVotes > 0 ? Math.round((opt.votes / previewTotal) * 100) : 0;
                  return (
                    <div
                      key={`preview-${opt.id}-${idx}`}
                      className="relative overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[var(--accent)]/15 transition-all"
                        style={{ width: `${pct}%` }}
                        aria-hidden="true"
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)] truncate">
                          {opt.label.trim() || `Opțiunea ${idx + 1}`}
                        </span>
                        <span className="font-bold tabular-nums text-[var(--accent)] shrink-0">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
