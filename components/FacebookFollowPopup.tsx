'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bell, ExternalLink, MapPin, Newspaper, X } from 'lucide-react';

export const DOLJ24_FACEBOOK_URL =
  'https://web.facebook.com/profile.php?id=61597470661104&locale=ro_RO';

const DISMISS_KEY = 'dolj24_fb_popup_dismissed_until';
const FOLLOWED_KEY = 'dolj24_fb_popup_followed_until';
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function FacebookLogoIcon({ className = 'w-5 h-5 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
    </svg>
  );
}

export function FacebookFollowPopup({
  facebookUrl = DOLJ24_FACEBOOK_URL,
  delaySeconds = 4,
}: {
  facebookUrl?: string;
  delaySeconds?: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const resolvedUrl =
    facebookUrl && !facebookUrl.includes('61594519910351')
      ? facebookUrl
      : DOLJ24_FACEBOOK_URL;

  useEffect(() => {
    if (pathname?.startsWith('/admin') || pathname?.startsWith('/login')) {
      return;
    }

    try {
      const now = Date.now();
      const followedUntil = Number(window.localStorage.getItem(FOLLOWED_KEY) || '0');
      if (followedUntil > now) return;
      const dismissedUntil = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (dismissedUntil > now) return;
    } catch {
      // If storage is unavailable, still allow showing once per page load
    }

    let triggered = false;
    let interacted = false;
    let timer: number | null = null;

    const trigger = () => {
      if (triggered) return;
      triggered = true;
      setOpen(true);
    };

    const scheduleAfterInteraction = () => {
      if (interacted || triggered) return;
      interacted = true;
      const delayMs = Math.max(15000, (delaySeconds || 15) * 1000);
      timer = window.setTimeout(trigger, delayMs);
    };

    const onScroll = () => {
      scheduleAfterInteraction();
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) return;
      if (window.scrollY / docHeight >= 0.4) {
        trigger();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', scheduleAfterInteraction, { passive: true, once: true });
    window.addEventListener('keydown', scheduleAfterInteraction, { passive: true, once: true });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', scheduleAfterInteraction);
      window.removeEventListener('keydown', scheduleAfterInteraction);
    };
  }, [pathname, delaySeconds]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissPopup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const dismissPopup = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now() + THREE_DAYS_MS));
    } catch {
      // ignore storage errors
    }
  };

  const handleFollowClick = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(FOLLOWED_KEY, String(Date.now() + THIRTY_DAYS_MS));
    } catch {
      // ignore storage errors
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dolj-fb-popup-title"
      aria-describedby="dolj-fb-popup-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismissPopup();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[3px] animate-[doljFbFadeIn_220ms_ease-out]"
    >
      <style>{`
        @keyframes doljFbFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes doljFbPopIn {
          from { opacity: 0; transform: translateY(14px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div className="relative w-full max-w-[460px] max-h-[92vh] overflow-y-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl animate-[doljFbPopIn_260ms_cubic-bezier(0.16,1,0.3,1)]">
        {/* Hero Image */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0e1b33]">
          <img
            src="/media/facebook-popup-banner.webp"
            alt="Centrul Craiovei iluminat seara — Comunitatea Dolj24 pe Facebook"
            width={920}
            height={517}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/25"
            aria-hidden="true"
          />

          {/* Close button */}
          <button
            type="button"
            onClick={dismissPopup}
            aria-label="Închide fereastra"
            className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Bottom-left badge on hero */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#145DBF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-md">
              <FacebookLogoIcon className="w-3.5 h-3.5" />
              <span>Comunitatea Dolj24</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
              <MapPin className="w-3 h-3 text-amber-300" />
              <span>Craiova &amp; Dolj</span>
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-7 text-center">
          <h2
            id="dolj-fb-popup-title"
            className="font-editorial text-2xl sm:text-[28px] font-bold uppercase tracking-tight text-[var(--text-primary)] leading-tight mb-2"
          >
            Urmărește-ne și pe Facebook!
          </h2>

          <p
            id="dolj-fb-popup-desc"
            className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5"
          >
            Primește știrile de ultimă oră din Craiova și județul Dolj, alerte locale și noutăți
            din sport direct în feed-ul tău de Facebook.
          </p>

          {/* Highlights */}
          <div className="grid grid-cols-2 gap-2.5 mb-5 text-left">
            <div className="flex items-center gap-2 border border-[var(--border-muted)] bg-[var(--bg-canvas)] px-3 py-2">
              <Newspaper className="w-4 h-4 shrink-0 text-[#145DBF]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Știri verificate zilnic
              </span>
            </div>
            <div className="flex items-center gap-2 border border-[var(--border-muted)] bg-[var(--bg-canvas)] px-3 py-2">
              <Bell className="w-4 h-4 shrink-0 text-[var(--accent)]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Alerte de ultimă oră
              </span>
            </div>
          </div>

          {/* Primary CTA */}
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleFollowClick}
            className="group w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm font-bold text-white bg-[#145DBF] hover:bg-[#104ba0] active:scale-[0.99] transition-all shadow-lg shadow-[#145DBF]/25"
          >
            <FacebookLogoIcon className="w-5 h-5" />
            <span>Urmărește Dolj24 pe Facebook</span>
            <ExternalLink className="w-4 h-4 opacity-85 transition-transform group-hover:translate-x-0.5" />
          </a>

          <div className="mt-3.5">
            <button
              type="button"
              onClick={dismissPopup}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 transition-colors cursor-pointer"
            >
              Nu acum, poate mai târziu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
