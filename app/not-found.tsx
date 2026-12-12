import React from 'react';
import Link from 'next/link';
import { SiteShell } from '@/components/SiteShell';

export default function NotFound() {
  return (
    <SiteShell>
      <div className="max-w-xl mx-auto py-16 text-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6">
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)] mb-2">
          Eroare 404
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-4">
          Pagina căutată nu a fost găsită
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mb-8">
          Este posibil ca articolul să fi fost mutat, șters sau adresa URL introdusă să conțină o greșeală.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
          >
            Înapoi la prima pagină
          </Link>
          <Link
            href="/categorie/local"
            className="px-5 py-2.5 text-sm font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
          >
            Știri locale Dolj
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
