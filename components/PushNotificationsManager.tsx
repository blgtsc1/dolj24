'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';

interface OneSignalSubscriptionChangeEvent {
  current?: {
    optedIn?: boolean;
    token?: string | null;
  };
}

interface OneSignalSdk {
  Notifications?: {
    permission?: boolean;
    requestPermission?: () => Promise<void>;
  };
  Slidedown?: {
    promptPush?: (options?: { force?: boolean }) => Promise<void>;
  };
  User?: {
    PushSubscription?: {
      optedIn?: boolean;
      optIn?: () => Promise<void>;
      optOut?: () => Promise<void>;
      addEventListener?: (
        event: 'change',
        listener: (ev: OneSignalSubscriptionChangeEvent) => void
      ) => void;
      removeEventListener?: (
        event: 'change',
        listener: (ev: OneSignalSubscriptionChangeEvent) => void
      ) => void;
    };
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(oneSignal: OneSignalSdk) => void | Promise<void>>;
    __dolj24OneSignalInit?: boolean;
  }
}

function runWithOneSignal(fn: (oneSignal: OneSignalSdk) => void | Promise<void>) {
  if (typeof window === 'undefined') return;
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(fn);
}

export function PushSubscribeButton({ pushEnabled }: { pushEnabled: boolean }) {
  const [optedIn, setOptedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusHint, setStatusHint] = useState('');

  useEffect(() => {
    if (!pushEnabled) return;

    let cleanupListener: (() => void) | undefined;
    let mounted = true;

    runWithOneSignal((OneSignal) => {
      if (!mounted) return;
      const sub = OneSignal?.User?.PushSubscription;
      if (!sub) return;

      setOptedIn(Boolean(sub.optedIn));

      const onChange = (event: OneSignalSubscriptionChangeEvent) => {
        if (!mounted) return;
        setOptedIn(Boolean(event?.current?.optedIn ?? sub.optedIn));
      };

      sub.addEventListener?.('change', onChange);
      cleanupListener = () => {
        sub.removeEventListener?.('change', onChange);
      };
    });

    return () => {
      mounted = false;
      cleanupListener?.();
    };
  }, [pushEnabled]);

  if (!pushEnabled) return null;

  const togglePush = () => {
    if (busy) return;
    setStatusHint('');

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'denied') {
        setStatusHint(
          'Notificările sunt blocate în setările browserului. Permite notificările din iconița din bara de adresă.'
        );
        return;
      }
    }

    setBusy(true);
    runWithOneSignal(async (OneSignal) => {
      try {
        const sub = OneSignal?.User?.PushSubscription;
        if (optedIn) {
          await sub?.optOut?.();
          setOptedIn(false);
          return;
        }

        const alreadyGranted =
          (typeof Notification !== 'undefined' && Notification.permission === 'granted') ||
          Boolean(OneSignal?.Notifications?.permission);

        if (alreadyGranted && sub?.optIn) {
          await sub.optIn();
          setOptedIn(Boolean(sub.optedIn ?? true));
          return;
        }

        if (OneSignal?.Slidedown?.promptPush) {
          await OneSignal.Slidedown.promptPush({ force: true });
        } else if (OneSignal?.Notifications?.requestPermission) {
          await OneSignal.Notifications.requestPermission();
        }
        setOptedIn(Boolean(sub?.optedIn));
      } catch {
        setStatusHint('Abonarea push este disponibilă pe domeniul live https://dolj24.com.');
      } finally {
        setBusy(false);
      }
    });
  };

  return (
    <button
      type="button"
      onClick={togglePush}
      disabled={busy}
      title={
        statusHint ||
        (optedIn
          ? 'Notificările push OneSignal sunt active (clic pentru dezabonare)'
          : 'Abonează-te la notificările push pentru știri noi din Dolj')
      }
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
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

export function PushRealtimeListener(_props: { pushEnabled: boolean }) {
  return null;
}
