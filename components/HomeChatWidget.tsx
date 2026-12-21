'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { CHAT_ROOMS, type ChatMessageRecord } from '@/src/lib/communityShared';

interface ChatPreviewPayload {
  messages: ChatMessageRecord[];
  onlineCount: number;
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

export function HomeChatWidget() {
  const [data, setData] = useState<ChatPreviewPayload | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch('/api/community/chat?preview=1', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: ChatPreviewPayload | null) => {
          if (active && d) setData(d);
        })
        .catch(() => {});
    };

    const start = window.setTimeout(load, 260);
    const interval = window.setInterval(load, 25_000);
    return () => {
      active = false;
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)]" />
          Chat Live Comunitate
        </h2>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--success)] tabular-nums">
          <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
          {data ? `${data.onlineCount} online` : 'Live'}
        </span>
      </div>

      {!data ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-10 bg-[var(--bg-elevated)]" />
          <div className="h-10 bg-[var(--bg-elevated)]" />
        </div>
      ) : data.messages.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Fii primul care scrie în chatul comunității Dolj24!
        </p>
      ) : (
        <ul className="space-y-2.5">
          {data.messages.slice(0, 4).map((msg) => {
            const roomLabel = CHAT_ROOMS.find((r) => r.id === msg.room)?.label || `# ${msg.room}`;
            return (
              <li
                key={msg.id}
                className="p-2.5 border border-[var(--border-muted)] bg-[var(--bg-canvas)] text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--text-primary)] truncate">
                    {msg.authorName}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0 tabular-nums">
                    {roomLabel} · {formatHour(msg.createdAt)}
                  </span>
                </div>
                <p className="text-[var(--text-secondary)] line-clamp-2 leading-snug">{msg.text}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="pt-1 flex items-center gap-2">
        <Link
          href="/comunitate"
          className="flex-1 py-2 px-3 bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] font-display text-xs font-extrabold uppercase tracking-wider text-center inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          Intră în chatul live <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href="/comunitate/forum"
          className="py-2 px-3 border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] font-display text-xs font-extrabold uppercase tracking-wider text-center transition-colors"
        >
          Forum
        </Link>
      </div>
    </section>
  );
}
