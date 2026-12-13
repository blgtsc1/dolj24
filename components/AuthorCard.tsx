import React from 'react';
import Link from 'next/link';
import { ExternalLink, Mail, MessageCircle } from 'lucide-react';
import { AuthorAvatar } from './AuthorAvatar';

export const AUTHOR_PROFILE = {
  name: 'Enache Silviu',
  role: 'Fondator & Editor Dolj24.com',
  bio: 'Public știri locale din Craiova și județul Dolj, actualități naționale și noutăți din sport (Universitatea Craiova, UEFA Conference League și Champions League).',
  facebookUrl: 'https://web.facebook.com/profile.php?id=61594519910351&locale=ro_RO',
  whatsappUrl: 'https://wa.me/40746959584',
  phoneDisplay: '0746 959 584',
};

export function AuthorCard() {
  return (
    <section
      aria-label="Despre autor"
      className="mt-8 p-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col sm:flex-row items-start sm:items-center gap-4"
    >
      <Link href="/autor/enache-silviu" className="shrink-0">
        <AuthorAvatar size="md" />
      </Link>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--accent)]">
          Publicat de
        </p>
        <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
          <Link href="/autor/enache-silviu" className="hover:text-[var(--accent)] transition-colors">
            {AUTHOR_PROFILE.name}
          </Link>
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-2">{AUTHOR_PROFILE.role}</p>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
          {AUTHOR_PROFILE.bio}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Trimite mesaj</span>
          </Link>
          <a
            href={AUTHOR_PROFILE.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1877F2] text-white hover:opacity-90 transition-opacity"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Facebook</span>
          </a>
          <a
            href={AUTHOR_PROFILE.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#25D366] text-white hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp {AUTHOR_PROFILE.phoneDisplay}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
