'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, BellOff, BellRing, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '@/src/lib/firebase';

const PUSH_OPT_IN_KEY = 'dolj_stiri_push_opted_in';
const PUSH_LAST_ID_KEY = 'dolj_stiri_push_last_id';
const PUSH_EVENT_NAME = 'dolj-push-state-change';

interface IncomingAlert {
  id: string;
  title: string;
  body: string;
  url: string;
  imageUrl?: string;
}

async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

async function dispatchBrowserNotification(alert: IncomingAlert): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(alert.title, {
          body: alert.body,
          icon: alert.imageUrl || '/media/logo.svg',
          badge: '/media/logo.svg',
          data: { url: alert.url },
          tag: alert.id,
        });
        return;
      }
    }
    const n = new Notification(alert.title, {
      body: alert.body,
      icon: alert.imageUrl || '/media/logo.svg',
      tag: alert.id,
    });
    n.onclick = () => {
      window.focus();
      if (alert.url.startsWith('/')) {
        window.location.href = alert.url;
      }
    };
  } catch {
    // Graceful fallback: the in-app animated toast is already displayed
  }
}

export function PushSubscribeButton({ pushEnabled }: { pushEnabled: boolean }) {
  const [optedIn, setOptedIn] = useState(false);
  const [statusHint, setStatusHint] = useState('');

  useEffect(() => {
    try {
      setOptedIn(window.localStorage.getItem(PUSH_OPT_IN_KEY) === '1');
    } catch {
      // ignore
    }
    const sync = () => {
      try {
        setOptedIn(window.localStorage.getItem(PUSH_OPT_IN_KEY) === '1');
      } catch {
        // ignore
      }
    };
    window.addEventListener(PUSH_EVENT_NAME, sync);
    return () => window.removeEventListener(PUSH_EVENT_NAME, sync);
  }, []);

  if (!pushEnabled) return null;

  const togglePush = async () => {
    setStatusHint('');
    if (optedIn) {
      setOptedIn(false);
      try {
        window.localStorage.setItem(PUSH_OPT_IN_KEY, '0');
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event(PUSH_EVENT_NAME));
      return;
    }

    await registerPushServiceWorker();

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const perm = await Notification.requestPermission();
          if (perm === 'denied') {
            setStatusHint('Permisiunea din browser este blocată; vei primi alerte direct în pagină.');
          }
        } catch {
          // Iframe environments may reject native prompt; still enable live alerts
        }
      }
    }

    setOptedIn(true);
    try {
      window.localStorage.setItem(PUSH_OPT_IN_KEY, '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PUSH_EVENT_NAME));
  };

  return (
    <button
      type="button"
      onClick={togglePush}
      title={
        statusHint ||
        (optedIn
          ? 'Notificările push automate sunt active (clic pentru dezactivare)'
          : 'Activează notificările push automate pentru știri noi din Dolj')
      }
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
        optedIn
          ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-elevated)]'
          : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]'
      }`}
    >
      {optedIn ? (
        <>
          <BellRing className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Alerte active</span>
        </>
      ) : (
        <>
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Notificări</span>
        </>
      )}
    </button>
  );
}

export function PushRealtimeListener({ pushEnabled }: { pushEnabled: boolean }) {
  const [optedIn, setOptedIn] = useState(false);
  const [liveAlert, setLiveAlert] = useState<IncomingAlert | null>(null);
  const initialLoadedRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      try {
        setOptedIn(window.localStorage.getItem(PUSH_OPT_IN_KEY) === '1');
      } catch {
        setOptedIn(false);
      }
    };
    sync();
    window.addEventListener(PUSH_EVENT_NAME, sync);
    return () => window.removeEventListener(PUSH_EVENT_NAME, sync);
  }, []);

  useEffect(() => {
    if (!pushEnabled || !optedIn) return;

    registerPushServiceWorker();
    initialLoadedRef.current = false;

    let cancelled = false;

    const checkLatest = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/push/latest', { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as { alert?: IncomingAlert | null };
        const alert = json.alert;

        if (!alert || !alert.id) {
          initialLoadedRef.current = true;
          return;
        }

        if (!initialLoadedRef.current) {
          initialLoadedRef.current = true;
          try {
            const lastSeen = window.localStorage.getItem(PUSH_LAST_ID_KEY);
            if (!lastSeen) {
              window.localStorage.setItem(PUSH_LAST_ID_KEY, alert.id);
            }
          } catch {
            // ignore
          }
          return;
        }

        try {
          if (window.localStorage.getItem(PUSH_LAST_ID_KEY) === alert.id) return;
          window.localStorage.setItem(PUSH_LAST_ID_KEY, alert.id);
        } catch {
          // ignore
        }

        if (!cancelled) {
          setLiveAlert(alert);
          dispatchBrowserNotification(alert);
        }
      } catch {
        // Ignore transient network errors cleanly
      }
    };

    void checkLatest();
    const intervalId = window.setInterval(() => {
      void checkLatest();
    }, 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [pushEnabled, optedIn]);

  const disableFromToast = () => {
    setLiveAlert(null);
    setOptedIn(false);
    try {
      window.localStorage.setItem(PUSH_OPT_IN_KEY, '0');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PUSH_EVENT_NAME));
  };

  return (
    <AnimatePresence>
      {liveAlert && (
        <motion.aside
          key={liveAlert.id}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-50 border border-[var(--accent)] bg-[var(--bg-elevated)] p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] inline-flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5" /> Alertă Dolj24
            </p>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              aria-label="Închide notificarea"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <Link
            href={liveAlert.url}
            onClick={() => setLiveAlert(null)}
            className="block mt-1.5 group"
          >
            <p className="font-editorial text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] leading-snug">
              {liveAlert.title}
            </p>
            {liveAlert.body && (
              <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                {liveAlert.body}
              </p>
            )}
          </Link>
          <div className="mt-3 pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px]">
            <Link
              href={liveAlert.url}
              onClick={() => setLiveAlert(null)}
              className="font-semibold text-[var(--accent)] hover:underline"
            >
              Citește acum →
            </Link>
            <button
              type="button"
              onClick={disableFromToast}
              className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <BellOff className="w-3 h-3" /> Dezactivează
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
