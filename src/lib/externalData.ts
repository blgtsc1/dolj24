import {
  buildDemoBnrHistory,
  buildDemoGoldHistory,
  type BnrHistoryRow,
  type GoldHistoryRow,
  type LeagueStandingRow,
  mockSportsService,
  type SportMatch,
} from '@/src/data/mock';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { isFirebaseConfigured } from './firebaseConfig';
import { getCraiovaMatchCenter } from './craiovaMatchCenter';

const WEATHER_TTL_MS = 15 * 60 * 1000; // 15 minutes
const GOLD_TTL_MS = 15 * 60 * 1000; // 15 minutes
const BNR_TTL_MS = 60 * 60 * 1000; // 1 hour
const GRAMS_PER_TROY_OZ = 31.1034768;

function formatBucharestHHMM(date = new Date()): string {
  return new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Europe/Bucharest',
  }).format(date);
}

function getRomanianDayName(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  const raw = new Intl.DateTimeFormat('ro-RO', {
    weekday: 'long',
    timeZone: 'Europe/Bucharest',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function describeWeatherCode(code: number): {
  label: string;
  icon: 'sun' | 'partly-cloudy' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
} {
  if (code === 0) return { label: 'Senin', icon: 'sun' };
  if (code === 1 || code === 2) return { label: 'Parțial noros', icon: 'partly-cloudy' };
  if (code === 3) return { label: 'Înnorat', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Ceață', icon: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Ploaie', icon: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Ninsoare', icon: 'snow' };
  }
  if (code >= 95) return { label: 'Furtună', icon: 'storm' };
  return { label: 'Variabil', icon: 'partly-cloudy' };
}

export interface WeatherForecastDay {
  date: string;
  dayName: string;
  tempMin: number;
  tempMax: number;
  weatherCode: number;
  condition: string;
  icon: 'sun' | 'partly-cloudy' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
  precipitationChance: number;
  windMaxKmh: number;
}

export interface WeatherPayload {
  location: string;
  latitude: number;
  longitude: number;
  current: {
    tempC: number;
    windKmh: number;
    humidityPct: number;
    weatherCode: number;
    condition: string;
    icon: 'sun' | 'partly-cloudy' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
  };
  forecast: WeatherForecastDay[];
  weeklySummary: string;
  updatedAtIso: string;
  updatedAtHHMM: string;
  isFallback: boolean;
}

export interface BnrRateItem {
  code: 'EUR' | 'USD' | 'GBP' | 'CHF' | 'HUF' | 'PLN';
  label: string;
  multiplier: number;
  rate: number;
  delta: number;
  direction: 'up' | 'down' | 'flat';
}

export interface BnrPayload {
  publishingDate: string;
  rates: BnrRateItem[];
  history30d: BnrHistoryRow[];
  updatedAtIso: string;
  updatedAtHHMM: string;
  isFallback: boolean;
}

export interface GoldPayload {
  ounceUsd: number;
  usdToRon: number;
  gram24kRon: number;
  gram22kRon: number;
  gram18kRon: number;
  disclaimer: string;
  history30d: GoldHistoryRow[];
  updatedAtIso: string;
  updatedAtHHMM: string;
  isFallback: boolean;
}

export interface SportPayload {
  matches: SportMatch[];
  standings: LeagueStandingRow[];
  updatedAtHHMM: string;
}

const CURRENCY_LABELS: Record<BnrRateItem['code'], string> = {
  EUR: 'Euro',
  USD: 'Dolar SUA',
  GBP: 'Liră sterlină',
  CHF: 'Franc elvețian',
  HUF: '100 Forinți',
  PLN: 'Zlot polonez',
};

const TARGET_CURRENCIES: BnrRateItem['code'][] = ['EUR', 'USD', 'GBP', 'CHF', 'HUF', 'PLN'];

function buildFallbackWeather(): WeatherPayload {
  const now = new Date();
  const baseTemps = [
    { min: 4, max: 12, code: 1, rain: 10, wind: 14 },
    { min: 5, max: 14, code: 0, rain: 5, wind: 11 },
    { min: 3, max: 11, code: 2, rain: 20, wind: 16 },
    { min: 2, max: 9, code: 61, rain: 65, wind: 22 },
    { min: 4, max: 13, code: 1, rain: 15, wind: 13 },
  ];
  const forecast: WeatherForecastDay[] = baseTemps.map((item, idx) => {
    const d = new Date(now.getTime() + idx * 86400 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const desc = describeWeatherCode(item.code);
    return {
      date: iso,
      dayName: idx === 0 ? 'Astăzi' : getRomanianDayName(iso),
      tempMin: item.min,
      tempMax: item.max,
      weatherCode: item.code,
      condition: desc.label,
      icon: desc.icon,
      precipitationChance: item.rain,
      windMaxKmh: item.wind,
    };
  });

  return {
    location: 'Craiova, Dolj',
    latitude: 44.33,
    longitude: 23.79,
    current: {
      tempC: 11,
      windKmh: 13,
      humidityPct: 62,
      weatherCode: 1,
      condition: 'Parțial noros',
      icon: 'partly-cloudy',
    },
    forecast,
    weeklySummary:
      'Săptămâna aduce temperaturi blânde pentru Craiova și sudul județului Dolj, cu maxime între 9°C și 14°C, vânt moderat din sector vestic și un episod scurt de ploaie la mijlocul intervalului.',
    updatedAtIso: now.toISOString(),
    updatedAtHHMM: formatBucharestHHMM(now),
    isFallback: true,
  };
}

function buildFallbackBnr(): BnrPayload {
  const now = new Date();
  const rates: BnrRateItem[] = [
    { code: 'EUR', label: CURRENCY_LABELS.EUR, multiplier: 1, rate: 4.9765, delta: 0.0012, direction: 'up' },
    { code: 'USD', label: CURRENCY_LABELS.USD, multiplier: 1, rate: 4.682, delta: -0.0045, direction: 'down' },
    { code: 'GBP', label: CURRENCY_LABELS.GBP, multiplier: 1, rate: 5.941, delta: 0.0081, direction: 'up' },
    { code: 'CHF', label: CURRENCY_LABELS.CHF, multiplier: 1, rate: 5.312, delta: -0.0023, direction: 'down' },
    { code: 'HUF', label: CURRENCY_LABELS.HUF, multiplier: 100, rate: 1.2145, delta: 0.0018, direction: 'up' },
    { code: 'PLN', label: CURRENCY_LABELS.PLN, multiplier: 1, rate: 1.1582, delta: 0.0, direction: 'flat' },
  ];
  return {
    publishingDate: now.toISOString().slice(0, 10),
    rates,
    history30d: buildDemoBnrHistory(4.9765, 4.682, 5.941, 5.312),
    updatedAtIso: now.toISOString(),
    updatedAtHHMM: formatBucharestHHMM(now),
    isFallback: true,
  };
}

function buildFallbackGold(usdToRon = 4.682): GoldPayload {
  const now = new Date();
  const ounceUsd = 2648.5;
  const gram24kRon = Number(((ounceUsd * usdToRon) / GRAMS_PER_TROY_OZ).toFixed(2));
  return {
    ounceUsd,
    usdToRon,
    gram24kRon,
    gram22kRon: Number((gram24kRon * (22 / 24)).toFixed(2)),
    gram18kRon: Number((gram24kRon * (18 / 24)).toFixed(2)),
    disclaimer: 'Preț orientativ, spot, fără taxe și marje de bijutier',
    history30d: buildDemoGoldHistory(ounceUsd, usdToRon),
    updatedAtIso: now.toISOString(),
    updatedAtHHMM: formatBucharestHHMM(now),
    isFallback: true,
  };
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const weatherCache: { entry: CacheEntry<WeatherPayload> | null } = { entry: null };
const bnrCache: { entry: CacheEntry<BnrPayload> | null } = { entry: null };
const goldCache: { entry: CacheEntry<GoldPayload> | null } = { entry: null };

function generateWeeklySummary(forecast: WeatherForecastDay[]): string {
  if (!forecast.length) {
    return 'Prognoza pe 5 zile pentru Craiova este actualizată periodic din surse meteorologice oficiale.';
  }
  const minTemp = Math.min(...forecast.map((d) => d.tempMin));
  const maxTemp = Math.max(...forecast.map((d) => d.tempMax));
  const rainyDays = forecast.filter((d) => d.precipitationChance >= 45 || d.icon === 'rain' || d.icon === 'storm');
  const rainPhrase =
    rainyDays.length === 0
      ? 'fără precipitații semnificative'
      : rainyDays.length === 1
      ? `cu șanse de ploaie în special ${rainyDays[0].dayName.toLowerCase()}`
      : `cu episoade de precipitații în ${rainyDays.length} dintre zilele următoare`;

  return `În următoarele 5 zile, vremea în Craiova și județul Dolj se va menține între minime de ${minTemp}°C și maxime de ${maxTemp}°C, ${rainPhrase}.`;
}

export async function getCraiovaWeather(): Promise<WeatherPayload> {
  const now = Date.now();
  if (weatherCache.entry && now < weatherCache.entry.expiresAt) {
    return weatherCache.entry.data;
  }

  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=44.33&longitude=23.79&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&forecast_days=5&timezone=Europe%2FBucharest';
    const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
        wind_speed_10m_max?: number[];
      };
    };

    const currentCode = Math.round(json.current?.weather_code ?? 1);
    const currentDesc = describeWeatherCode(currentCode);
    const days = json.daily?.time ?? [];
    const forecast: WeatherForecastDay[] = days.slice(0, 5).map((dateStr, idx) => {
      const wCode = Math.round(json.daily?.weather_code?.[idx] ?? 1);
      const desc = describeWeatherCode(wCode);
      return {
        date: dateStr,
        dayName: idx === 0 ? 'Astăzi' : getRomanianDayName(dateStr),
        tempMin: Math.round(json.daily?.temperature_2m_min?.[idx] ?? 4),
        tempMax: Math.round(json.daily?.temperature_2m_max?.[idx] ?? 12),
        weatherCode: wCode,
        condition: desc.label,
        icon: desc.icon,
        precipitationChance: Math.round(json.daily?.precipitation_probability_max?.[idx] ?? 0),
        windMaxKmh: Math.round(json.daily?.wind_speed_10m_max?.[idx] ?? 12),
      };
    });

    const fetchedAt = new Date();
    const payload: WeatherPayload = {
      location: 'Craiova, Dolj',
      latitude: 44.33,
      longitude: 23.79,
      current: {
        tempC: Math.round(json.current?.temperature_2m ?? 11),
        windKmh: Math.round(json.current?.wind_speed_10m ?? 12),
        humidityPct: Math.round(json.current?.relative_humidity_2m ?? 60),
        weatherCode: currentCode,
        condition: currentDesc.label,
        icon: currentDesc.icon,
      },
      forecast: forecast.length ? forecast : buildFallbackWeather().forecast,
      weeklySummary: generateWeeklySummary(forecast),
      updatedAtIso: fetchedAt.toISOString(),
      updatedAtHHMM: formatBucharestHHMM(fetchedAt),
      isFallback: false,
    };

    weatherCache.entry = { data: payload, expiresAt: now + WEATHER_TTL_MS };
    return payload;
  } catch {
    if (weatherCache.entry) {
      return { ...weatherCache.entry.data, isFallback: true };
    }
    const fallback = buildFallbackWeather();
    weatherCache.entry = { data: fallback, expiresAt: now + 60 * 1000 };
    return fallback;
  }
}

const snapshotCacheGlobal = globalThis as unknown as {
  __dolj24SnapshotsCache?: Record<string, { data: unknown[]; expiresAt: number }>;
};
const snapshotsCache =
  snapshotCacheGlobal.__dolj24SnapshotsCache ??
  (snapshotCacheGlobal.__dolj24SnapshotsCache = {});

async function fetchFirestoreSnapshots<T>(type: 'bnr' | 'gold'): Promise<T[]> {
  if (!isFirebaseConfigured) {
    return [];
  }
  const now = Date.now();
  const cached = snapshotsCache[type];
  if (cached && cached.expiresAt > now) {
    return cached.data as T[];
  }
  try {
    const q = query(
      collection(db, 'snapshots'),
      where('type', '==', type),
      orderBy('date', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const result = snap.empty
      ? []
      : snap.docs.map((d) => {
          const raw = d.data() as { date: string; data: Record<string, number> };
          return { date: raw.date, ...raw.data } as unknown as T;
        });
    snapshotsCache[type] = { data: result, expiresAt: now + 6 * 60 * 60 * 1000 };
    return result;
  } catch {
    if (cached) return cached.data as T[];
    snapshotsCache[type] = { data: [], expiresAt: now + 5 * 60 * 1000 };
    return [];
  }
}

function parseBnrXml(xml: string): {
  publishingDate: string;
  ratesMap: Record<string, { rate: number; multiplier: number }>;
} {
  const dateMatch = xml.match(/<Cube\s+date="([^"]+)"/i) || xml.match(/<PublishingDate>([^<]+)<\/PublishingDate>/i);
  const publishingDate = dateMatch?.[1] ?? new Date().toISOString().slice(0, 10);
  const ratesMap: Record<string, { rate: number; multiplier: number }> = {};

  const rateRegex = /<Rate\s+currency="([A-Z]{3})"(?:\s+multiplier="(\d+)")?>([0-9.]+)<\/Rate>/gi;
  let match: RegExpExecArray | null;
  while ((match = rateRegex.exec(xml)) !== null) {
    const code = match[1];
    const multiplier = match[2] ? parseInt(match[2], 10) : 1;
    const rate = parseFloat(match[3]);
    if (!Number.isNaN(rate)) {
      ratesMap[code] = { rate, multiplier };
    }
  }
  return { publishingDate, ratesMap };
}

export async function getBnrRates(): Promise<BnrPayload> {
  const now = Date.now();
  if (bnrCache.entry && now < bnrCache.entry.expiresAt) {
    return bnrCache.entry.data;
  }

  try {
    const res = await fetch('https://www.bnr.ro/nbrfxrates.xml', {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
      headers: { Accept: 'application/xml,text/xml' },
    });
    if (!res.ok) throw new Error(`BNR HTTP ${res.status}`);
    const xml = await res.text();
    const { publishingDate, ratesMap } = parseBnrXml(xml);

    if (!ratesMap.EUR || !ratesMap.USD) {
      throw new Error('Date BNR incomplete');
    }

    const fallbackRef = buildFallbackBnr();
    const previousMap = new Map(fallbackRef.rates.map((r) => [r.code, r.rate]));
    if (bnrCache.entry) {
      bnrCache.entry.data.rates.forEach((r) => previousMap.set(r.code, r.rate));
    }

    const rates: BnrRateItem[] = TARGET_CURRENCIES.map((code) => {
      const live = ratesMap[code];
      const fallbackItem = fallbackRef.rates.find((r) => r.code === code)!;
      const rate = live ? live.rate : fallbackItem.rate;
      const multiplier = live ? live.multiplier : fallbackItem.multiplier;
      const prev = previousMap.get(code) ?? rate;
      const delta = Number((rate - prev).toFixed(4));
      const direction: 'up' | 'down' | 'flat' =
        delta > 0.0001 ? 'up' : delta < -0.0001 ? 'down' : 'flat';
      return {
        code,
        label: CURRENCY_LABELS[code],
        multiplier,
        rate,
        delta,
        direction,
      };
    });

    const firestoreHistory = await fetchFirestoreSnapshots<BnrHistoryRow>('bnr');
    const seedHistory = buildDemoBnrHistory(
      ratesMap.EUR.rate,
      ratesMap.USD.rate,
      ratesMap.GBP?.rate ?? 5.94,
      ratesMap.CHF?.rate ?? 5.31
    );

    const byDate = new Map<string, BnrHistoryRow>();
    seedHistory.forEach((row) => byDate.set(row.date, row));
    firestoreHistory.forEach((row) => {
      if (row.date && typeof row.EUR === 'number') byDate.set(row.date, row);
    });
    byDate.set(publishingDate, {
      date: publishingDate,
      EUR: ratesMap.EUR.rate,
      USD: ratesMap.USD.rate,
      GBP: ratesMap.GBP?.rate ?? 5.94,
      CHF: ratesMap.CHF?.rate ?? 5.31,
    });

    const history30d = Array.from(byDate.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);

    const fetchedAt = new Date();
    const payload: BnrPayload = {
      publishingDate,
      rates,
      history30d,
      updatedAtIso: fetchedAt.toISOString(),
      updatedAtHHMM: formatBucharestHHMM(fetchedAt),
      isFallback: false,
    };

    bnrCache.entry = { data: payload, expiresAt: now + BNR_TTL_MS };
    return payload;
  } catch {
    if (bnrCache.entry) {
      return { ...bnrCache.entry.data, isFallback: true };
    }
    const fallback = buildFallbackBnr();
    bnrCache.entry = { data: fallback, expiresAt: now + 5 * 60 * 1000 };
    return fallback;
  }
}

export async function getGoldPrice(): Promise<GoldPayload> {
  const now = Date.now();
  if (goldCache.entry && now < goldCache.entry.expiresAt) {
    return goldCache.entry.data;
  }

  const bnr = await getBnrRates();
  const usdRate = bnr.rates.find((r) => r.code === 'USD')?.rate ?? 4.682;

  try {
    const res = await fetch('https://api.gold-api.com/price/XAU', {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Gold API HTTP ${res.status}`);
    const json = (await res.json()) as { price?: number };
    const ounceUsd = Number(json.price);
    if (!ounceUsd || Number.isNaN(ounceUsd) || ounceUsd < 500) {
      throw new Error('Preț aur invalid');
    }

    const gram24kRon = Number(((ounceUsd * usdRate) / GRAMS_PER_TROY_OZ).toFixed(2));
    const gram22kRon = Number((gram24kRon * (22 / 24)).toFixed(2));
    const gram18kRon = Number((gram24kRon * (18 / 24)).toFixed(2));

    const firestoreHistory = await fetchFirestoreSnapshots<GoldHistoryRow>('gold');
    const seedHistory = buildDemoGoldHistory(ounceUsd, usdRate);
    const todayKey = new Date().toISOString().slice(0, 10);

    const byDate = new Map<string, GoldHistoryRow>();
    seedHistory.forEach((row) => byDate.set(row.date, row));
    firestoreHistory.forEach((row) => {
      if (row.date && typeof row.gram24k === 'number') byDate.set(row.date, row);
    });
    byDate.set(todayKey, {
      date: todayKey,
      ounceUsd: Number(ounceUsd.toFixed(2)),
      gram24k: gram24kRon,
      gram22k: gram22kRon,
      gram18k: gram18kRon,
    });

    const history30d = Array.from(byDate.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);

    const fetchedAt = new Date();
    const payload: GoldPayload = {
      ounceUsd: Number(ounceUsd.toFixed(2)),
      usdToRon: usdRate,
      gram24kRon,
      gram22kRon,
      gram18kRon,
      disclaimer: 'Preț orientativ, spot, fără taxe și marje de bijutier',
      history30d,
      updatedAtIso: fetchedAt.toISOString(),
      updatedAtHHMM: formatBucharestHHMM(fetchedAt),
      isFallback: false,
    };

    goldCache.entry = { data: payload, expiresAt: now + GOLD_TTL_MS };
    return payload;
  } catch {
    if (goldCache.entry) {
      return { ...goldCache.entry.data, isFallback: true };
    }
    const fallback = buildFallbackGold(usdRate);
    goldCache.entry = { data: fallback, expiresAt: now + 2 * 60 * 1000 };
    return fallback;
  }
}

export interface CraiovaMatchEvent {
  minute: string;
  type: 'goal' | 'penalty' | 'yellow' | 'red' | 'other';
  label: string;
  team: string;
  isCraiova: boolean;
  text: string;
}

export interface CraiovaMatchStat {
  label: string;
  home: string;
  away: string;
}

export interface CraiovaFixtureItem {
  id: string;
  dateIso: string;
  dateLabel: string;
  timeLabel: string;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: string | null;
  awayScore: string | null;
  state: 'live' | 'upcoming' | 'finished';
  statusLabel: string;
  isHome: boolean;
  craiovaResult?: 'V' | 'E' | 'Î';
  venue?: string;
}

export interface SuperLigaScoreboardItem {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: string | null;
  awayScore: string | null;
  statusLabel: string;
  isLive: boolean;
  dateLabel: string;
}

export interface CraiovaLivePayload {
  teamName: string;
  competition: string;
  standingSummary: string;
  recordSummary: string;
  form: ('V' | 'E' | 'Î')[];
  featuredMatch: CraiovaFixtureItem;
  isLive: boolean;
  events: CraiovaMatchEvent[];
  stats: CraiovaMatchStat[];
  recentAndUpcoming: CraiovaFixtureItem[];
  liveLeagueMatches: SuperLigaScoreboardItem[];
  standings: LeagueStandingRow[];
  updatedAtIso: string;
  updatedAtHHMM: string;
  sourceLabel: string;
  isFallback: boolean;
}

const CRAIOVA_TEAM_ID = '8089';
const CRAIOVA_LIVE_TTL_MS = 60 * 1000;
const craiovaLiveCache: { entry: CacheEntry<CraiovaLivePayload> | null } = { entry: null };

interface EspnCompetitor {
  id?: string;
  homeAway?: 'home' | 'away';
  winner?: boolean;
  score?: string | { value?: number; displayValue?: string };
  team?: {
    id?: string;
    displayName?: string;
    shortDisplayName?: string;
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  name?: string;
  competitions?: Array<{
    id?: string;
    date?: string;
    venue?: { fullName?: string };
    competitors?: EspnCompetitor[];
    status?: {
      displayClock?: string;
      type?: {
        state?: 'pre' | 'in' | 'post';
        completed?: boolean;
        description?: string;
        detail?: string;
        shortDetail?: string;
      };
    };
  }>;
}

function isCraiovaTeam(teamName?: string, teamId?: string): boolean {
  if (teamId === CRAIOVA_TEAM_ID) return true;
  if (!teamName) return false;
  return /craiova/i.test(teamName);
}

function extractScoreValue(score?: string | { value?: number; displayValue?: string }): string | null {
  if (score === undefined || score === null) return null;
  if (typeof score === 'string') return score.trim() === '' ? null : score;
  if (typeof score === 'object') {
    if (score.displayValue !== undefined && score.displayValue !== '') return String(score.displayValue);
    if (score.value !== undefined) return String(score.value);
  }
  return null;
}

function formatBucharestDateShort(isoDate?: string): { dateLabel: string; timeLabel: string } {
  const date = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: '—', timeLabel: '—' };
  }
  const dateLabel = new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Europe/Bucharest',
  }).format(date);
  return { dateLabel, timeLabel };
}

function mapStatusToRomanian(
  state?: 'pre' | 'in' | 'post',
  detail?: string,
  displayClock?: string
): { state: 'live' | 'upcoming' | 'finished'; statusLabel: string } {
  if (state === 'in') {
    const cleanDetail = (detail || '').trim();
    if (/halftime|ht/i.test(cleanDetail)) return { state: 'live', statusLabel: 'PAUZĂ' };
    const clock = displayClock || cleanDetail || 'LIVE';
    return { state: 'live', statusLabel: `LIVE · ${clock}` };
  }
  if (state === 'post') {
    return { state: 'finished', statusLabel: 'Final' };
  }
  return { state: 'upcoming', statusLabel: 'Programat' };
}

function parseEspnEventToFixture(ev: EspnEvent): CraiovaFixtureItem | null {
  const comp = ev.competitions?.[0];
  if (!comp?.competitors || comp.competitors.length < 2) return null;
  const home = comp.competitors.find((c) => c.homeAway === 'home') || comp.competitors[0];
  const away = comp.competitors.find((c) => c.homeAway === 'away') || comp.competitors[1];
  const homeTeam = home.team?.displayName || 'Gazde';
  const awayTeam = away.team?.displayName || 'Oaspeți';
  const homeIsCraiova = isCraiovaTeam(homeTeam, home.id || home.team?.id);
  const awayIsCraiova = isCraiovaTeam(awayTeam, away.id || away.team?.id);
  if (!homeIsCraiova && !awayIsCraiova) return null;

  const statusInfo = mapStatusToRomanian(
    comp.status?.type?.state,
    comp.status?.type?.shortDetail || comp.status?.type?.detail,
    comp.status?.displayClock
  );
  const homeScore = statusInfo.state === 'upcoming' ? null : extractScoreValue(home.score);
  const awayScore = statusInfo.state === 'upcoming' ? null : extractScoreValue(away.score);

  let craiovaResult: 'V' | 'E' | 'Î' | undefined;
  if (statusInfo.state === 'finished' && homeScore !== null && awayScore !== null) {
    const h = Number(homeScore);
    const a = Number(awayScore);
    if (!Number.isNaN(h) && !Number.isNaN(a)) {
      if (h === a) {
        craiovaResult = 'E';
      } else if ((homeIsCraiova && h > a) || (awayIsCraiova && a > h)) {
        craiovaResult = 'V';
      } else {
        craiovaResult = 'Î';
      }
    }
  }

  const dateIso = comp.date || ev.date || new Date().toISOString();
  const { dateLabel, timeLabel } = formatBucharestDateShort(dateIso);

  return {
    id: ev.id || comp.id || `${homeTeam}-${awayTeam}`,
    dateIso,
    dateLabel,
    timeLabel,
    competition: 'SuperLiga României',
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
    state: statusInfo.state,
    statusLabel: statusInfo.state === 'upcoming' ? `${dateLabel}, ${timeLabel}` : statusInfo.statusLabel,
    isHome: homeIsCraiova,
    craiovaResult,
    venue: comp.venue?.fullName || (homeIsCraiova ? 'Stadionul „Ion Oblemenco”, Craiova' : undefined),
  };
}

function translateStandingSummary(raw?: string): string {
  if (!raw) return 'SuperLiga României';
  const match = raw.match(/(\d+)(?:st|nd|rd|th)/i);
  if (match) return `Locul ${match[1]} în SuperLiga`;
  return raw.replace(/Romanian Liga 1/i, 'SuperLiga');
}

function formatRecordSummary(raw?: string): string {
  if (!raw) return 'Sezon 2025/2026';
  const parts = raw.split('-').map((p) => p.trim());
  if (parts.length === 3) {
    return `${parts[0]}V · ${parts[1]}E · ${parts[2]}Î`;
  }
  return raw;
}

function parseSummaryEventsAndStats(summary: {
  keyEvents?: Array<{
    clock?: { displayValue?: string };
    type?: { text?: string };
    text?: string;
    team?: { id?: string; displayName?: string };
  }>;
  boxscore?: {
    teams?: Array<{
      homeAway?: 'home' | 'away';
      team?: { displayName?: string };
      statistics?: Array<{ name?: string; displayValue?: string }>;
    }>;
  };
}): { events: CraiovaMatchEvent[]; stats: CraiovaMatchStat[] } {
  const events: CraiovaMatchEvent[] = [];
  for (const ev of summary.keyEvents ?? []) {
    const rawType = (ev.type?.text || '').toLowerCase();
    let type: CraiovaMatchEvent['type'] = 'other';
    let label = ev.type?.text || 'Fază';
    if (rawType.includes('penalty') && rawType.includes('scored')) {
      type = 'penalty';
      label = 'Gol (penalty)';
    } else if (rawType.includes('goal') || rawType.includes('own goal')) {
      type = 'goal';
      label = rawType.includes('own') ? 'Autogol' : 'Gol';
    } else if (rawType.includes('red')) {
      type = 'red';
      label = 'Cartonaș roșu';
    } else if (rawType.includes('yellow')) {
      type = 'yellow';
      label = 'Cartonaș galben';
    } else {
      continue;
    }

    const teamName = ev.team?.displayName || '';
    const cleanedText = (ev.text || '')
      .replace(/\s*Yellow Card at.*$/i, '')
      .replace(/\s*Red Card at.*$/i, '')
      .replace(/\s*Penalty - Scored at.*$/i, '')
      .replace(/\s*Goal at.*$/i, '')
      .trim();

    events.push({
      minute: ev.clock?.displayValue || '—',
      type,
      label,
      team: teamName,
      isCraiova: isCraiovaTeam(teamName, ev.team?.id),
      text: cleanedText || `${label} · ${teamName}`,
    });
  }

  const stats: CraiovaMatchStat[] = [];
  const teams = summary.boxscore?.teams ?? [];
  if (teams.length >= 2) {
    const homeTeamBox = teams.find((t) => t.homeAway === 'home') || teams[0];
    const awayTeamBox = teams.find((t) => t.homeAway === 'away') || teams[1];
    const homeMap = new Map(
      (homeTeamBox.statistics ?? []).map((s) => [s.name || '', s.displayValue || '0'])
    );
    const awayMap = new Map(
      (awayTeamBox.statistics ?? []).map((s) => [s.name || '', s.displayValue || '0'])
    );

    const desired: Array<{ key: string; label: string; suffix?: string }> = [
      { key: 'possessionPct', label: 'Posesie', suffix: '%' },
      { key: 'totalShots', label: 'Șuturi totale' },
      { key: 'shotsOnTarget', label: 'Șuturi pe poartă' },
      { key: 'wonCorners', label: 'Cornere' },
      { key: 'foulsCommitted', label: 'Faulturi' },
      { key: 'yellowCards', label: 'Cartonașe galbene' },
    ];

    for (const item of desired) {
      const h = homeMap.get(item.key);
      const a = awayMap.get(item.key);
      if (h !== undefined && a !== undefined) {
        stats.push({
          label: item.label,
          home: item.suffix && !h.includes(item.suffix) ? `${h}${item.suffix}` : h,
          away: item.suffix && !a.includes(item.suffix) ? `${a}${item.suffix}` : a,
        });
      }
    }
  }

  return { events: events.slice(0, 12), stats };
}

async function buildFallbackCraiovaLive(): Promise<CraiovaLivePayload> {
  const now = new Date();
  const standings = await mockSportsService.getLiga1Standings();
  const { dateLabel } = formatBucharestDateShort(now.toISOString());

  const featuredMatch: CraiovaFixtureItem = {
    id: 'ucv-fallback-1',
    dateIso: now.toISOString(),
    dateLabel,
    timeLabel: '20:30',
    competition: 'SuperLiga României',
    homeTeam: 'Universitatea Craiova',
    awayTeam: 'Dinamo București',
    homeScore: '2',
    awayScore: '2',
    state: 'finished',
    statusLabel: 'Final',
    isHome: true,
    craiovaResult: 'E',
    venue: 'Stadionul „Ion Oblemenco”, Craiova',
  };

  return {
    teamName: 'Universitatea Craiova',
    competition: 'SuperLiga României',
    standingSummary: 'Locul 1 în SuperLiga',
    recordSummary: '7V · 3E · 1Î',
    form: ['E', 'Î', 'V', 'V', 'V'],
    featuredMatch,
    isLive: false,
    events: [
      {
        minute: "20'",
        type: 'goal',
        label: 'Gol',
        team: 'Universitatea Craiova',
        isCraiova: true,
        text: 'Teles (Universitatea Craiova)',
      },
      {
        minute: "49'",
        type: 'goal',
        label: 'Gol',
        team: 'Universitatea Craiova',
        isCraiova: true,
        text: 'Ștefan Baiaram (Universitatea Craiova)',
      },
    ],
    stats: [
      { label: 'Posesie', home: '56%', away: '44%' },
      { label: 'Șuturi totale', home: '14', away: '9' },
      { label: 'Șuturi pe poartă', home: '6', away: '4' },
      { label: 'Cornere', home: '7', away: '3' },
      { label: 'Faulturi', home: '12', away: '14' },
    ],
    recentAndUpcoming: [
      featuredMatch,
      {
        id: 'ucv-fallback-2',
        dateIso: new Date(now.getTime() - 6 * 86400 * 1000).toISOString(),
        dateLabel: 'Etapa precedentă',
        timeLabel: '21:00',
        competition: 'SuperLiga României',
        homeTeam: 'Oțelul Galați',
        awayTeam: 'Universitatea Craiova',
        homeScore: '1',
        awayScore: '0',
        state: 'finished',
        statusLabel: 'Final',
        isHome: false,
        craiovaResult: 'Î',
      },
      {
        id: 'ucv-fallback-3',
        dateIso: new Date(now.getTime() - 13 * 86400 * 1000).toISOString(),
        dateLabel: 'Etapa anterioară',
        timeLabel: '21:00',
        competition: 'SuperLiga României',
        homeTeam: 'Universitatea Craiova',
        awayTeam: 'Farul Constanța',
        homeScore: '2',
        awayScore: '0',
        state: 'finished',
        statusLabel: 'Final',
        isHome: true,
        craiovaResult: 'V',
        venue: 'Stadionul „Ion Oblemenco”, Craiova',
      },
    ],
    liveLeagueMatches: [],
    standings,
    updatedAtIso: now.toISOString(),
    updatedAtHHMM: formatBucharestHHMM(now),
    sourceLabel: 'SuperLiga României',
    isFallback: true,
  };
}

export async function getUniversitateaCraiovaLive(): Promise<CraiovaLivePayload> {
  const now = Date.now();
  if (craiovaLiveCache.entry && now < craiovaLiveCache.entry.expiresAt) {
    return craiovaLiveCache.entry.data;
  }

  try {
    const [scoreboardRes, scheduleRes, teamRes, fallbackStandings] = await Promise.allSettled([
      fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/rou.1/scoreboard', {
        cache: 'no-store',
        signal: AbortSignal.timeout(4500),
      }).then((r) => (r.ok ? r.json() : null)),
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/rou.1/teams/${CRAIOVA_TEAM_ID}/schedule`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4500),
      }).then((r) => (r.ok ? r.json() : null)),
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/rou.1/teams/${CRAIOVA_TEAM_ID}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4500),
      }).then((r) => (r.ok ? r.json() : null)),
      mockSportsService.getLiga1Standings(),
    ]);

    const scoreboardData =
      scoreboardRes.status === 'fulfilled'
        ? (scoreboardRes.value as { events?: EspnEvent[] } | null)
        : null;
    const scheduleData =
      scheduleRes.status === 'fulfilled'
        ? (scheduleRes.value as { events?: EspnEvent[] } | null)
        : null;
    const teamData =
      teamRes.status === 'fulfilled'
        ? (teamRes.value as {
            team?: {
              standingSummary?: string;
              record?: { items?: Array<{ summary?: string }> };
              nextEvent?: EspnEvent[];
            };
          } | null)
        : null;

    const standings: LeagueStandingRow[] =
      fallbackStandings.status === 'fulfilled' ? fallbackStandings.value : [];

    const liveLeagueMatches: SuperLigaScoreboardItem[] = [];
    let scoreboardCraiovaMatch: CraiovaFixtureItem | null = null;

    for (const ev of scoreboardData?.events ?? []) {
      const parsedCraiova = parseEspnEventToFixture(ev);
      if (parsedCraiova) {
        scoreboardCraiovaMatch = parsedCraiova;
      }
      const comp = ev.competitions?.[0];
      if (!comp?.competitors || comp.competitors.length < 2) continue;
      const home = comp.competitors.find((c) => c.homeAway === 'home') || comp.competitors[0];
      const away = comp.competitors.find((c) => c.homeAway === 'away') || comp.competitors[1];
      const st = mapStatusToRomanian(
        comp.status?.type?.state,
        comp.status?.type?.shortDetail || comp.status?.type?.detail,
        comp.status?.displayClock
      );
      const { dateLabel, timeLabel } = formatBucharestDateShort(comp.date || ev.date);
      liveLeagueMatches.push({
        id: ev.id || `${home.team?.displayName}-${away.team?.displayName}`,
        homeTeam: home.team?.displayName || 'Gazde',
        awayTeam: away.team?.displayName || 'Oaspeți',
        homeScore: st.state === 'upcoming' ? null : extractScoreValue(home.score),
        awayScore: st.state === 'upcoming' ? null : extractScoreValue(away.score),
        statusLabel: st.state === 'upcoming' ? `${dateLabel}, ${timeLabel}` : st.statusLabel,
        isLive: st.state === 'live',
        dateLabel,
      });
    }

    const scheduleFixtures: CraiovaFixtureItem[] = [];
    const seenIds = new Set<string>();

    const pushUnique = (item: CraiovaFixtureItem | null) => {
      if (!item || seenIds.has(item.id)) return;
      seenIds.add(item.id);
      scheduleFixtures.push(item);
    };

    if (scoreboardCraiovaMatch) pushUnique(scoreboardCraiovaMatch);
    for (const ev of teamData?.team?.nextEvent ?? []) {
      pushUnique(parseEspnEventToFixture(ev));
    }
    for (const ev of scheduleData?.events ?? []) {
      pushUnique(parseEspnEventToFixture(ev));
    }

    if (scheduleFixtures.length === 0) {
      const fallback = await buildFallbackCraiovaLive();
      craiovaLiveCache.entry = { data: fallback, expiresAt: now + CRAIOVA_LIVE_TTL_MS };
      return fallback;
    }

    const liveMatch = scheduleFixtures.find((m) => m.state === 'live');
    const upcomingMatches = scheduleFixtures
      .filter((m) => m.state === 'upcoming')
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
    const finishedMatches = scheduleFixtures
      .filter((m) => m.state === 'finished')
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));

    const featuredMatch = liveMatch || upcomingMatches[0] || finishedMatches[0] || scheduleFixtures[0];

    let events: CraiovaMatchEvent[] = [];
    let stats: CraiovaMatchStat[] = [];
    if (featuredMatch.id && (featuredMatch.state === 'live' || featuredMatch.state === 'finished')) {
      try {
        const sumRes = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/rou.1/summary?event=${encodeURIComponent(featuredMatch.id)}`,
          { cache: 'no-store', signal: AbortSignal.timeout(4000) }
        );
        if (sumRes.ok) {
          const sumJson = await sumRes.json();
          const parsed = parseSummaryEventsAndStats(sumJson);
          events = parsed.events;
          stats = parsed.stats;
        }
      } catch {
        // Optional enrichment failed; continue cleanly
      }
    }

    const form = finishedMatches
      .map((m) => m.craiovaResult)
      .filter((r): r is 'V' | 'E' | 'Î' => Boolean(r))
      .slice(0, 5);

    const recentAndUpcoming = [
      ...(liveMatch ? [liveMatch] : []),
      ...upcomingMatches.slice(0, 2),
      ...finishedMatches.slice(0, 5),
    ].slice(0, 6);

    const fetchedAt = new Date();
    const payload: CraiovaLivePayload = {
      teamName: 'Universitatea Craiova',
      competition: 'SuperLiga României',
      standingSummary: translateStandingSummary(teamData?.team?.standingSummary),
      recordSummary: formatRecordSummary(teamData?.team?.record?.items?.[0]?.summary),
      form,
      featuredMatch,
      isLive: featuredMatch.state === 'live',
      events,
      stats,
      recentAndUpcoming,
      liveLeagueMatches: liveLeagueMatches.slice(0, 5),
      standings,
      updatedAtIso: fetchedAt.toISOString(),
      updatedAtHHMM: formatBucharestHHMM(fetchedAt),
      sourceLabel: 'SuperLiga României · ESPN Live',
      isFallback: false,
    };

    craiovaLiveCache.entry = { data: payload, expiresAt: now + CRAIOVA_LIVE_TTL_MS };
    return payload;
  } catch {
    if (craiovaLiveCache.entry) {
      return { ...craiovaLiveCache.entry.data, isFallback: true };
    }
    const fallback = await buildFallbackCraiovaLive();
    craiovaLiveCache.entry = { data: fallback, expiresAt: now + CRAIOVA_LIVE_TTL_MS };
    return fallback;
  }
}

export async function getSportData(): Promise<SportPayload> {
  const [matches, center, fallbackStandings] = await Promise.all([
    mockSportsService.getMatches(),
    getCraiovaMatchCenter().catch(() => null),
    mockSportsService.getLiga1Standings(),
  ]);

  const unifiedStandings: LeagueStandingRow[] =
    center && Array.isArray(center.standings) && center.standings.length > 0
      ? center.standings.slice(0, 6).map((row) => ({
          pos: row.pos,
          team: row.team,
          played: row.played,
          points: row.points,
          goalDiff: row.gd,
          isCraiova: row.isCraiova,
        }))
      : fallbackStandings;

  return {
    matches,
    standings: unifiedStandings,
    updatedAtHHMM: center?.updatedAtHHMM || formatBucharestHHMM(new Date()),
  };
}
