'use client';

import React from 'react';
import Link from 'next/link';
import { Mail, MessageCircle } from 'lucide-react';

function GoogleGIcon({ className = 'w-5 h-5 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function FacebookIcon({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
    </svg>
  );
}

export function FollowUsWidget() {
  return (
    <section
      aria-label="Urmărește Dolj24"
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
    >
      <style>{`
        @keyframes google-aura-gpu {
          0%, 100% {
            opacity: 0.45;
            transform: scale(0.99);
          }
          50% {
            opacity: 0.95;
            transform: scale(1.03);
          }
        }
        @keyframes google-border-spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
        .google-aura-layer {
          background: linear-gradient(90deg, #4285F4, #34A853, #FBBC05, #EA4335);
          filter: blur(10px);
          will-change: transform, opacity;
          animation: google-aura-gpu 2.2s ease-in-out infinite;
        }
        .google-glow-ring {
          background: conic-gradient(from 0deg, #4285F4, #34A853, #FBBC05, #EA4335, #4285F4);
          will-change: transform;
          animation: google-border-spin 3.5s linear infinite;
        }
      `}</style>

      <div className="flex items-center gap-2.5">
        <span className="h-0.5 w-5 bg-[var(--accent)]" aria-hidden="true" />
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
          Urmărește-ne și pe
        </h3>
        <span className="h-0.5 flex-1 bg-[var(--border-hairline)]" aria-hidden="true" />
      </div>

      {/* Buton Google Preferred Source cu lumină GPU (fără box-shadow animat) */}
      <div className="relative">
        <div
          className="google-aura-layer pointer-events-none absolute -inset-1 rounded-lg"
          aria-hidden="true"
        />
        <div className="relative rounded-lg p-[2px] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
          <div
            className="google-glow-ring pointer-events-none absolute -inset-[120%]"
            aria-hidden="true"
          />
          <a
            href="https://www.google.com/preferences/favorites?q=dolj24.com"
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] font-medium"
          >
            <GoogleGIcon />
            <span className="flex-1 text-center leading-snug">
              Adaugă <strong className="font-bold">Dolj24</strong> ca sursă preferată în Google
            </span>
          </a>
        </div>
      </div>

      {/* Facebook + WhatsApp */}
      <div className="grid grid-cols-2 gap-2.5">
        <a
          href="https://web.facebook.com/profile.php?id=61597470661104&locale=ro_RO"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold bg-[#145DBF] text-white hover:opacity-90 transition-opacity"
        >
          <FacebookIcon />
          <span>Facebook</span>
        </a>

        <a
          href="https://wa.me/40746959584"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold bg-[#107A3F] text-white hover:opacity-90 transition-opacity"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>WhatsApp</span>
        </a>
      </div>

      {/* Contact direct */}
      <Link
        href="/contact"
        className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
      >
        <Mail className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>Trimite o știre / Contact</span>
      </Link>
    </section>
  );
}
