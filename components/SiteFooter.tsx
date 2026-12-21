import React from 'react';
import Link from 'next/link';
import type {
  CategoryRecord,
  NavItemRecord,
  SiteSettingsRecord,
} from '@/src/data/mock';

interface SiteFooterProps {
  settings: SiteSettingsRecord;
  categories: CategoryRecord[];
  footerNav: NavItemRecord[];
}

export function SiteFooter({ settings, categories, footerNav }: SiteFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-14 bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
      {/* UPPER BAND: #EDEDED Muted Broadsheet Band with Inline Wordmark + 2-Row Nav */}
      <div className="border-t border-[var(--border-hairline)] border-b-2 border-b-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <Link href="/" className="shrink-0 group">
            <span className="font-masthead text-5xl sm:text-[54px] font-black leading-none text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
              {settings.siteName}
            </span>
          </Link>

          <div className="flex-1 lg:max-w-3xl">
            {/* Row 1: Categories */}
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pb-3 border-b border-[var(--border-hairline)]">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/categorie/${cat.slug}`}
                    className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Row 2: Editorial, Feeds & Entity Links */}
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {footerNav.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/anunturi" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Anunțuri Dolj
                </Link>
              </li>
              <li>
                <Link href="/comunitate" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Chat Live
                </Link>
              </li>
              <li>
                <Link href="/comunitate/forum" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Forum
                </Link>
              </li>
              <li>
                <Link href="/arhiva" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Arhivă
                </Link>
              </li>
              <li>
                <a href="/sitemap.xml" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Sitemap
                </a>
              </li>
              <li>
                <a href="/news-sitemap.xml" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  Google News
                </a>
              </li>
              <li>
                <a href="/llms.txt" className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors">
                  llms.txt
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/blgtsc1/dolj24"
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors"
                >
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://huggingface.co/dolj24"
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-block py-1.5 hover:text-[var(--accent)] transition-colors"
                >
                  Hugging Face
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* LOWER BAND: 4-Column Crisp Broadsheet Footer */}
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:divide-x divide-[var(--border-muted)] pb-8">
          {/* Column 1: About Us + Square Accent Social Buttons */}
          <div className="space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              Despre {settings.siteName}
            </h2>
            <p className="font-slab text-sm leading-relaxed text-[var(--text-secondary)]">
              {settings.footerText}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Redacție:{' '}
              <a
                href={`mailto:${settings.contactEmail}`}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                {settings.contactEmail}
              </a>
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {settings.socialFacebook && (
                <a
                  href={settings.socialFacebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors"
                >
                  FB
                </a>
              )}
              {settings.socialInstagram && (
                <a
                  href={settings.socialInstagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors"
                >
                  IG
                </a>
              )}
              <a
                href="https://github.com/blgtsc1/dolj24"
                target="_blank"
                rel="me noopener noreferrer"
                className="px-2.5 py-1.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors"
              >
                GitHub
              </a>
              <a
                href="https://huggingface.co/dolj24"
                target="_blank"
                rel="me noopener noreferrer"
                className="px-2.5 py-1.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors"
              >
                HF
              </a>
              <a
                href="/rss.xml"
                className="px-2.5 py-1.5 bg-[var(--text-primary)] text-[var(--bg-canvas)] font-display text-xs font-extrabold uppercase tracking-wider hover:bg-[var(--accent)] transition-colors"
              >
                RSS
              </a>
            </div>
          </div>

          {/* Column 2: Categories */}
          <div className="lg:pl-6">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[var(--text-primary)] mb-3">
              Categorii
            </h2>
            <ul className="space-y-2 text-sm font-medium divide-y divide-[var(--border-muted)]">
              {categories.map((cat) => (
                <li key={cat.id} className="pt-2 first:pt-0">
                  <Link
                    href={`/categorie/${cat.slug}`}
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Utility Pages */}
          <div className="lg:pl-6">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[var(--text-primary)] mb-3">
              Utile în Dolj
            </h2>
            <ul className="space-y-2 text-sm font-medium divide-y divide-[var(--border-muted)]">
              <li className="pt-0">
                <Link href="/curs-valutar" className="hover:text-[var(--accent)] transition-colors">
                  Curs valutar BNR azi
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/pret-aur" className="hover:text-[var(--accent)] transition-colors">
                  Preț aur azi pe gram (24K, 22K, 18K)
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/vreme/craiova" className="hover:text-[var(--accent)] transition-colors">
                  Vremea în Craiova pe 5 zile
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/alerte-dolj" className="hover:text-[var(--accent)] transition-colors">
                  Alerte Curent & Apă Dolj
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/util-dolj" className="hover:text-[var(--accent)] transition-colors">
                  Farmacii Non-Stop & Numere Utile
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/anunturi" className="hover:text-[var(--accent)] transition-colors font-semibold">
                  Anunțuri Dolj
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/comunitate" className="hover:text-[var(--accent)] transition-colors font-semibold">
                  Chat Live Comunitate
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/comunitate/forum" className="hover:text-[var(--accent)] transition-colors font-semibold">
                  Forum Discuții
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/arhiva" className="hover:text-[var(--accent)] transition-colors">
                  Arhivă completă articole
                </Link>
              </li>
              <li className="pt-2">
                <Link href="/trimite-stire" className="hover:text-[var(--accent)] transition-colors">
                  Trimite o știre (Fii Reporter)
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Editorial, Indexare & Admin */}
          <div className="lg:pl-6 space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              Redacție & Indexare
            </h2>
            <ul className="space-y-2 text-sm font-medium">
              <li>
                <a href="/sitemap.xml" className="hover:text-[var(--accent)] transition-colors">
                  Hartă site (Sitemap XML)
                </a>
              </li>
              <li>
                <a href="/news-sitemap.xml" className="hover:text-[var(--accent)] transition-colors">
                  Google News Sitemap
                </a>
              </li>
              <li>
                <a href="/llms.txt" className="hover:text-[var(--accent)] transition-colors">
                  Index AI (llms.txt)
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/blgtsc1/dolj24"
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="hover:text-[var(--accent)] transition-colors"
                >
                  GitHub Dolj24 (Open Source)
                </a>
              </li>
              <li>
                <a
                  href="https://huggingface.co/dolj24"
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="hover:text-[var(--accent)] transition-colors"
                >
                  Hugging Face Dolj24
                </a>
              </li>
            </ul>
            <div className="pt-2">
              <a
                href="/admin"
                rel="nofollow"
                className="inline-block px-4 py-2 border-2 border-[var(--border-hairline)] font-display text-xs font-extrabold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-canvas)] transition-colors"
              >
                Panou Administrare
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="pt-5 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <p className="text-center sm:text-left">
            © {year} <strong className="text-[var(--text-primary)]">{settings.siteName}</strong>. Jurnalism local independent pentru Craiova și județul Dolj.
          </p>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/pagina/politica-de-corecturi" className="inline-block py-1.5 hover:text-[var(--accent)]">
              Politica de corecturi
            </Link>
            <Link href="/pagina/politica-de-confidentialitate" className="inline-block py-1.5 hover:text-[var(--accent)]">
              Confidențialitate
            </Link>
            <Link href="/contact" className="inline-block py-1.5 hover:text-[var(--accent)]">
              Contact
            </Link>
            <a href="/llms.txt" className="inline-block py-1.5 hover:text-[var(--accent)]">
              AI Index
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
