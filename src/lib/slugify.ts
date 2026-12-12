export const BOOTSTRAPPED_ADMIN_EMAIL = (
  process.env.NEXT_PUBLIC_BOOTSTRAP_ADMIN_EMAIL || ''
)
  .trim()
  .toLowerCase();

const DIACRITIC_MAP: Record<string, string> = {
  ă: 'a',
  Ă: 'a',
  â: 'a',
  Â: 'a',
  î: 'i',
  Î: 'i',
  ș: 's',
  Ș: 's',
  ş: 's',
  Ş: 's',
  ț: 't',
  Ț: 't',
  ţ: 't',
  Ţ: 't',
};

export function slugifyRo(input: string): string {
  const replaced = input
    .split('')
    .map((ch) => DIACRITIC_MAP[ch] ?? ch)
    .join('');

  return replaced
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 140);
}

export function getSiteUrl(overrideBaseUrl?: string): string {
  const candidate = (overrideBaseUrl || '').trim();
  if (candidate && /^https?:\/\/[^/\s]+/i.test(candidate)) {
    return candidate.replace(/\/+$/, '');
  }
  const raw = process.env.APP_URL || 'https://dolj24.com';
  return raw.replace(/\/+$/, '');
}

export function buildCanonicalUrl(pathname: string, overrideBaseUrl?: string): string {
  const base = getSiteUrl(overrideBaseUrl);
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const withoutTrailing = cleanPath === '/' ? '' : cleanPath.replace(/\/+$/, '');
  return `${base}${withoutTrailing}`;
}

export function buildSeoTitle(title: string, siteName = 'Dolj24'): string {
  const suffix = ` | ${siteName}`;
  const maxBase = Math.max(20, 60 - suffix.length);
  const trimmed = title.trim();
  if (trimmed.length + suffix.length <= 60) {
    return `${trimmed}${suffix}`;
  }
  const shortened = trimmed.slice(0, maxBase - 1).replace(/\s+\S*$/, '').trim();
  return `${shortened}…${suffix}`;
}

export function buildMetaDescription(
  metaDescription: string | undefined,
  excerpt: string,
  fallback = 'Ultimele știri din Craiova și județul Dolj, actualizate zilnic de redacția Dolj24.'
): string {
  const source = (metaDescription?.trim() || excerpt?.trim() || fallback)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (source.length >= 150 && source.length <= 160) {
    return source;
  }
  if (source.length > 160) {
    return `${source.slice(0, 157).replace(/\s+\S*$/, '').trim()}...`;
  }
  const padded = `${source} Citește detalii, context local și informații verificate pe Dolj24.`;
  if (padded.length <= 160) return padded;
  return `${padded.slice(0, 157).replace(/\s+\S*$/, '').trim()}...`;
}

export function estimateReadingTimeMinutes(text: string): number {
  const plain = text.replace(/<[^>]+>/g, ' ').trim();
  const words = plain ? plain.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRoDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRoDateTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Bucharest',
  }).format(d);
}

const PROFANITY_LIST = [
  'pula',
  'pizda',
  'muie',
  'fut',
  'futu',
  'curva',
  'cacat',
  'idiot',
  'prost',
  'boule',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
];

export function containsProfanity(text: string): boolean {
  const normalized = slugifyRo(text).replace(/-/g, ' ');
  return PROFANITY_LIST.some((word) => {
    const re = new RegExp(`\\b${word}[a-z]*\\b`, 'i');
    return re.test(normalized);
  });
}

export function sanitizeHtmlBody(html: string): string {
  // Strip dangerous executable tags, event handlers, and scriptable URI schemes while preserving editorial HTML
  return html
    .replace(/<(script|iframe|object|embed|svg|math|style|form|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|svg|math|style|form|meta|link|base|template)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+srcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action|formaction)\s*=\s*(["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '$1=$2#blocked:')
    .replace(/javascript:/gi, '');
}

export const slugifyRomanian = slugifyRo;
export const getCanonicalBaseUrl = getSiteUrl;
export const estimateReadingMinutes = estimateReadingTimeMinutes;
export const formatRomanianDate = formatRoDate;
export const sanitizeEditorialHtml = sanitizeHtmlBody;
