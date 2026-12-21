'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Edit3,
  ExternalLink,
  Flag,
  RefreshCw,
  Save,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  DOLJ_CITIES,
  LISTING_CATEGORIES,
  formatListingPrice,
  type AdminListing,
  type ListingCategory,
  type ListingCurrency,
  type ListingStatus,
} from '@/src/lib/listingsShared';

interface AdminListingsManagerProps {
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export function AdminListingsManager({ showToast }: AdminListingsManagerProps) {
  const [items, setItems] = useState<AdminListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'reported'>('all');
  const [editing, setEditing] = useState<AdminListing | null>(null);

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/listings?admin=1');
      if (!res.ok) throw new Error('Nu am putut încărca anunțurile.');
      const data = (await res.json()) as { items?: AdminListing[] };
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Eroare la încărcarea anunțurilor.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const patchListing = async (id: string, body: Record<string, unknown>, okMsg: string) => {
    setBusyId(id);
    try {
      const res = await adminFetch(`/api/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showToast('err', json.error || 'Nu am putut actualiza anunțul.');
        return;
      }
      showToast('ok', okMsg);
      await loadListings();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: AdminListing) => {
    if (!window.confirm(`Ștergi definitiv anunțul „${item.title}”?`)) return;
    setBusyId(item.id);
    try {
      const res = await adminFetch(`/api/listings/${item.id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('err', 'Nu am putut șterge anunțul.');
        return;
      }
      showToast('ok', 'Anunțul a fost șters.');
      await loadListings();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await patchListing(
      editing.id,
      {
        title: editing.title,
        description: editing.description,
        price: Number(editing.price || 0),
        currency: editing.currency,
        category: editing.category,
        city: editing.city,
        phone: editing.phone,
        status: editing.status,
        promoted: editing.promoted,
      },
      'Anunțul a fost actualizat.'
    );
    setEditing(null);
  };

  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const reportedCount = items.filter((i) => i.reports.length > 0).length;

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'pending') return item.status === 'pending';
      if (filter === 'approved') return item.status === 'approved';
      if (filter === 'rejected') return item.status === 'rejected';
      if (filter === 'reported') return item.reports.length > 0;
      return true;
    });
  }, [items, filter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold inline-flex items-center gap-2">
            <Tag className="w-5 h-5 text-[var(--accent)]" />
            Moderare Anunțuri Dolj ({items.length})
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Aprobă, promovează, editează, reînnoiește sau șterge anunțurile publicate de cititori.
          </p>
        </div>
        <button
          type="button"
          onClick={loadListings}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Reîncarcă
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: `Toate (${items.length})` },
            { id: 'pending', label: `În moderare (${pendingCount})` },
            { id: 'approved', label: `Aprobate (${items.filter((i) => i.status === 'approved').length})` },
            { id: 'reported', label: `Raportate (${reportedCount})` },
            { id: 'rejected', label: `Respinse (${items.filter((i) => i.status === 'rejected').length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
              filter === tab.id
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Edit Form Modal */}
      {editing && (
        <form
          onSubmit={handleSaveEdit}
          className="border border-[var(--accent)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-bold uppercase">Editează anunțul</h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Titlu</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Categorie</label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as ListingCategory })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                {LISTING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Localitate</label>
              <select
                value={editing.city}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                {DOLJ_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Preț</label>
              <input
                type="number"
                min="0"
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value || 0) })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Monedă</label>
                <select
                  value={editing.currency}
                  onChange={(e) =>
                    setEditing({ ...editing, currency: e.target.value as ListingCurrency })
                  }
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                >
                  <option value="RON">RON</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as ListingStatus })
                  }
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                >
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Telefon</label>
              <input
                type="text"
                value={editing.phone}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Descriere</label>
              <textarea
                rows={4}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3.5 py-2 text-xs border border-[var(--border-hairline)] cursor-pointer"
            >
              Renunță
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Salvează modificările
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
        {loading ? (
          <p className="p-6 text-sm text-[var(--text-muted)]">Se încarcă anunțurile...</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-muted)]">Nu există anunțuri în această categorie.</p>
        ) : (
          filtered.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div key={item.id} className="p-4 space-y-2.5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`px-2 py-0.5 font-bold uppercase border ${
                          item.status === 'approved'
                            ? 'border-[var(--success)] text-[var(--success)]'
                            : item.status === 'pending'
                            ? 'border-[var(--warning)] text-[var(--warning)]'
                            : 'border-[var(--danger)] text-[var(--danger)]'
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.promoted && (
                        <span className="px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] font-bold uppercase text-[10px]">
                          PROMOVAT
                        </span>
                      )}
                      <span>{item.category}</span>
                      <span>·</span>
                      <span>{item.city}</span>
                      <span>·</span>
                      <strong className="text-[var(--accent)]">
                        {formatListingPrice(item.price, item.currency)}
                      </strong>
                    </div>
                    <p className="font-semibold text-sm flex items-center gap-2">
                      <span className="truncate">{item.title}</span>
                      <Link
                        href={`/anunturi/${item.id}`}
                        target="_blank"
                        className="text-[var(--accent)] shrink-0"
                        title="Deschide anunțul"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Autor: {item.authorName} · Tel: {item.phone} · Expiră:{' '}
                      {item.expiresAt.slice(0, 10)} · {item.views} vizualizări
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          patchListing(item.id, { status: 'approved' }, 'Anunț aprobat!')
                        }
                        className="px-2.5 py-1 text-xs font-semibold border border-[var(--success)] text-[var(--success)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Aprobă
                      </button>
                    )}
                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          patchListing(item.id, { status: 'rejected' }, 'Anunț respins.')
                        }
                        className="px-2.5 py-1 text-xs border border-[var(--warning)] text-[var(--warning)] cursor-pointer"
                      >
                        Respinge
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        patchListing(
                          item.id,
                          { promoted: !item.promoted },
                          item.promoted ? 'Promovare anulată.' : 'Anunț marcat PROMOVAT.'
                        )
                      }
                      className={`px-2.5 py-1 text-xs border inline-flex items-center gap-1 cursor-pointer ${
                        item.promoted
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-hairline)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      {item.promoted ? 'Promovat ✓' : 'Promovează'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setEditing(item)}
                      className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Editează
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
                      title="Șterge anunțul"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {item.reports.length > 0 && (
                  <div className="p-2.5 border border-[var(--danger)]/50 bg-[var(--bg-canvas)] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--danger)] inline-flex items-center gap-1">
                        <Flag className="w-3 h-3" /> {item.reports.length} raportări
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          patchListing(item.id, { clearReports: true }, 'Raportări marcate rezolvate.')
                        }
                        className="text-[11px] underline text-[var(--text-secondary)] cursor-pointer"
                      >
                        Marchează rezolvate
                      </button>
                    </div>
                    {item.reports.slice(0, 3).map((r) => (
                      <p key={r.id} className="text-[11px] text-[var(--text-secondary)]">
                        • {r.reason} ({r.createdAt.slice(0, 16).replace('T', ' ')})
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
