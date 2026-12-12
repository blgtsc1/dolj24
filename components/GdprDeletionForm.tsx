'use client';

import React, { useState } from 'react';

export function GdprDeletionForm() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/subscribe/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setResult({
        ok: Boolean(data.ok),
        text: data.message || data.error || 'Solicitare procesată.',
      });
      if (data.ok) setEmail('');
    } catch {
      setResult({ ok: false, text: 'Eroare de conexiune. Încearcă din nou.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] mb-2">
        Dezabonare rapidă și ștergere date (GDPR)
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-4">
        Dacă te-ai abonat la newsletter și dorești dezabonarea sau ștergerea adresei de e-mail, introdu adresa mai jos:
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="adresa-ta@exemplu.ro"
          className="flex-1 px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          {submitting ? 'Se procesează...' : 'Solicită ștergerea datelor'}
        </button>
      </form>
      {result && (
        <p className={`mt-3 text-xs ${result.ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
          {result.text}
        </p>
      )}
    </div>
  );
}
