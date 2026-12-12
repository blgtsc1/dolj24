import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface GeoInfo {
  country: string;
  countryCode: string;
  region: string;
  city: string;
  isp: string;
  cachedAt: number;
}

export interface RecentVisitRecord {
  id: string;
  timestamp: string;
  timeHHMM: string;
  ip: string;
  path: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  isp: string;
  device: 'Mobil' | 'Desktop' | 'Tabletă';
  os: string;
  browser: string;
  source: string;
  referrer: string;
}

interface DailyBucket {
  date: string;
  pageViews: number;
  uniqueIps: Set<string>;
  articleViews: Record<string, number>;
  cities: Record<string, number>;
  regions: Record<string, number>;
  countries: Record<string, number>;
  sources: Record<string, number>;
  devices: Record<string, number>;
  browsers: Record<string, number>;
  pages: Record<string, number>;
}

interface PersistedBucket {
  date: string;
  pageViews: number;
  uniqueIps: string[];
  articleViews: Record<string, number>;
  cities: Record<string, number>;
  regions: Record<string, number>;
  countries: Record<string, number>;
  sources: Record<string, number>;
  devices: Record<string, number>;
  browsers: Record<string, number>;
  pages: Record<string, number>;
}

interface PersistedAnalyticsV2 {
  version: 2;
  buckets: Record<string, PersistedBucket>;
  totalArticleViews: Record<string, number>;
  recentVisits: RecentVisitRecord[];
}

interface AnalyticsState {
  buckets: Map<string, DailyBucket>;
  totalArticleViews: Record<string, number>;
  recentVisits: RecentVisitRecord[];
  activeIps: Map<string, number>;
  recentHits: Map<string, number>;
  geoCache: Map<string, GeoInfo>;
  geoInFlight: Set<string>;
  loaded: boolean;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'analytics-real.json');
const GEO_CACHE_FILE = path.join(process.cwd(), 'data', 'ip-geo-cache.json');
const GEO_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ONLINE_WINDOW_MS = 5 * 60 * 1000;

const globalForAnalytics = globalThis as unknown as { __doljAnalyticsV2?: AnalyticsState };

function getTodayKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatRoTime(date = new Date()): string {
  return new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function normalizeIp(raw: string): string {
  let ip = String(raw || '').split(',')[0].trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip || '0.0.0.0';
}

function isPrivateIp(ip: string): boolean {
  return (
    !ip ||
    ip === '0.0.0.0' ||
    ip === '127.0.0.1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip) ||
    ip.startsWith('fc') ||
    ip.startsWith('fd') ||
    ip.startsWith('fe80')
  );
}

const BOT_PATTERN =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|meta-externalagent|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|lighthouse|pagespeed|headless|puppeteer|playwright|selenium|curl|wget|python|go-http-client|axios|node-fetch|postman|insomnia|uptimerobot|pingdom|datadog|semrush|ahrefs|mj12bot|dotbot|bytespider|gptbot|claudebot|anthropic|petalbot|yandex|baiduspider|duckduckbot|applebot|amazonbot|screaming\s*frog|googlebot|bingbot|sogou|exabot|ia_archiver/i;

export function isBotUserAgent(ua: string): boolean {
  if (!ua || ua.trim().length < 10) return true;
  return BOT_PATTERN.test(ua);
}

function parseUserAgent(ua: string): {
  device: 'Mobil' | 'Desktop' | 'Tabletă';
  os: string;
  browser: string;
} {
  const s = ua || '';
  let device: 'Mobil' | 'Desktop' | 'Tabletă' = 'Desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(s)) {
    device = 'Tabletă';
  } else if (/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i.test(s)) {
    device = 'Mobil';
  }

  let os = 'Alt OS';
  if (/windows nt/i.test(s)) os = 'Windows';
  else if (/android/i.test(s)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(s)) os = 'iOS';
  else if (/mac os x|macintosh/i.test(s)) os = 'macOS';
  else if (/linux/i.test(s)) os = 'Linux';

  let browser = 'Alt browser';
  if (/edg\//i.test(s)) browser = 'Edge';
  else if (/opr\/|opera/i.test(s)) browser = 'Opera';
  else if (/samsungbrowser/i.test(s)) browser = 'Samsung Internet';
  else if (/fban|fbav|fb_iab/i.test(s)) browser = 'Facebook App';
  else if (/instagram/i.test(s)) browser = 'Instagram App';
  else if (/firefox|fxios/i.test(s)) browser = 'Firefox';
  else if (/chrome|crios/i.test(s)) browser = 'Chrome';
  else if (/safari/i.test(s)) browser = 'Safari';

  return { device, os, browser };
}

function parseSource(referrer: string): string {
  const ref = String(referrer || '').trim();
  if (!ref) return 'Direct';
  try {
    const u = new URL(ref);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === 'dolj24.com' || host.endsWith('.dolj24.com')) return 'Direct';
    if (host.includes('facebook.com') || host.includes('fb.com') || host === 'm.facebook.com' || host === 'l.facebook.com' || host === 'lm.facebook.com') {
      return 'Facebook';
    }
    if (host.includes('google.')) return 'Google';
    if (host.includes('bing.com')) return 'Bing';
    if (host.includes('whatsapp.com') || host.includes('wa.me')) return 'WhatsApp';
    if (host.includes('instagram.com')) return 'Instagram';
    if (host.includes('tiktok.com')) return 'TikTok';
    if (host.includes('t.me') || host.includes('telegram')) return 'Telegram';
    if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('yahoo.com')) return 'Yahoo';
    return host;
  } catch {
    return 'Direct';
  }
}

function inc(map: Record<string, number>, key: string): void {
  if (!key) return;
  map[key] = (map[key] || 0) + 1;
}

function emptyBucket(date: string): DailyBucket {
  return {
    date,
    pageViews: 0,
    uniqueIps: new Set<string>(),
    articleViews: {},
    cities: {},
    regions: {},
    countries: {},
    sources: {},
    devices: {},
    browsers: {},
    pages: {},
  };
}

function loadGeoCache(store: AnalyticsState): void {
  try {
    if (!fs.existsSync(GEO_CACHE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(GEO_CACHE_FILE, 'utf8')) as Record<string, GeoInfo>;
    const now = Date.now();
    for (const [ip, info] of Object.entries(raw || {})) {
      if (info && typeof info.cachedAt === 'number' && now - info.cachedAt < GEO_TTL_MS) {
        store.geoCache.set(ip, info);
      }
    }
  } catch {}
}

function saveGeoCache(store: AnalyticsState): void {
  try {
    fs.mkdirSync(path.dirname(GEO_CACHE_FILE), { recursive: true });
    const entries = Array.from(store.geoCache.entries()).slice(-5000);
    const obj: Record<string, GeoInfo> = {};
    for (const [k, v] of entries) obj[k] = v;
    const tmp = `${GEO_CACHE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
    fs.renameSync(tmp, GEO_CACHE_FILE);
  } catch {}
}

function loadFromDisk(store: AnalyticsState): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as any;

    if (parsed?.totalArticleViews && typeof parsed.totalArticleViews === 'object') {
      store.totalArticleViews = { ...parsed.totalArticleViews };
    }

    if (parsed?.version === 2 && parsed.buckets && typeof parsed.buckets === 'object') {
      for (const [dateKey, b] of Object.entries<any>(parsed.buckets)) {
        if (!b || typeof b.pageViews !== 'number') continue;
        store.buckets.set(dateKey, {
          date: dateKey,
          pageViews: b.pageViews,
          uniqueIps: new Set(Array.isArray(b.uniqueIps) ? b.uniqueIps : []),
          articleViews: b.articleViews && typeof b.articleViews === 'object' ? { ...b.articleViews } : {},
          cities: b.cities && typeof b.cities === 'object' ? { ...b.cities } : {},
          regions: b.regions && typeof b.regions === 'object' ? { ...b.regions } : {},
          countries: b.countries && typeof b.countries === 'object' ? { ...b.countries } : {},
          sources: b.sources && typeof b.sources === 'object' ? { ...b.sources } : {},
          devices: b.devices && typeof b.devices === 'object' ? { ...b.devices } : {},
          browsers: b.browsers && typeof b.browsers === 'object' ? { ...b.browsers } : {},
          pages: b.pages && typeof b.pages === 'object' ? { ...b.pages } : {},
        });
      }
      if (Array.isArray(parsed.recentVisits)) {
        store.recentVisits = parsed.recentVisits.slice(0, 150);
        const now = Date.now();
        for (const v of store.recentVisits) {
          const ts = new Date(v.timestamp).getTime();
          if (!Number.isNaN(ts) && now - ts <= ONLINE_WINDOW_MS) {
            store.activeIps.set(v.ip, Math.max(store.activeIps.get(v.ip) || 0, ts));
          }
        }
      }
    }
  } catch {}
}

function saveToDisk(store: AnalyticsState): void {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const sortedDates = Array.from(store.buckets.keys()).sort().slice(-90);
    const persistedBuckets: Record<string, PersistedBucket> = {};
    for (const key of sortedDates) {
      const b = store.buckets.get(key);
      if (!b) continue;
      persistedBuckets[key] = {
        date: b.date,
        pageViews: b.pageViews,
        uniqueIps: Array.from(b.uniqueIps),
        articleViews: b.articleViews,
        cities: b.cities,
        regions: b.regions,
        countries: b.countries,
        sources: b.sources,
        devices: b.devices,
        browsers: b.browsers,
        pages: b.pages,
      };
    }

    const payload: PersistedAnalyticsV2 = {
      version: 2,
      buckets: persistedBuckets,
      totalArticleViews: store.totalArticleViews,
      recentVisits: store.recentVisits.slice(0, 150),
    };

    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch {}
}

function getStore(): AnalyticsState {
  if (!globalForAnalytics.__doljAnalyticsV2) {
    globalForAnalytics.__doljAnalyticsV2 = {
      buckets: new Map<string, DailyBucket>(),
      totalArticleViews: {},
      recentVisits: [],
      activeIps: new Map<string, number>(),
      recentHits: new Map<string, number>(),
      geoCache: new Map<string, GeoInfo>(),
      geoInFlight: new Set<string>(),
      loaded: false,
    };
  }
  const store = globalForAnalytics.__doljAnalyticsV2;
  if (!store.loaded) {
    loadGeoCache(store);
    loadFromDisk(store);
    store.loaded = true;
  }
  return store;
}

async function lookupGeoRemote(ip: string): Promise<GeoInfo | null> {
  if (isPrivateIp(ip)) {
    return {
      country: 'Local',
      countryCode: 'LO',
      region: 'Rețea locală',
      city: 'Localhost',
      isp: 'Local',
      cachedAt: Date.now(),
    };
  }

  // 1. ip-api.com (rapid și precis pe județe/orașe din România)
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city,isp`,
      { signal: AbortSignal.timeout(3000), cache: 'no-store' }
    );
    if (res.ok) {
      const d = (await res.json()) as any;
      if (d?.status === 'success') {
        return {
          country: String(d.country || 'Necunoscut'),
          countryCode: String(d.countryCode || 'XX').toUpperCase(),
          region: String(d.regionName || ''),
          city: String(d.city || ''),
          isp: String(d.isp || ''),
          cachedAt: Date.now(),
        };
      }
    }
  } catch {}

  // 2. Fallback: ipwho.is
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    if (res.ok) {
      const d = (await res.json()) as any;
      if (d?.success !== false && d?.country) {
        return {
          country: String(d.country || 'Necunoscut'),
          countryCode: String(d.country_code || 'XX').toUpperCase(),
          region: String(d.region || ''),
          city: String(d.city || ''),
          isp: String(d.connection?.isp || d.connection?.org || ''),
          cachedAt: Date.now(),
        };
      }
    }
  } catch {}

  return null;
}

function enrichGeoAsync(store: AnalyticsState, ip: string, dateKey: string): void {
  if (store.geoCache.has(ip) || store.geoInFlight.has(ip)) return;
  store.geoInFlight.add(ip);

  lookupGeoRemote(ip)
    .then((geo) => {
      if (!geo) return;
      store.geoCache.set(ip, geo);
      saveGeoCache(store);

      const cityLabel = geo.city
        ? geo.region && geo.region !== geo.city
          ? `${geo.city}, ${geo.region}`
          : `${geo.city}, ${geo.countryCode}`
        : geo.region || geo.country;
      const regionLabel = geo.region ? `${geo.region}, ${geo.countryCode}` : geo.country;
      const countryLabel = `${geo.country} (${geo.countryCode})`;

      let updatedAny = false;
      for (const v of store.recentVisits) {
        if (v.ip === ip && (!v.country || v.country === 'Se detectează...')) {
          v.country = geo.country;
          v.countryCode = geo.countryCode;
          v.region = geo.region;
          v.city = geo.city;
          v.isp = geo.isp;
          updatedAny = true;
        }
      }

      const bucket = store.buckets.get(dateKey);
      if (bucket) {
        inc(bucket.cities, cityLabel);
        inc(bucket.regions, regionLabel);
        inc(bucket.countries, countryLabel);
        updatedAny = true;
      }

      if (updatedAny) {
        saveToDisk(store);
      }
    })
    .catch(() => {})
    .finally(() => {
      store.geoInFlight.delete(ip);
    });
}

export function trackVisit(params: {
  ip: string;
  userAgent: string;
  path: string;
  articleSlug?: string;
  referrer?: string;
}): { counted: boolean; reason?: string; views?: number } {
  const cleanPath = (params.path || '/').split('?')[0].slice(0, 200) || '/';
  if (
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/api') ||
    cleanPath.startsWith('/login') ||
    cleanPath.startsWith('/_next') ||
    cleanPath.endsWith('.xml') ||
    cleanPath.endsWith('.txt') ||
    cleanPath.endsWith('.ico')
  ) {
    return { counted: false, reason: 'excluded_path' };
  }

  if (isBotUserAgent(params.userAgent)) {
    return { counted: false, reason: 'bot' };
  }

  const ip = normalizeIp(params.ip);
  const store = getStore();
  const now = Date.now();
  const dateKey = getTodayKey();

  // Actualizează mereu prezența "Online acum"
  store.activeIps.set(ip, now);

  const pathMatch = cleanPath.match(/^\/articol\/([a-z0-9-]+)/i);
  const slug = (params.articleSlug?.trim() || pathMatch?.[1] || '').toLowerCase();

  // Cooldown 15 secunde pe același IP + aceeași pagină (evită dublarea la re-render/F5 rapid)
  const hitKey = `${ip}:${slug || cleanPath}`;
  const lastHit = store.recentHits.get(hitKey) || 0;
  if (now - lastHit < 15_000) {
    return {
      counted: false,
      reason: 'cooldown',
      views: slug ? store.totalArticleViews[slug] || 0 : undefined,
    };
  }
  store.recentHits.set(hitKey, now);
  if (store.recentHits.size > 5000) {
    const cutoff = now - 60_000;
    for (const [k, ts] of store.recentHits.entries()) {
      if (ts < cutoff) store.recentHits.delete(k);
    }
  }

  let bucket = store.buckets.get(dateKey);
  if (!bucket) {
    bucket = emptyBucket(dateKey);
    store.buckets.set(dateKey, bucket);
  }

  const { device, os, browser } = parseUserAgent(params.userAgent);
  const source = parseSource(params.referrer || '');

  bucket.pageViews += 1;
  bucket.uniqueIps.add(ip);
  inc(bucket.sources, source);
  inc(bucket.devices, device);
  inc(bucket.browsers, browser);
  inc(bucket.pages, cleanPath);

  const cachedGeo = store.geoCache.get(ip);
  if (cachedGeo) {
    const cityLabel = cachedGeo.city
      ? cachedGeo.region && cachedGeo.region !== cachedGeo.city
        ? `${cachedGeo.city}, ${cachedGeo.region}`
        : `${cachedGeo.city}, ${cachedGeo.countryCode}`
      : cachedGeo.region || cachedGeo.country;
    const regionLabel = cachedGeo.region
      ? `${cachedGeo.region}, ${cachedGeo.countryCode}`
      : cachedGeo.country;
    const countryLabel = `${cachedGeo.country} (${cachedGeo.countryCode})`;
    inc(bucket.cities, cityLabel);
    inc(bucket.regions, regionLabel);
    inc(bucket.countries, countryLabel);
  } else {
    enrichGeoAsync(store, ip, dateKey);
  }

  let articleTotal: number | undefined;
  if (slug && /^[a-z0-9-]+$/.test(slug)) {
    bucket.articleViews[slug] = (bucket.articleViews[slug] || 0) + 1;
    store.totalArticleViews[slug] = (store.totalArticleViews[slug] || 0) + 1;
    articleTotal = store.totalArticleViews[slug];
  }

  const visit: RecentVisitRecord = {
    id: `${now.toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    timestamp: new Date(now).toISOString(),
    timeHHMM: formatRoTime(new Date(now)),
    ip,
    path: cleanPath,
    country: cachedGeo?.country || 'Se detectează...',
    countryCode: cachedGeo?.countryCode || '',
    region: cachedGeo?.region || '',
    city: cachedGeo?.city || '',
    isp: cachedGeo?.isp || '',
    device,
    os,
    browser,
    source,
    referrer: String(params.referrer || '').slice(0, 200),
  };

  store.recentVisits.unshift(visit);
  if (store.recentVisits.length > 150) {
    store.recentVisits = store.recentVisits.slice(0, 150);
  }

  saveToDisk(store);
  return { counted: true, views: articleTotal };
}

export function getOnlineCount(): number {
  const store = getStore();
  const cutoff = Date.now() - ONLINE_WINDOW_MS;
  for (const [ip, ts] of store.activeIps.entries()) {
    if (ts < cutoff) store.activeIps.delete(ip);
  }
  return store.activeIps.size;
}

export function getArticleViewCount(slug: string): number {
  const store = getStore();
  const clean = (slug || '').trim().toLowerCase();
  return store.totalArticleViews[clean] || 0;
}

export function getAllArticleViewCounts(): Record<string, number> {
  const store = getStore();
  return { ...store.totalArticleViews };
}

export function resetAnalyticsData(): void {
  const store = getStore();
  store.buckets.clear();
  store.recentVisits = [];
  store.activeIps.clear();
  store.recentHits.clear();
  saveToDisk(store);
}

function topEntries(
  merged: Record<string, number>,
  limit = 10
): Array<{ name: string; count: number }> {
  return Object.entries(merged)
    .filter(([k, v]) => k && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export interface StatsSummaryResponse {
  note: string;
  onlineNow: number;
  today: { pageViews: number; uniqueVisitorsApprox: number };
  last7Days: { pageViews: number; uniqueVisitorsApprox: number };
  last30Days: { pageViews: number; uniqueVisitorsApprox: number };
  dailySeries: Array<{
    date: string;
    label: string;
    pageViews: number;
    uniqueVisitorsApprox: number;
  }>;
  topArticleToday: { slug: string; views: number } | null;
  articleViewsToday: Record<string, number>;
  articleViewsTotal: Record<string, number>;
  detailed: {
    topCities: Array<{ name: string; count: number }>;
    topRegions: Array<{ name: string; count: number }>;
    topCountries: Array<{ name: string; count: number }>;
    topSources: Array<{ name: string; count: number }>;
    devices: Array<{ name: string; count: number }>;
    browsers: Array<{ name: string; count: number }>;
    topPagesToday: Array<{ name: string; count: number }>;
    recentVisits: RecentVisitRecord[];
  };
}

export function getPublicVisitsSummary(): {
  onlineNow: number;
  todayPageViews: number;
  todayUniqueIps: number;
  last7DaysPageViews: number;
} {
  const store = getStore();
  const todayKey = getTodayKey();
  const todayBucket = store.buckets.get(todayKey);

  let last7Views = 0;
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const k = getTodayKey(new Date(now.getTime() - i * 86400 * 1000));
    last7Views += store.buckets.get(k)?.pageViews ?? 0;
  }

  return {
    onlineNow: getOnlineCount(),
    todayPageViews: todayBucket?.pageViews ?? 0,
    todayUniqueIps: todayBucket?.uniqueIps.size ?? 0,
    last7DaysPageViews: last7Views,
  };
}

export function getAnalyticsSummary(): StatsSummaryResponse {
  const store = getStore();
  const todayKey = getTodayKey();

  const last30Keys: string[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    last30Keys.push(getTodayKey(new Date(now.getTime() - i * 86400 * 1000)));
  }
  const uniqueDates = Array.from(new Set(last30Keys)).sort();
  const last7 = uniqueDates.slice(-7);

  const todayBucket = store.buckets.get(todayKey);
  const today = {
    pageViews: todayBucket?.pageViews ?? 0,
    uniqueVisitorsApprox: todayBucket?.uniqueIps.size ?? 0,
  };

  const sumRange = (keys: string[]) => {
    let pageViews = 0;
    const ipUnion = new Set<string>();
    for (const k of keys) {
      const b = store.buckets.get(k);
      if (!b) continue;
      pageViews += b.pageViews;
      for (const ip of b.uniqueIps) ipUnion.add(ip);
    }
    return { pageViews, uniqueVisitorsApprox: ipUnion.size };
  };

  const mergeField = (
    keys: string[],
    field: 'cities' | 'regions' | 'countries' | 'sources' | 'devices' | 'browsers'
  ) => {
    const out: Record<string, number> = {};
    for (const k of keys) {
      const b = store.buckets.get(k);
      if (!b) continue;
      for (const [name, cnt] of Object.entries(b[field] || {})) {
        out[name] = (out[name] || 0) + cnt;
      }
    }
    return out;
  };

  const dailySeries = uniqueDates.map((k) => {
    const b = store.buckets.get(k);
    const [, mm, dd] = k.split('-');
    return {
      date: k,
      label: `${dd}.${mm}`,
      pageViews: b?.pageViews ?? 0,
      uniqueVisitorsApprox: b?.uniqueIps.size ?? 0,
    };
  });

  const articleViewsToday = todayBucket?.articleViews ?? {};
  let topArticleToday: { slug: string; views: number } | null = null;
  for (const [slug, views] of Object.entries(articleViewsToday)) {
    if (!topArticleToday || views > topArticleToday.views) {
      topArticleToday = { slug, views };
    }
  }

  return {
    note: 'Statistici reale pe bază de IP-uri unice reale, geolocalizare (oraș/județ/țară/ISP) și filtru anti-boți.',
    onlineNow: getOnlineCount(),
    today,
    last7Days: sumRange(last7),
    last30Days: sumRange(uniqueDates),
    dailySeries,
    topArticleToday,
    articleViewsToday,
    articleViewsTotal: { ...store.totalArticleViews },
    detailed: {
      topCities: topEntries(mergeField(uniqueDates, 'cities'), 10),
      topRegions: topEntries(mergeField(uniqueDates, 'regions'), 10),
      topCountries: topEntries(mergeField(uniqueDates, 'countries'), 8),
      topSources: topEntries(mergeField(uniqueDates, 'sources'), 8),
      devices: topEntries(mergeField(uniqueDates, 'devices'), 5),
      browsers: topEntries(mergeField(uniqueDates, 'browsers'), 8),
      topPagesToday: topEntries(todayBucket?.pages || {}, 10),
      recentVisits: store.recentVisits.slice(0, 60),
    },
  };
}
