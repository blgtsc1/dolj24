'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  Component,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import type { User } from 'firebase/auth';
import type { ThemeId } from '@/src/data/mock';

export const THEME_OPTIONS: Array<{ id: ThemeId; label: string; swatch: string }> = [
  { id: 'urban', label: 'Urban', swatch: '#AD2525' },
  { id: 'intunecata', label: 'Întunecată', swatch: '#E58A44' },
  { id: 'oceanica', label: 'Oceanică', swatch: '#42BEF5' },
  { id: 'naturala', label: 'Naturală', swatch: '#52D68A' },
  { id: 'aurie', label: 'Aurie', swatch: '#EBB53B' },
];

const THEME_STORAGE_KEY = 'dolj24_theme_v2';
const CONSENT_STORAGE_KEY = 'dolj_stiri_cookie_consent';
const AUTH_SESSION_HINT_KEY = 'dolj24_had_auth';
const BOOTSTRAP_ADMIN_EMAIL = (
  process.env.NEXT_PUBLIC_BOOTSTRAP_ADMIN_EMAIL || ''
)
  .trim()
  .toLowerCase();

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'urban',
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAdmin: false,
  loading: true,
  signInWithGoogle: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-md w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
            <h1 className="font-editorial text-2xl font-bold mb-3">
              A apărut o eroare temporară
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              Ne cerem scuze pentru inconveniență. Reîncarcă pagina pentru a continua lectura pe Dolj24.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              Reîncarcă pagina
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function PageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/api')
    ) {
      return;
    }

    const articleMatch = pathname.match(/^\/articol\/([a-z0-9-]+)$/);
    const articleSlug = articleMatch?.[1];

    const timer = window.setTimeout(() => {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: pathname, articleSlug , referrer: typeof document !== 'undefined' ? document.referrer : '' }),
        keepalive: true,
      }).catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  return null;
}

function CookieConsentAndGA4({ ga4MeasurementId }: { ga4MeasurementId: string }) {
  const [decision, setDecision] = useState<'unknown' | 'accepted' | 'essential'>('unknown');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved === 'accepted' || saved === 'essential') {
        setDecision(saved);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  // Load GA4 strictly ONLY when user explicitly accepted cookies AND valid measurement ID exists
  useEffect(() => {
    if (decision !== 'accepted') return;
    const id = ga4MeasurementId.trim();
    if (!id || !/^G-[A-Z0-9]+$/i.test(id)) return;
    if (document.getElementById('dolj-ga4-script')) return;

    const script = document.createElement('script');
    script.id = 'dolj-ga4-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);

    const inline = document.createElement('script');
    inline.id = 'dolj-ga4-init';
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true});`;
    document.head.appendChild(inline);
  }, [decision, ga4MeasurementId]);

  const handleChoice = (choice: 'accepted' | 'essential') => {
    setDecision(choice);
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch {
      // ignore
    }
  };

  if (!mounted || decision !== 'unknown') return null;

  return (
    <aside
      aria-label="Consimțământ cookie-uri"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:left-5 sm:max-w-md z-50 uo-hard-box p-4"
    >
      <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">
        Confidențialitate și cookie-uri
      </p>
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-3">
        Folosim preferințe locale pentru tema aleasă și statistici anonime proprii (fără IP). Cookie-urile opționale de analiză (GA4) se încarcă doar cu acordul tău.{' '}
        <a
          href="/pagina/politica-de-confidentialitate"
          className="text-[var(--accent)] underline underline-offset-2"
        >
          Politica de confidențialitate
        </a>
        .
      </p>
      <div className="flex items-center gap-2 justify-end">
        <button
          type="button"
          onClick={() => handleChoice('essential')}
          className="px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
        >
          Doar esențiale
        </button>
        <button
          type="button"
          onClick={() => handleChoice('accepted')}
          className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
        >
          Acceptă toate
        </button>
      </div>
    </aside>
  );
}

export function AppProviders({
  children,
  defaultTheme = 'urban',
  ga4MeasurementId = '',
}: {
  children: ReactNode;
  defaultTheme?: ThemeId;
  ga4MeasurementId?: string;
}) {
  const pathname = usePathname();
  const [theme, setThemeState] = useState<ThemeId>(defaultTheme);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      if (saved && THEME_OPTIONS.some((t) => t.id === saved)) {
        setThemeState(saved);
        document.documentElement.dataset.theme = saved;
      } else {
        document.documentElement.dataset.theme = defaultTheme;
      }
    } catch {
      document.documentElement.dataset.theme = defaultTheme;
    }
  }, [defaultTheme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const needsAuthRoute =
    Boolean(pathname?.startsWith('/admin')) ||
    Boolean(pathname?.startsWith('/login')) ||
    Boolean(pathname?.startsWith('/anunturi')) ||
    Boolean(pathname?.startsWith('/comunitate'));

  useEffect(() => {
    let hadAuthSession = false;
    try {
      hadAuthSession = window.localStorage.getItem(AUTH_SESSION_HINT_KEY) === '1';
    } catch {
      hadAuthSession = false;
    }

    if (!needsAuthRoute && !hadAuthSession) {
      setLoading(false);
      return;
    }

    let active = true;
    let settled = false;
    let unsub: (() => void) | undefined;

    const finishLoading = () => {
      if (!settled && active) {
        settled = true;
        setLoading(false);
      }
    };

    // Safety guard: never leave the UI permanently stuck on "Se verifică accesul..."
    const safetyTimer = window.setTimeout(() => {
      finishLoading();
    }, 2500);

    const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> =>
      Promise.race([
        promise,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
      ]);

    (async () => {
      try {
        const [{ onAuthStateChanged }, { doc, getDoc }, { auth, db }] = await Promise.all([
          import('firebase/auth'),
          import('firebase/firestore'),
          import('@/src/lib/firebase'),
        ]);
        if (!active) return;

        unsub = onAuthStateChanged(
          auth,
          async (firebaseUser) => {
            if (!active) return;
            window.clearTimeout(safetyTimer);
            setUser(firebaseUser);
            if (!firebaseUser) {
              setIsAdmin(false);
              try {
                window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
              } catch {
                // ignore
              }
              finishLoading();
              return;
            }

            try {
              window.localStorage.setItem(AUTH_SESSION_HINT_KEY, '1');
            } catch {
              // ignore
            }

            const email = firebaseUser.email?.toLowerCase() || '';
            if (BOOTSTRAP_ADMIN_EMAIL && email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified) {
              setIsAdmin(true);
              finishLoading();
              return;
            }

            try {
              const byEmail = email
                ? await withTimeout(getDoc(doc(db, 'admins', email)), 3500)
                : null;
              if (byEmail?.exists()) {
                setIsAdmin(true);
              } else {
                const byUid = await withTimeout(
                  getDoc(doc(db, 'admins', firebaseUser.uid)),
                  3500
                );
                setIsAdmin(Boolean(byUid?.exists()));
              }
            } catch {
              setIsAdmin(false);
            } finally {
              finishLoading();
            }
          },
          () => {
            if (!active) return;
            window.clearTimeout(safetyTimer);
            setUser(null);
            setIsAdmin(false);
            finishLoading();
          }
        );
      } catch {
        finishLoading();
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      unsub?.();
    };
  }, [needsAuthRoute]);

  const signInWithGoogle = useCallback(async () => {
    const [{ signInWithPopup }, { auth, googleProvider }] = await Promise.all([
      import('firebase/auth'),
      import('@/src/lib/firebase'),
    ]);
    const result = await signInWithPopup(auth, googleProvider);
    const signedUser = result.user;
    setUser(signedUser);
    try {
      window.localStorage.setItem(AUTH_SESSION_HINT_KEY, '1');
    } catch {
      // ignore
    }
    const email = signedUser.email?.toLowerCase() || '';
    if (BOOTSTRAP_ADMIN_EMAIL && email === BOOTSTRAP_ADMIN_EMAIL && signedUser.emailVerified) {
      setIsAdmin(true);
    }
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    const [{ signOut }, { auth }] = await Promise.all([
      import('firebase/auth'),
      import('@/src/lib/firebase'),
    ]);
    await signOut(auth);
    setUser(null);
    setIsAdmin(false);
    try {
      window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <AppErrorBoundary>
      <ThemeContext.Provider value={{ theme, setTheme }}>
        <AuthContext.Provider value={{ user, isAdmin, loading, signInWithGoogle, logout }}>
          <PageTracker />
          {children}
          <CookieConsentAndGA4 ga4MeasurementId={ga4MeasurementId} />
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </AppErrorBoundary>
  );
}
