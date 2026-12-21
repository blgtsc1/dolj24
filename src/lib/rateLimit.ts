import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

const globalLimiterKey = '__dolj24RateLimiterStore';

function getStore(): Map<string, number[]> {
  const g = globalThis as unknown as Record<string, Map<string, number[]> | undefined>;
  if (!g[globalLimiterKey]) {
    g[globalLimiterKey] = new Map<string, number[]>();
  }
  return g[globalLimiterKey]!;
}

/**
 * Extracts a privacy-preserving hashed client key (no raw IP stored) from request headers.
 * Uses the right-most proxy hop if behind Nginx or x-real-ip set by Nginx.
 */
export function getClientRateKey(req: NextRequest, scope: string): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const parts = forwarded
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const ip = realIp || parts[parts.length - 1] || 'unknown';
  const ua = (req.headers.get('user-agent') || '').slice(0, 80);
  const hash = crypto
    .createHash('sha256')
    .update(`${scope}:${ip}:${ua}`)
    .digest('hex')
    .slice(0, 20);
  return `${scope}:${hash}`;
}

export function checkRateLimit(
  req: NextRequest,
  scope: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const store = getStore();
  const key = getClientRateKey(req, scope);
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (store.get(key) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= maxRequests) {
    store.set(key, timestamps);
    return false;
  }

  timestamps.push(now);
  store.set(key, timestamps);

  if (store.size > 3000) {
    for (const [k, list] of store.entries()) {
      if (list.every((ts) => ts <= cutoff)) {
        store.delete(k);
      }
    }
  }
  return true;
}
