'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, Mail, MessageCircle, Trash2, X } from 'lucide-react';
import type { ContactMessage } from '@/src/lib/contactStore';
import { adminFetch } from '@/src/lib/adminFetch';
import { useAuth } from '@/components/ThemeAndProviders';

function formatRo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function AdminMessagesInbox({
  onCountChange,
}: {
  onCountChange?: (unread: number, total: number) => void;
}) {
  const { isAdmin, loading: authLoading } = useAuth();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await adminFetch('/api/contact', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages: ContactMessage[];
        unreadCount: number;
      };
      const list = Array.isArray(data.messages) ? data.messages : [];
      setMessages(list);
      onCountChange?.(data.unreadCount || 0, list.length);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onCountChange]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    load();
    const iv = window.setInterval(load, 25000);
    return () => window.clearInterval(iv);
  }, [authLoading, isAdmin, load]);

  const toggleRead = async (msg: ContactMessage) => {
    await adminFetch('/api/contact', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: msg.id, read: !msg.read }),
    });
    load();
  };

  const remove = async (id: string) => {
    if (!window.confirm('Ștergi acest mesaj?')) return;
    await adminFetch(`/api/contact?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    load();
  };

  if (authLoading || loading) {
    return <p className="text-sm text-[var(--text-muted)] p-4">Se încarcă mesajele...</p>;
  }

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-sm text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
        Acces restricționat. Autentifică-te cu un cont de administrator pentru a vedea mesajele.
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
        Nu ai primit încă mesaje din pagina de Contact.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((m) => {
        const waPhone = m.phone.replace(/[^0-9]/g, '').replace(/^0/, '40');
        return (
          <div
            key={m.id}
            className={`p-4 border ${
              m.read
                ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] opacity-85'
                : 'border-[var(--accent)] bg-[var(--bg-elevated)]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <div>
                <div className="flex items-center gap-2">
                  {!m.read && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--accent)] text-[var(--accent-contrast)]">
                      Nou
                    </span>
                  )}
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">{m.subject}</h4>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  De la <strong className="text-[var(--text-primary)]">{m.name}</strong>
                  {m.email ? ` · ${m.email}` : ''}
                  {m.phone ? ` · ${m.phone}` : ''}
                </p>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">{formatRo(m.createdAt)}</span>
            </div>

            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed mb-3">
              {m.message}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleRead(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{m.read ? 'Marchează necitit' : 'Marchează citit'}</span>
              </button>

              {m.email && (
                <a
                  href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>
              )}

              {waPhone.length >= 10 && (
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#25D366] text-white"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => remove(m.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-rose-600/90 text-white hover:bg-rose-600 cursor-pointer ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Șterge</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AdminMessagesWidget() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    const fetchCount = async () => {
      try {
        const res = await adminFetch('/api/contact', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { unreadCount?: number; messages?: unknown[] };
        setUnread(data.unreadCount || 0);
        setTotal(Array.isArray(data.messages) ? data.messages.length : 0);
      } catch {}
    };
    fetchCount();
    const iv = window.setInterval(fetchCount, 25000);
    return () => window.clearInterval(iv);
  }, [authLoading, isAdmin]);

  if (!isAdmin) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[90] inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-bold text-xs shadow-xl hover:opacity-95 cursor-pointer"
      >
        <Inbox className="w-4 h-4" />
        <span>Mesaje Contact ({total})</span>
        {unread > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
            {unread} noi
          </span>
        )}
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-[1px] flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] flex flex-col shadow-2xl"
          >
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Inbox className="w-5 h-5 text-[var(--accent)]" />
                <h3 className="font-bold text-base text-[var(--text-primary)]">
                  Mesaje Contact ({total})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <AdminMessagesInbox
                onCountChange={(u, t) => {
                  setUnread(u);
                  setTotal(t);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
