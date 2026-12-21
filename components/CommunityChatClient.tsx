'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Flag,
  Hash,
  LogIn,
  MessageSquare,
  MessagesSquare,
  Pin,
  PinOff,
  Reply,
  Send,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from './ThemeAndProviders';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  CHAT_REACTIONS,
  CHAT_ROOMS,
  CHAT_RULES,
  type ChatMessageRecord,
  type ChatPinnedMessage,
  type ChatReactionEmoji,
  type ChatRoomId,
  type OnlineUserItem,
} from '@/src/lib/communityShared';

interface ChatSnapshot {
  room: ChatRoomId;
  pinned: ChatPinnedMessage | null;
  messages: ChatMessageRecord[];
  onlineUsers: OnlineUserItem[];
  roomCounts: Record<ChatRoomId, number>;
}

function formatHour(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

export function CommunityChatClient({ initialSnapshot }: { initialSnapshot: ChatSnapshot }) {
  const { user, isAdmin, signInWithGoogle } = useAuth();

  const [room, setRoom] = useState<ChatRoomId>(initialSnapshot.room);
  const [pinned, setPinned] = useState<ChatPinnedMessage | null>(initialSnapshot.pinned);
  const [messages, setMessages] = useState<ChatMessageRecord[]>(initialSnapshot.messages);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUserItem[]>(initialSnapshot.onlineUsers);
  const [roomCounts, setRoomCounts] = useState<Record<ChatRoomId, number>>(
    initialSnapshot.roomCounts
  );

  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageRecord | null>(null);
  const [sending, setSending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const guestIdRef = useRef<string>('');

  useEffect(() => {
    try {
      let gid = window.sessionStorage.getItem('dolj24_chat_gid');
      if (!gid) {
        gid = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        window.sessionStorage.setItem('dolj24_chat_gid', gid);
      }
      guestIdRef.current = gid;
    } catch {
      guestIdRef.current = `g${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  const loadRoom = useCallback(async (targetRoom: ChatRoomId) => {
    try {
      const res = await fetch(`/api/community/chat?room=${targetRoom}`, { cache: 'no-store' });
      if (!res.ok) return;
      const snap = (await res.json()) as ChatSnapshot;
      setPinned(snap.pinned);
      setMessages(snap.messages || []);
      setOnlineUsers(snap.onlineUsers || []);
      if (snap.roomCounts) setRoomCounts(snap.roomCounts);
    } catch {}
  }, []);

  // Load room & subscribe to SSE live updates + fallback polling
  useEffect(() => {
    loadRoom(room);

    const es = new EventSource(`/api/community/chat/stream?room=${room}`);

    es.addEventListener('message', (ev) => {
      try {
        const incoming = JSON.parse((ev as MessageEvent).data) as ChatMessageRecord;
        if (incoming.room !== room) return;
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming].slice(-120)
        );
        setRoomCounts((prev) => ({ ...prev, [room]: (prev[room] || 0) + 1 }));
      } catch {}
    });

    es.addEventListener('reaction', (ev) => {
      try {
        const updated = JSON.parse((ev as MessageEvent).data) as ChatMessageRecord;
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      } catch {}
    });

    es.addEventListener('delete', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as { id: string };
        setMessages((prev) => prev.filter((m) => m.id !== data.id));
      } catch {}
    });

    es.addEventListener('pin', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          room: ChatRoomId;
          pinned: ChatPinnedMessage | null;
        };
        if (data.room === room) setPinned(data.pinned);
      } catch {}
    });

    es.addEventListener('presence', (ev) => {
      try {
        const list = JSON.parse((ev as MessageEvent).data) as OnlineUserItem[];
        if (Array.isArray(list)) setOnlineUsers(list);
      } catch {}
    });

    const fallbackPoll = window.setInterval(() => {
      loadRoom(room);
    }, 20_000);

    return () => {
      es.close();
      window.clearInterval(fallbackPoll);
    };
  }, [room, loadRoom]);

  // Presence heartbeat
  useEffect(() => {
    const sendBeat = () => {
      const fetcher = user ? adminFetch : fetch;
      fetcher('/api/community/chat/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room, guestId: guestIdRef.current }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.onlineUsers)) setOnlineUsers(d.onlineUsers);
        })
        .catch(() => {});
    };

    sendBeat();
    const timer = window.setInterval(sendBeat, 20_000);
    return () => window.clearInterval(timer);
  }, [room, user]);

  // Cooldown countdown
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  // Auto-scroll to latest message
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, room]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || sending || cooldownSec > 0) return;
    const clean = text.trim();
    if (!clean) return;

    setSending(true);
    setNotice(null);
    try {
      const res = await adminFetch('/api/community/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room,
          text: clean,
          replyToId: replyTo?.id,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: ChatMessageRecord;
        error?: string;
      };
      if (!res.ok || !json.message) {
        setNotice({ type: 'err', text: json.error || 'Nu am putut trimite mesajul.' });
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === json.message!.id) ? prev : [...prev, json.message!]
      );
      setText('');
      setReplyTo(null);
      if (!isAdmin) setCooldownSec(3);
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: ChatReactionEmoji) => {
    if (!user) {
      setNotice({ type: 'err', text: 'Autentifică-te pentru a reacționa la mesaje.' });
      return;
    }
    try {
      const res = await adminFetch('/api/community/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'react', messageId, emoji }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: ChatMessageRecord };
      if (res.ok && json.message) {
        setMessages((prev) => prev.map((m) => (m.id === json.message!.id ? json.message! : m)));
      }
    } catch {}
  };

  const handleDelete = async (messageId: string) => {
    try {
      const res = await adminFetch(`/api/community/chat?id=${encodeURIComponent(messageId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
    } catch {}
  };

  const handlePin = async (msg: ChatMessageRecord | null) => {
    if (!isAdmin) return;
    try {
      const res = await adminFetch('/api/community/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pin',
          room,
          text: msg ? msg.text : null,
          messageId: msg?.id,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { pinned?: ChatPinnedMessage | null };
      if (res.ok) setPinned(json.pinned ?? null);
    } catch {}
  };

  const handleReport = async (msg: ChatMessageRecord) => {
    if (!user) {
      setNotice({ type: 'err', text: 'Autentifică-te pentru a raporta un mesaj.' });
      return;
    }
    const reason = window.prompt('Motivul raportării acestui mesaj:', 'Limbaj neadecvat / spam');
    if (!reason || !reason.trim()) return;
    try {
      const res = await adminFetch('/api/community/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'report', messageId: msg.id, reason: reason.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      setNotice({
        type: res.ok && json.ok ? 'ok' : 'err',
        text: json.message || json.error || 'Raportarea a fost înregistrată.',
      });
    } catch {}
  };

  const activeRoomDef = CHAT_ROOMS.find((r) => r.id === room) || CHAT_ROOMS[0];

  return (
    <div className="space-y-5">
      <div className="uo-striped-band">
        <h1 className="uo-striped-plaque text-[var(--text-primary)]">Chat Live Comunitate</h1>
      </div>

      {/* Mobile Room Selector + Online/Rules Toggle */}
      <div className="lg:hidden flex items-center gap-2">
        <select
          aria-label="Alege camera de chat"
          value={room}
          onChange={(e) => {
            setRoom(e.target.value as ChatRoomId);
            setReplyTo(null);
          }}
          className="flex-1 px-3 py-2.5 text-sm font-bold bg-[var(--bg-surface)] border-2 border-[var(--border-hairline)] text-[var(--text-primary)]"
        >
          {CHAT_ROOMS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({roomCounts[r.id] || 0})
            </option>
          ))}
        </select>
        <Link
          href="/comunitate/forum"
          className="px-3 py-2.5 border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] font-display text-xs font-extrabold uppercase tracking-wider shrink-0"
        >
          Forum
        </Link>
        <button
          type="button"
          onClick={() => setMobilePanelOpen((v) => !v)}
          className="px-3 py-2.5 border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Users className="w-4 h-4 text-[var(--accent)]" />
          <span className="tabular-nums">{onlineUsers.length}</span>
        </button>
      </div>

      {mobilePanelOpen && (
        <div className="lg:hidden uo-hard-box p-4 space-y-4">
          <div>
            <p className="font-display text-sm font-extrabold uppercase mb-2 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[var(--success)]" /> Online acum ({onlineUsers.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {onlineUsers.map((u) => (
                <span
                  key={u.id}
                  className="px-2 py-0.5 text-xs border border-[var(--border-muted)] bg-[var(--bg-canvas)] inline-flex items-center gap-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                  {u.name}
                </span>
              ))}
            </div>
          </div>
          <div className="pt-3 border-t border-[var(--border-muted)]">
            <p className="font-display text-sm font-extrabold uppercase mb-1.5">Regulile chatului</p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
              {CHAT_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 3-Column Desktop Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN: Rooms + Forum Link */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4">
          <div className="uo-hard-box p-4 space-y-2 flex-1">
            <p className="font-display text-sm font-extrabold uppercase tracking-wider pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1.5">
              <Hash className="w-4 h-4 text-[var(--accent)]" /> Camere de discuții
            </p>
            <nav className="space-y-1" aria-label="Camere chat">
              {CHAT_ROOMS.map((r) => {
                const active = room === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRoom(r.id);
                      setReplyTo(null);
                    }}
                    className={`w-full text-left px-3 py-2.5 border transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'border-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-extrabold uppercase tracking-wide">
                        {r.label}
                      </span>
                      <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        {roomCounts[r.id] || 0}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                      {r.description}
                    </p>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 mt-4 border-t border-[var(--border-hairline)]">
              <Link
                href="/comunitate/forum"
                className="w-full px-3.5 py-3 bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
              >
                <MessagesSquare className="w-4 h-4" /> Mergi la Forum Discuții
              </Link>
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: Live Chat Stream */}
        <section className="lg:col-span-6 uo-hard-box flex flex-col h-[74vh] lg:h-[680px]">
          {/* Room Header */}
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wide flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[var(--accent)] shrink-0" />
                {activeRoomDef.label}
              </h2>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {activeRoomDef.description}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase border border-[var(--success)]/50 text-[var(--success)] bg-[var(--bg-canvas)] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
              Live
            </span>
          </div>

          {/* Pinned Message Banner */}
          {pinned && (
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                <Pin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold uppercase text-[var(--accent)] mr-1.5">Fixat:</span>
                  <span className="text-[var(--text-primary)]">{pinned.text}</span>
                </div>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handlePin(null)}
                  title="Anulează mesajul fixat"
                  className="text-[var(--text-muted)] hover:text-[var(--danger)] shrink-0 cursor-pointer"
                >
                  <PinOff className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {notice && (
            <div
              className={`px-4 py-2 text-xs border-b border-[var(--border-hairline)] flex items-center justify-between ${
                notice.type === 'ok' ? 'text-[var(--success)]' : 'text-[var(--danger)]'
              }`}
            >
              <span>{notice.text}</span>
              <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--bg-canvas)]">
            {messages.length === 0 ? (
              <p className="text-center text-sm text-[var(--text-muted)] py-12">
                Nu există încă mesaje în {activeRoomDef.label}. Scrie primul mesaj!
              </p>
            ) : (
              messages.map((msg) => {
                const canDelete = Boolean(isAdmin || (user && user.uid === msg.authorUid));
                const initials = msg.authorName.slice(0, 2).toUpperCase();
                return (
                  <article
                    key={msg.id}
                    className="p-3 border border-[var(--border-muted)] bg-[var(--bg-surface)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {msg.authorPhoto ? (
                          <img
                            src={msg.authorPhoto}
                            alt={msg.authorName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full border border-[var(--border-hairline)] object-cover shrink-0"
                          />
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {initials}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {msg.authorName}
                            </span>
                            {msg.authorRole === 'admin' ? (
                              <span className="px-1.5 py-0.2 bg-[var(--accent)] text-[var(--accent-contrast)] text-[9px] font-extrabold uppercase tracking-wider">
                                Admin
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.2 border border-[var(--border-muted)] text-[9px] font-bold uppercase text-[var(--text-muted)]">
                                Cititor
                              </span>
                            )}
                            <time className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              {formatHour(msg.createdAt)}
                            </time>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {user && (
                          <button
                            type="button"
                            onClick={() => setReplyTo(msg)}
                            title="Răspunde cu citat"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handlePin(msg)}
                            title="Fixează mesajul sus"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {user && (
                          <button
                            type="button"
                            onClick={() => handleReport(msg)}
                            title="Raportează mesajul"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--warning)] cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(msg.id)}
                            title="Șterge mesajul"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {msg.replyTo && (
                      <div className="pl-2.5 border-l-2 border-[var(--accent)] text-[11px] text-[var(--text-muted)] bg-[var(--bg-canvas)] py-1 pr-2">
                        <strong className="text-[var(--text-secondary)]">
                          @{msg.replyTo.authorName}:
                        </strong>{' '}
                        {msg.replyTo.text}
                      </div>
                    )}

                    <p className="text-sm text-[var(--text-primary)] leading-relaxed break-words">
                      {msg.text}
                    </p>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      {CHAT_REACTIONS.map((emoji) => {
                        const voters = msg.reactions?.[emoji] || [];
                        const mine = Boolean(user && voters.includes(user.uid));
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReact(msg.id, emoji)}
                            className={`px-2 py-0.5 text-xs border transition-colors cursor-pointer inline-flex items-center gap-1 tabular-nums ${
                              mine
                                ? 'border-[var(--accent)] bg-[var(--bg-elevated)] font-bold'
                                : 'border-[var(--border-muted)] bg-[var(--bg-canvas)] hover:border-[var(--border-hairline)]'
                            }`}
                          >
                            <span>{emoji}</span>
                            {voters.length > 0 && <span>{voters.length}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {/* Bottom Composer or Guest Prompt */}
          <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {!user ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                  Autentifică-te ca să scrii în chat și să reacționezi live.
                </p>
                <button
                  type="button"
                  onClick={() => signInWithGoogle().catch(() => {})}
                  className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" /> Autentifică-te cu Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleSend} className="space-y-2">
                {replyTo && (
                  <div className="px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border-l-2 border-[var(--accent)] flex items-center justify-between gap-2">
                    <span className="truncate">
                      Răspunzi lui <strong>{replyTo.authorName}</strong>: „{replyTo.text}”
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-stretch gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={`Scrie un mesaj în ${activeRoomDef.label}...`}
                    className="flex-1 px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={sending || cooldownSec > 0 || !text.trim()}
                    className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-sm font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {cooldownSec > 0 ? `${cooldownSec}s` : 'Trimite'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Online Users + Chat Rules */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4">
          <div className="uo-hard-box p-4 space-y-3">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider pb-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--success)]" /> Online acum
              </span>
              <span className="tabular-nums text-[var(--accent)]">{onlineUsers.length}</span>
            </h2>
            <ul className="space-y-2 max-h-60 overflow-y-auto text-xs">
              {onlineUsers.length === 0 ? (
                <li className="text-[var(--text-muted)]">Se încarcă prezența live...</li>
              ) : (
                onlineUsers.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-[var(--success)] shrink-0" />
                      <span className="font-semibold text-[var(--text-primary)] truncate">
                        {u.name}
                      </span>
                    </span>
                    {u.role === 'admin' && (
                      <span className="text-[10px] font-bold uppercase text-[var(--accent)] shrink-0">
                        Admin
                      </span>
                    )}
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="uo-hard-box p-4 space-y-2.5 flex-1">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[var(--accent)]" /> Regulile chatului
            </h2>
            <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
              {CHAT_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
