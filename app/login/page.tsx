'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/ThemeAndProviders';

export default function LoginPage() {
  const { user, isAdmin, loading, signInWithGoogle, logout } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      router.replace('/admin');
    }
  }, [loading, user, isAdmin, router]);

  const handleGoogleLogin = async () => {
    setError('');
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user') {
        setError(
          'Fereastra de autentificare Google a fost blocată sau închisă. Permite ferestrele pop-up pentru acest site sau deschide aplicația într-o filă separată.'
        );
      } else {
        setError('Autentificarea Google a eșuat. Încearcă din nou.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 sm:p-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Înapoi la Dolj24
        </Link>

        <h1 className="font-editorial text-3xl font-bold text-[var(--text-primary)] mb-2">
          Panou Redacție
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mb-6">
          Accesul în administrarea Dolj24 este permis exclusiv editorilor autorizați prin cont Google verificat.
        </p>

        {loading ? (
          <p className="text-sm text-[var(--text-muted)]">Se verifică sesiunea...</p>
        ) : user && !isAdmin ? (
          <div className="border border-[var(--danger)] bg-[var(--bg-canvas)] p-4 space-y-3">
            <p className="text-sm font-semibold text-[var(--danger)] inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" /> Cont neautorizat pentru administrare
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Ești autentificat ca <strong>{user.email}</strong>, dar această adresă nu figurează în lista administratorilor din Firestore.
            </p>
            <button
              type="button"
              onClick={() => logout()}
              className="px-4 py-2 text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              Deconectează-te și încearcă alt cont
            </button>
          </div>
        ) : user && isAdmin ? (
          <div className="border border-[var(--success)] bg-[var(--bg-canvas)] p-4 space-y-3">
            <p className="text-sm font-semibold text-[var(--success)] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Autentificat ca administrator
            </p>
            <Link
              href="/admin"
              className="inline-block px-4 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              Deschide panoul de administrare
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleLogin}
              className="w-full py-3 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Se deschide Google...' : 'Autentificare cu Google'}
            </button>
            {error && <p className="text-xs text-[var(--danger)] leading-relaxed">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
