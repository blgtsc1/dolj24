import React from 'react';
import type { Metadata } from 'next';
import { ExternalLink, Mail, MessageCircle, Phone } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { AuthorAvatar } from '@/components/AuthorAvatar';
import { AUTHOR_PROFILE } from '@/components/AuthorCard';
import { ContactForm } from '@/components/ContactForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: 'Contact | Enache Silviu — Dolj24' },
  description:
    'Contactează redacția Dolj24.com și pe Enache Silviu prin formularul online, Facebook sau WhatsApp.',
  alternates: {
    canonical: '/contact',
  },
};

export default function ContactPage() {
  return (
    <SiteShell>
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="pb-4 border-b border-[var(--border-hairline)]">
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-2">
            Contact – Dolj24.com
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)]">
            Ai o știre din Craiova sau județul Dolj, o sesizare sau o propunere de colaborare? Trimite un mesaj direct în redacție sau contactează-mă pe Facebook ori WhatsApp.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Card profil Enache Silviu + Facebook + WhatsApp */}
          <aside className="lg:col-span-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex flex-col items-center text-center space-y-3">
              <AuthorAvatar size="lg" />
              <div>
                <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
                  {AUTHOR_PROFILE.name}
                </h2>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] mt-0.5">
                  {AUTHOR_PROFILE.role}
                </p>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {AUTHOR_PROFILE.bio}
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <a
                href={AUTHOR_PROFILE.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold bg-[#1877F2] text-white hover:opacity-95 transition-opacity"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Profil Facebook – Enache Silviu</span>
              </a>

              <a
                href={AUTHOR_PROFILE.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold bg-[#25D366] text-white hover:opacity-95 transition-opacity"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp: {AUTHOR_PROFILE.phoneDisplay}</span>
              </a>

              <a
                href="tel:+40746959584"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Phone className="w-4 h-4 text-[var(--accent)]" />
                <span>Apelează direct: {AUTHOR_PROFILE.phoneDisplay}</span>
              </a>
            </div>
          </aside>

          {/* Formular trimitere mesaj in Admin Panel */}
          <section className="lg:col-span-7 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center gap-2 pb-4 mb-5 border-b border-[var(--border-hairline)]">
              <Mail className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
                Trimite un mesaj direct
              </h2>
            </div>
            <ContactForm />
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
