'use client';

import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

export function AiSummaryButton({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  const [loading, setLoading] = useState(false);
  const [bullets, setBullets] = useState<string[] | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    if (bullets) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body }),
      });
      const data = (await res.json()) as { bullets?: string[]; error?: string };
      if (!res.ok || !data.bullets?.length) {
        setError(data.error || 'Nu am putut genera rezumatul în acest moment.');
        return;
      }
      setBullets(data.bullets);
    } catch {
      setError('Eroare de rețea la generarea rezumatului.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Rezumat AI al articolului"
      className="my-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Pe scurt (Rezumat AI)
          </span>
        </div>

        {!bullets && (
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? 'Se generează rezumatul...' : 'Rezumat AI (3 puncte)'}
          </button>
        )}
      </div>

      {error && <p className="mt-3 text-xs text-[var(--danger)]">{error}</p>}

      {bullets && (
        <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)] list-disc pl-5 leading-relaxed">
          {bullets.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
