import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { firebaseConfig } from './firebaseConfig';

const AUTH_ERROR_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export interface VerifiedAdmin {
  uid: string;
  email: string;
}

export interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  isAdmin: boolean;
}

export type AdminAuthResult =
  | { ok: true; admin: VerifiedAdmin }
  | { ok: false; response: NextResponse };

export type UserAuthResult =
  | { ok: true; user: VerifiedUser }
  | { ok: false; response: NextResponse };

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getBootstrapAdminEmail(): string {
  return (
    process.env.ADMIN_EMAIL ||
    process.env.NEXT_PUBLIC_BOOTSTRAP_ADMIN_EMAIL ||
    ''
  )
    .trim()
    .toLowerCase();
}

async function checkFirestoreAdminDoc(docId: string, idToken: string): Promise<boolean> {
  if (!docId || !firebaseConfig.projectId) return false;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(docId)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function requireAdmin(req: NextRequest): Promise<AdminAuthResult> {
  // 1. Optional server-to-server secret for trusted automation/cron scripts
  const serverSecret = process.env.ADMIN_API_SECRET?.trim();
  const providedSecret = req.headers.get('x-admin-secret')?.trim();
  if (serverSecret && providedSecret && timingSafeEquals(serverSecret, providedSecret)) {
    return {
      ok: true,
      admin: { uid: 'server-secret', email: 'server@internal' },
    };
  }

  // 2. Firebase ID token from Authorization: Bearer <token>
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Autentificare necesară.' },
        { status: 401, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }

  const apiKey = (process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey || '').trim();
  if (!apiKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Configurație Firebase incompletă pe server.' },
        { status: 500, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!lookupRes.ok) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Sesiune expirată sau invalidă.' },
          { status: 401, headers: AUTH_ERROR_HEADERS }
        ),
      };
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    const uid = user?.localId?.trim() || '';
    const email = user?.email?.trim().toLowerCase() || '';

    if (!uid || !email || user?.emailVerified !== true || user?.disabled === true) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Cont neverificat sau neautorizat.' },
          { status: 403, headers: AUTH_ERROR_HEADERS }
        ),
      };
    }

    const bootstrapEmail = getBootstrapAdminEmail();
    if (bootstrapEmail && email === bootstrapEmail) {
      return { ok: true, admin: { uid, email } };
    }

    const [byEmail, byUid] = await Promise.all([
      checkFirestoreAdminDoc(email, idToken),
      checkFirestoreAdminDoc(uid, idToken),
    ]);

    if (byEmail || byUid) {
      return { ok: true, admin: { uid, email } };
    }

    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Acces interzis. Necesită rol de administrator.' },
        { status: 403, headers: AUTH_ERROR_HEADERS }
      ),
    };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Nu am putut verifica sesiunea de administrator.' },
        { status: 503, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }
}

export async function requireVerifiedUser(req: NextRequest): Promise<UserAuthResult> {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Autentifică-te pentru a efectua această acțiune.' },
        { status: 401, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }

  const apiKey = (process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey || '').trim();
  if (!apiKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Configurație Firebase incompletă pe server.' },
        { status: 500, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!lookupRes.ok) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Sesiune expirată sau invalidă. Autentifică-te din nou.' },
          { status: 401, headers: AUTH_ERROR_HEADERS }
        ),
      };
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        displayName?: string;
        photoUrl?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };
    const u = data.users?.[0];
    const uid = u?.localId?.trim() || '';
    const email = u?.email?.trim().toLowerCase() || '';

    if (!uid || !email || u?.emailVerified !== true || u?.disabled === true) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Cont neverificat sau dezactivat.' },
          { status: 403, headers: AUTH_ERROR_HEADERS }
        ),
      };
    }

    const fallbackName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Cititor Dolj24';
    const displayName = (u?.displayName?.trim() || fallbackName).slice(0, 60);
    const photoUrl = typeof u?.photoUrl === 'string' ? u.photoUrl.trim().slice(0, 500) : '';

    const bootstrapEmail = getBootstrapAdminEmail();
    let isAdmin = Boolean(bootstrapEmail && email === bootstrapEmail);
    if (!isAdmin) {
      const [byEmail, byUid] = await Promise.all([
        checkFirestoreAdminDoc(email, idToken),
        checkFirestoreAdminDoc(uid, idToken),
      ]);
      isAdmin = byEmail || byUid;
    }

    return {
      ok: true,
      user: { uid, email, displayName, photoUrl, isAdmin },
    };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Nu am putut verifica sesiunea utilizatorului.' },
        { status: 503, headers: AUTH_ERROR_HEADERS }
      ),
    };
  }
}

export async function tryGetVerifiedUser(req: NextRequest): Promise<VerifiedUser | null> {
  const authHeader = req.headers.get('authorization') || '';
  if (!/^Bearer\s+.+/i.test(authHeader)) return null;
  const res = await requireVerifiedUser(req);
  return res.ok ? res.user : null;
}
