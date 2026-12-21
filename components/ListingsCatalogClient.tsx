'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from './ThemeAndProviders';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  DOLJ_CITIES,
  LISTING_CATEGORIES,
  formatListingPrice,
  type ListingCategory,
  type ListingCurrency,
  type PublicListing,
} from '@/src/lib/listingsShared';

interface ListingsResponse {
  items: PublicListing[];
  total: number;
  page: number;
  totalPages: number;
}

function shortRoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export function ListingsCatalogClient({ initialData }: { initialData: ListingsResponse }) {
  const { user, signInWithGoogle } = useAuth();

  const [items, setItems] = useState<PublicListing[]>(initialData.items);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);
  const [loading, setLoading] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [mineOnly, setMineOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add listing form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<ListingCurrency>('RON');
  const [formCategory, setFormCategory] = useState<ListingCategory>('Imobiliare');
  const [formCity, setFormCity] = useState<string>('Craiova');
  const [phone, setPhone] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const fetchListings = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (category) params.set('category', category);
        if (city) params.set('city', city);
        if (minPrice.trim()) params.set('minPrice', minPrice.trim());
        if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
        params.set('sort', sort);
        params.set('page', String(targetPage));
        params.set('limit', '12');
        if (mineOnly) params.set('mine', '1');

        const fetcher = user ? adminFetch : fetch;
        const res = await fetcher(`/api/listings?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as ListingsResponse;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setPage(data.page || 1);
        setTotalPages(data.totalPages || 1);
      } finally {
        setLoading(false);
      }
    },
    [q, category, city, minPrice, maxPrice, sort, mineOnly, user]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchListings(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchListings]);

  useEffect(() => {
    const urls = selectedFiles.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedFiles]);

  const handleOpenAddModal = async () => {
    setFeedback(null);
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        setFeedback({ type: 'err', text: 'Autentifică-te cu Google pentru a publica un anunț.' });
        return;
      }
    }
    setModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files || []);
    const combined = [...selectedFiles, ...incoming].slice(0, 5);
    setSelectedFiles(combined);
    e.target.value = '';
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFeedback({ type: 'err', text: 'Autentifică-te pentru a adăuga un anunț.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      let uploadedUrls: string[] = [];
      if (selectedFiles.length > 0) {
        const fd = new FormData();
        selectedFiles.forEach((file) => fd.append('files', file));
        const upRes = await adminFetch('/api/listings/upload', {
          method: 'POST',
          body: fd,
        });
        const upJson = (await upRes.json().catch(() => ({}))) as {
          ok?: boolean;
          urls?: string[];
          error?: string;
        };
        if (!upRes.ok || !upJson.urls) {
          throw new Error(upJson.error || 'Nu am putut încărca fotografiile.');
        }
        uploadedUrls = upJson.urls;
      }

      const res = await adminFetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          price: Number(price || 0),
          currency,
          category: formCategory,
          city: formCity,
          phone,
          images: uploadedUrls,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        listing?: PublicListing;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Nu am putut salva anunțul.');
      }

      setTitle('');
      setDescription('');
      setPrice('');
      setPhone('');
      setSelectedFiles([]);
      setModalOpen(false);
      setFeedback({
        type: 'ok',
        text:
          json.listing?.status === 'approved'
            ? 'Anunțul tău a fost publicat și este activ timp de 30 de zile!'
            : 'Anunțul tău a fost trimis spre moderare! Va fi vizibil pe site imediat după aprobare (valabil 30 de zile).',
      });
      await fetchListings(1);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Eroare la trimiterea anunțului.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenew = async (id: string) => {
    try {
      const res = await adminFetch(`/api/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'renew' }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ type: 'err', text: json.error || 'Nu am putut reînnoi anunțul.' });
        return;
      }
      setFeedback({ type: 'ok', text: 'Anunțul a fost reînnoit gratuit pentru încă 30 de zile!' });
      await fetchListings(page);
    } catch {
      setFeedback({ type: 'err', text: 'Eroare de rețea la reînnoirea anunțului.' });
    }
  };

  const resetFilters = () => {
    setQ('');
    setCategory('');
    setCity('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setMineOnly(false);
  };

  const filterPanel = (
    <div className="uo-hard-box p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-hairline)]">
        <h2 className="font-display text-lg font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-[var(--accent)]" /> Filtre anunțuri
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
        >
          Resetează
        </button>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
          Cuvinte cheie
        </label>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex: apartament, Logan, instalator..."
            className="w-full pl-8 pr-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
          Categorie
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
        >
          <option value="">Toate categoriile</option>
          {LISTING_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
          Localitate (Dolj)
        </label>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
        >
          <option value="">Toate localitățile din Dolj</option>
          {DOLJ_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
          Interval preț
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Minim"
            className="w-full px-2.5 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Maxim"
            className="w-full px-2.5 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--border-muted)]">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
          Categorii rapide
        </p>
        <div className="flex flex-wrap gap-1.5">
          {LISTING_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(category === c ? '' : c)}
              className={`px-2 py-1 text-xs font-semibold border cursor-pointer transition-colors ${
                category === c
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-muted)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-hairline)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <div className="uo-striped-band">
        <h1 className="uo-striped-plaque text-[var(--text-primary)]">Anunțuri Dolj</h1>
      </div>

      {/* Top Action Bar */}
      <div className="uo-hard-box p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
            Mica publicitate din Craiova și județul Dolj
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Anunțuri gratuite, verificate de redacție, valabile 30 de zile cu reînnoire gratuită.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => setMineOnly((v) => !v)}
              className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border-2 inline-flex items-center gap-1.5 cursor-pointer ${
                mineOnly
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              {mineOnly ? 'Toate anunțurile' : 'Anunțurile mele'}
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-sm font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" /> Adaugă anunț
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 border text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'border-[var(--success)] bg-[var(--bg-surface)] text-[var(--success)]'
              : 'border-[var(--danger)] bg-[var(--bg-surface)] text-[var(--danger)]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 cursor-pointer"
            aria-label="Închide mesaj"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-column grid with sticky filters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Mobile Filter Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="w-full px-4 py-2.5 border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Filter className="w-4 h-4 text-[var(--accent)]" />
              Filtrează anunțurile
            </span>
            <span>{mobileFiltersOpen ? 'Ascunde' : 'Deschide'}</span>
          </button>
          {mobileFiltersOpen && <div className="mt-3">{filterPanel}</div>}
        </div>

        {/* Sticky Desktop Left Filters */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-4">{filterPanel}</aside>

        {/* Listings Area */}
        <section className="lg:col-span-9 space-y-5">
          {/* Sort & Count Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
            <p className="text-sm text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)] tabular-nums">{total}</strong>{' '}
              {total === 1 ? 'anunț găsit' : 'anunțuri găsite'}
              {mineOnly && ' (anunțurile tale)'}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="listings-sort" className="text-xs font-bold uppercase text-[var(--text-muted)]">
                Sortare:
              </label>
              <select
                id="listings-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="px-3 py-1.5 text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="newest">Cele mai noi (promovate primele)</option>
                <option value="price_asc">Preț crescător</option>
                <option value="price_desc">Preț descrescător</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3 animate-pulse"
                >
                  <div className="aspect-[16/10] bg-[var(--bg-elevated)]" />
                  <div className="h-5 bg-[var(--bg-elevated)] w-3/4" />
                  <div className="h-4 bg-[var(--bg-elevated)] w-1/2" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="uo-hard-box p-10 text-center space-y-3">
              <p className="font-display text-xl font-bold text-[var(--text-primary)]">
                Nu am găsit anunțuri pentru filtrele selectate
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                Încearcă să modifici căutarea sau adaugă primul anunț în această categorie.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-bold uppercase border border-[var(--border-hairline)] cursor-pointer"
                >
                  Resetează filtrele
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="px-4 py-2 text-xs font-bold uppercase bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                >
                  + Adaugă anunț
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {items.map((item) => {
                const thumb = item.images[0] || '/media/dolj-craiova-center.jpg';
                const expired = new Date(item.expiresAt).getTime() < Date.now();
                return (
                  <article
                    key={item.id}
                    className={`uo-hard-box flex flex-col overflow-hidden group ${
                      item.promoted ? 'ring-2 ring-[var(--accent)]' : ''
                    }`}
                  >
                    <Link
                      href={`/anunturi/${item.id}`}
                      className="relative block aspect-[16/10] bg-[var(--bg-subtle)] overflow-hidden"
                    >
                      <img
                        src={thumb}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      {item.promoted && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> PROMOVAT
                        </span>
                      )}
                      {item.images.length > 1 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/75 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                          <Camera className="w-3 h-3" /> {item.images.length}
                        </span>
                      )}
                    </Link>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="uo-cat-tag">{item.category}</span>
                          {mineOnly && (
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                                item.status === 'approved' && !expired
                                  ? 'border-[var(--success)] text-[var(--success)]'
                                  : item.status === 'pending'
                                  ? 'border-[var(--warning)] text-[var(--warning)]'
                                  : 'border-[var(--danger)] text-[var(--danger)]'
                              }`}
                            >
                              {expired
                                ? 'Expirat'
                                : item.status === 'approved'
                                ? 'Activ'
                                : item.status === 'pending'
                                ? 'În moderare'
                                : 'Respins'}
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-lg font-extrabold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">
                          <Link href={`/anunturi/${item.id}`}>{item.title}</Link>
                        </h3>

                        <p className="font-display text-xl font-extrabold text-[var(--accent)] tabular-nums">
                          {formatListingPrice(item.price, item.currency)}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[var(--border-muted)] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            {item.city}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                            <Calendar className="w-3 h-3" />
                            {shortRoDate(item.createdAt)}
                          </span>
                        </div>

                        {item.isOwner && (
                          <button
                            type="button"
                            onClick={() => handleRenew(item.id)}
                            className="w-full py-1.5 text-xs font-bold border border-[var(--border-hairline)] hover:border-[var(--accent)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3 text-[var(--accent)]" />
                            Reînnoiește gratuit (+30 zile)
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => fetchListings(page - 1)}
                className="px-3 py-1.5 text-xs font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Înapoi
              </button>
              <span className="px-3 py-1.5 text-xs font-bold tabular-nums">
                Pagina {page} din {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => fetchListings(page + 1)}
                className="px-3 py-1.5 text-xs font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                Înainte <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Add Listing Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Adaugă anunț nou"
        >
          <div className="uo-hard-box w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">
                  Adaugă anunț pe Dolj24
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Gratuit · valabil 30 de zile · intră rapid în moderare înainte de publicare.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
                aria-label="Închide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Titlu anunț *</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Apartament 2 camere Craiova, zona Brazda lui Novac"
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Categorie *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ListingCategory)}
                    className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                  >
                    {LISTING_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Localitate (Dolj) *</label>
                  <select
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                  >
                    {DOLJ_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Preț (0 = negociabil)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Monedă</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as ListingCurrency)}
                    className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                  >
                    <option value="RON">RON</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Telefon contact *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07xx xxx xxx"
                    className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase mb-1">Descriere completă *</label>
                <textarea
                  rows={5}
                  required
                  minLength={15}
                  maxLength={3000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Oferă detalii clare despre produs, serviciu, stare, zonă, condiții..."
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Fotografii (până la 5 poze, redimensionate automat)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={selectedFiles.length >= 5}
                  onChange={handleFileChange}
                  className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:px-3 file:py-1.5 file:border file:border-[var(--border-hairline)] file:bg-[var(--bg-subtle)] file:text-[var(--text-primary)] file:font-semibold file:cursor-pointer"
                />
                {previews.length > 0 && (
                  <div className="grid grid-cols-5 gap-2 mt-2.5">
                    {previews.map((src, idx) => (
                      <div key={src} className="relative aspect-square border border-[var(--border-hairline)]">
                        <img src={src} alt={`Previzualizare ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1 right-1 p-0.5 bg-black/75 text-white cursor-pointer"
                          aria-label="Șterge poza"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase border border-[var(--border-hairline)] cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-extrabold uppercase tracking-wider bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Tag className="w-3.5 h-3.5" />
                  {submitting ? 'Se trimite...' : 'Publică anunțul'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
