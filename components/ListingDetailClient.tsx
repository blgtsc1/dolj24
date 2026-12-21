'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Eye,
  Flag,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from './ThemeAndProviders';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  formatListingPrice,
  formatWhatsAppPhone,
  type PublicListing,
} from '@/src/lib/listingsShared';

function formatRoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export function ListingDetailClient({
  listing: initialListing,
  similar,
}: {
  listing: PublicListing;
  similar: PublicListing[];
}) {
  const { user } = useAuth();
  const [listing, setListing] = useState<PublicListing>(initialListing);
  const [activeImage, setActiveImage] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const images =
    listing.images.length > 0 ? listing.images : ['/media/dolj-craiova-center.jpg'];
  const waPhone = formatWhatsAppPhone(listing.phone);
  const waText = encodeURIComponent(
    `Bună ziua! Vă contactez în legătură cu anunțul de pe Dolj24: "${listing.title}".`
  );

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const fetcher = user ? adminFetch : fetch;
      const res = await fetcher(`/api/listings/${listing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'report', reason: reportReason }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setNotice({ type: 'err', text: json.error || 'Nu am putut trimite raportarea.' });
        return;
      }
      setReportReason('');
      setReportOpen(false);
      setNotice({
        type: 'ok',
        text: json.message || 'Raportarea a fost înregistrată. Mulțumim!',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRenew = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await adminFetch(`/api/listings/${listing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'renew' }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        listing?: PublicListing;
        error?: string;
      };
      if (!res.ok || !json.listing) {
        setNotice({ type: 'err', text: json.error || 'Nu am putut reînnoi anunțul.' });
        return;
      }
      setListing(json.listing);
      setNotice({ type: 'ok', text: 'Anunțul a fost reînnoit gratuit pentru încă 30 de zile.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/anunturi"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Înapoi la Anunțuri Dolj
        </Link>
      </div>

      {notice && (
        <div
          className={`p-3.5 border text-sm ${
            notice.type === 'ok'
              ? 'border-[var(--success)] bg-[var(--bg-surface)] text-[var(--success)]'
              : 'border-[var(--danger)] bg-[var(--bg-surface)] text-[var(--danger)]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Gallery + Description */}
        <div className="lg:col-span-8 space-y-6">
          <div className="uo-hard-box p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="uo-cat-tag">{listing.category}</span>
              {listing.promoted && (
                <span className="px-2.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> PROMOVAT
                </span>
              )}
              {listing.status !== 'approved' && (
                <span className="px-2 py-0.5 border border-[var(--warning)] text-[var(--warning)] text-xs font-bold uppercase">
                  Status: {listing.status}
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight text-[var(--text-primary)]">
              {listing.title}
            </h1>

            {/* Main Photo */}
            <div className="aspect-[16/10] w-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)] overflow-hidden">
              <img
                src={images[activeImage] || images[0]}
                alt={listing.title}
                className="w-full h-full object-contain bg-black/5"
              />
            </div>

            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="grid grid-cols-5 gap-2">
                {images.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`aspect-[4/3] overflow-hidden border-2 cursor-pointer ${
                      activeImage === idx
                        ? 'border-[var(--accent)]'
                        : 'border-[var(--border-muted)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Description */}
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide">
                Descriere anunț
              </h2>
              <p className="font-slab text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                {listing.description}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Contact & Meta Box */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-4">
          <div className="uo-hard-box p-5 space-y-4">
            <div className="pb-3 border-b border-[var(--border-hairline)]">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Preț
              </p>
              <p className="font-display text-3xl font-extrabold text-[var(--accent)] tabular-nums mt-0.5">
                {formatListingPrice(listing.price, listing.currency)}
              </p>
            </div>

            <div className="space-y-2 text-sm text-[var(--text-secondary)]">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>
                  Localitate: <strong className="text-[var(--text-primary)]">{listing.city}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>
                  Publicat de:{' '}
                  <strong className="text-[var(--text-primary)]">{listing.authorName}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>Adăugat: {formatRoDate(listing.createdAt)}</span>
              </p>
              <p className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {listing.views} vizualizări · Valabil până la {formatRoDate(listing.expiresAt)}
                </span>
              </p>
            </div>

            {/* Direct Call & WhatsApp Buttons */}
            <div className="space-y-2.5 pt-2">
              <a
                href={`tel:${listing.phone.replace(/\s+/g, '')}`}
                className="w-full py-3 px-4 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" /> Sună · {listing.phone}
              </a>

              {waPhone && (
                <a
                  href={`https://wa.me/${waPhone}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 border-2 border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--success)] hover:text-[var(--success)] font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Scrie pe WhatsApp
                </a>
              )}

              {listing.isOwner && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRenew}
                  className="w-full py-2 px-4 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--accent)]"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Reînnoiește gratuit (+30 zile)
                </button>
              )}
            </div>

            {/* Report */}
            <div className="pt-3 border-t border-[var(--border-muted)]">
              {!reportOpen ? (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" /> Raportează anunțul
                </button>
              ) : (
                <form onSubmit={handleReport} className="space-y-2">
                  <label className="block text-xs font-bold text-[var(--danger)]">
                    Motiv raportare:
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={4}
                    maxLength={300}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Ex: anunț fals, număr invalid, spam..."
                    className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReportOpen(false)}
                      className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] cursor-pointer"
                    >
                      Renunță
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-1 text-xs font-bold bg-[var(--danger)] text-white cursor-pointer"
                    >
                      Trimite raportarea
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Similar Listings */}
      {similar.length > 0 && (
        <section className="space-y-4 pt-4">
          <div className="uo-striped-band">
            <h2 className="uo-striped-plaque text-[var(--text-primary)]">Anunțuri similare</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similar.map((item) => (
              <article key={item.id} className="uo-hard-box overflow-hidden group flex flex-col">
                <Link
                  href={`/anunturi/${item.id}`}
                  className="block aspect-[16/10] bg-[var(--bg-subtle)] overflow-hidden"
                >
                  <img
                    src={item.images[0] || '/media/dolj-craiova-center.jpg'}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  />
                </Link>
                <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="uo-cat-tag">{item.category}</span>
                    <h3 className="font-display text-base font-extrabold leading-snug line-clamp-2 mt-1 group-hover:text-[var(--accent)]">
                      <Link href={`/anunturi/${item.id}`}>{item.title}</Link>
                    </h3>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--border-muted)]">
                    <span className="font-display font-extrabold text-sm text-[var(--accent)] tabular-nums">
                      {formatListingPrice(item.price, item.currency)}
                    </span>
                    <span className="text-[var(--text-muted)]">{item.city}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
