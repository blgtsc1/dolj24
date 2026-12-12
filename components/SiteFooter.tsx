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
    <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[var(--border-hairline)]">
          {/* Column 1: Brand & Editorial Statement */}
          <div className="space-y-3">
            <Link
              href="/"
              className="font-editorial text-2xl font-bold text-[var(--text-primary)] inline-block"
            >
              {settings.siteName}
            </Link>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {settings.footerText}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Redacție: <a href={`mailto:${settings.contactEmail}`} className="text-[var(--accent)] hover:underline">{settings.contactEmail}</a>
            </p>
          </div>

          {/* Column 2: Categories */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-4">
              Categorii
            </h2>
            <ul className="space-y-2 text-sm">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/categorie/${cat.slug}`}
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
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
            </ul>
          </div>

          {/* Column 3: Utility & Search-Intent Pages */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-4">
              Utile zilnic în Dolj
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/curs-valutar" className="hover:text-[var(--accent)] transition-colors">
                  Curs valutar BNR azi
                </Link>
              </li>
              <li>
                <Link href="/pret-aur" className="hover:text-[var(--accent)] transition-colors">
                  Preț aur azi pe gram (24K, 22K, 18K)
                </Link>
              </li>
              <li>
                <Link href="/vreme/craiova" className="hover:text-[var(--accent)] transition-colors">
                  Vremea în Craiova pe 5 zile
                </Link>
              </li>
              <li>
                <Link href="/alerte-dolj" className="hover:text-[var(--accent)] transition-colors">
                  Alerte Curent & Apă Dolj
                </Link>
              </li>
              <li>
                <Link href="/util-dolj" className="hover:text-[var(--accent)] transition-colors">
                  Farmacii Non-Stop & Numere Utile
                </Link>
              </li>
              <li>
                <Link href="/trimite-stire" className="hover:text-[var(--accent)] transition-colors">
                  Trimite o știre (Fii Reporter)
                </Link>
              </li>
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
            </ul>
          </div>

          {/* Column 4: Editorial & Legal Pages */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-4">
              Redacție și informații
            </h2>
            <ul className="space-y-2 text-sm">
              {footerNav.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {settings.socialFacebook && (
                <li>
                  <a
                    href={settings.socialFacebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    Facebook Dolj24
                  </a>
                </li>
              )}
              {settings.socialInstagram && (
                <li>
                  <a
                    href={settings.socialInstagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    Instagram Dolj24
                  </a>
                </li>
              )}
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
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <p>
            © {year} {settings.siteName}. Toate drepturile rezervate. Conținut jurnalistic local pentru Craiova și județul Dolj.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/pagina/politica-de-confidentialitate"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Confidențialitate
            </Link>
            <a
              href="/sitemap.xml"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Sitemap
            </a>
            <Link
              href="/admin"
              className="px-2.5 py-1 border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors"
            >
              Administrare
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
