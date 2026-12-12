'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, X } from 'lucide-react';
import type { SiteSettingsRecord } from '@/src/data/mock';

const DISMISS_KEY = 'dolj_stiri_popup_dismissed_until';
const SUBSCRIBED_KEY = 'dolj_stiri_popup_subscribed';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function SubscriptionPopup({ settings }: { settings: SiteSettingsRecord }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmUrl, setConfirmUrl] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!settings.popupEnabled) return;

    try {
      if (window.localStorage.getItem(SUBSCRIBED_KEY) === '1') return;
      const dismissedUntil = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (dismissedUntil > Date.now()) return;
    } catch {
      return;
    }

    let triggered = false;
    const trigger = () => {
      if (triggered) return;
      triggered = true;
      setOpen(true);
    };

    const delayMs = Math.max(5000, (settings.popupDelaySeconds || 5) * 1000);
    const timer = window.setTimeout(trigger, delayMs);

    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) return;
      const progress = window.scrollY / docHeight;
      if (progress >= 0.4) {
        trigger();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [settings.popupEnabled, settings.popupDelaySeconds]);

  const dismissFor7Days = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now() + SEVEN_DAYS_MS));
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setError('Introdu o adresă de e-mail validă.');
      return;
    }
    if (!consent) {
      setError('Bifează acordul GDPR pentru a continua.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, consent: true, source: 'popup' }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        confirmUrl?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Nu am putut finaliza abonarea.');
        return;
      }
      setConfirmUrl(data.confirmUrl || '');
      try {
        window.localStorage.setItem(SUBSCRIBED_KEY, '1');
      } catch {
        // ignore
      }
    } catch {
      setError('Eroare de conexiune. Încearcă din nou.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDoubleOptInConfirm = async () => {
    if (!confirmUrl) return;
    setSubmitting(true);
    try {
      const res = await fetch(confirmUrl);
      if (res.ok) {
        setConfirmed(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Never rendered during SSR or first paint; appears only after 5s or 40% scroll
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dolj-sub-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
    >
      <div className="relative w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-2xl">
        <button
          type="button"
          onClick={dismissFor7Days}
          aria-label="Închide fereastra de abonare"
          className="absolute top-4 right-4 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-2">
          <Mail className="w-4 h-4" /> Newsletter Dolj24
        </div>

        <h2
          id="dolj-sub-popup-title"
          className="font-editorial text-2xl font-bold text-[var(--text-primary)] leading-snug mb-2"
        >
          {settings.popupTitle || 'Știrile dimineții din Dolj'}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mb-5">
          {settings.popupText ||
            'Primește cele mai importante știri din Dolj în fiecare dimineață'}
        </p>

        {confirmed ? (
          <div className="border border-[var(--success)] bg-[var(--bg-canvas)] p-4 space-y-2">
            <p className="text-sm font-semibold text-[var(--success)] inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Abonare confirmată!
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Mulțumim! Adresa ta a fost confirmată cu succes în lista Dolj24.
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-2 px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
            >
              Continuă lectura
            </button>
          </div>
        ) : confirmUrl ? (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Pasul 2 (Double Opt-In): Confirmă abonarea
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Pentru protecția adresei tale de e-mail, confirmă înscrierea printr-un singur clic:
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={handleDoubleOptInConfirm}
              className="w-full py-2.5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Se confirmă...' : 'Confirmă adresa de e-mail'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="sub-email-input" className="sr-only">
                Adresa de e-mail
              </label>
              <input
                id="sub-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nume@exemplu.ro"
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[var(--accent)]"
                required
              />
              <span>
                Sunt de acord să primesc selecția zilnică Dolj24 pe e-mail și am citit{' '}
                <a
                  href="/pagina/politica-de-confidentialitate"
                  className="text-[var(--accent)] underline"
                >
                  Politica de confidențialitate (GDPR)
                </a>
                . Mă pot dezabona oricând.
              </span>
            </label>

            {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Se trimite...' : 'Abonează-mă'}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={dismissFor7Days}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
              >
                Nu mai arăta
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
