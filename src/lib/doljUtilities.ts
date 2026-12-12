import fs from 'fs';
import path from 'path';

export interface DoljAlertItem {
  id: string;
  provider: 'apa' | 'curent' | 'termo';
  providerLabel: string;
  title: string;
  summary: string;
  dateLabel: string;
  url: string;
}

export interface DoljAlertsPayload {
  updatedAt: string;
  updatedAtHHMM: string;
  water: DoljAlertItem[];
  power: DoljAlertItem[];
  termo: DoljAlertItem[];
}

export interface FuelPricesPayload {
  city: string;
  updatedAt: string;
  updatedAtHHMM: string;
  benzinaRon: number;
  motorinaRon: number;
  gplRon: number;
  stationsCount: number;
  sourceLabel: string;
  sourceUrl: string;
}

export interface MorningBriefingItem {
  category: string;
  text: string;
  slug?: string;
}

export interface MorningBriefingPayload {
  dateLabel: string;
  generatedAt: string;
  items: MorningBriefingItem[];
}

export interface PharmacyItem {
  name: string;
  address: string;
  schedule: string;
  phone?: string;
  nonStop: boolean;
}

export interface UsefulContactItem {
  service: string;
  institution: string;
  phones: string[];
  note: string;
  urgent?: boolean;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const ALERTS_CACHE_FILE = path.join(DATA_DIR, 'alerts-cache.json');
const FUEL_CACHE_FILE = path.join(DATA_DIR, 'fuel-cache.json');
const BRIEFING_FILE = path.join(DATA_DIR, 'morning-briefing.json');

export const DOLJ_PHARMACIES: PharmacyItem[] = [
  {
    name: 'Farmacia Trei F',
    address: 'Calea București nr. 27, Craiova',
    schedule: 'Non-Stop (24/7)',
    phone: '0251 411 787',
    nonStop: true,
  },
  {
    name: 'Farmacia Mundofarm',
    address: 'Calea București nr. 35, Craiova',
    schedule: 'Non-Stop (24/7)',
    nonStop: true,
  },
  {
    name: 'Catena Craiovița (B-dul Oltenia)',
    address: 'Bulevardul Oltenia nr. 45, Bl. 64A, Craiova',
    schedule: 'Program extins / Non-Stop (sună înainte de sărbători)',
    phone: '0743 004 670',
    nonStop: true,
  },
  {
    name: 'Pharma Plus – Spital Nr. 1',
    address: 'Bulevardul 1 Mai, zona Spitalului Nr. 1 (Intrarea Principală)',
    schedule: 'Zilnic 07:00 – 23:50',
    nonStop: false,
  },
  {
    name: 'Medfarm Spital',
    address: 'Strada Tabaci nr. 22, Craiova (zona Spitalul Județean)',
    schedule: 'Program extins / gardă',
    phone: '0251 530 260',
    nonStop: false,
  },
];

export const DOLJ_USEFUL_CONTACTS: UsefulContactItem[] = [
  {
    service: 'Urgențe (Poliție · Ambulanță · SMURD · Pompieri)',
    institution: 'Serviciul Național Unic de Urgență',
    phones: ['112'],
    note: 'Apel gratuit, 24/7, din orice rețea.',
    urgent: true,
  },
  {
    service: 'Deranjamente Curent Electric (Dolj)',
    institution: 'Distribuție Energie Oltenia',
    phones: ['0800 500 000', '0251 408 006', '0251 408 007'],
    note: '0800 500 000 este gratuit în orice rețea; pregătește codul locului de consum (005...).',
  },
  {
    service: 'Avarii Apă & Canalizare',
    institution: 'Compania de Apă Oltenia (CAO)',
    phones: ['0251 422 117', '0251 422 119', '0351 417 716'],
    note: 'Dispecerat intervenții Craiova și județul Dolj.',
  },
  {
    service: 'Urgențe Gaze Naturale (Miros / Lipsă gaz)',
    institution: 'Distrigaz Sud Rețele',
    phones: ['021 9281', '0800 877 778'],
    note: 'Disponibil 24/7 pentru scăpări de gaze sau avarii rețea.',
    urgent: true,
  },
  {
    service: 'Avarii Căldură & Apă Caldă',
    institution: 'Termo Urban Craiova',
    phones: ['0251 593 402', '0771 017 189'],
    note: 'Dispecerat intervenții rețea termoficare Craiova.',
  },
  {
    service: 'Telefonul Cetățeanului (Sesizări)',
    institution: 'Poliția Locală Craiova',
    phones: ['0251 984'],
    note: 'Parcări neregulamentare, ordine publică, salubritate.',
  },
  {
    service: 'Salubritate & Ridicare Deșeuri',
    institution: 'Salubritate Craiova',
    phones: ['0251 422 733'],
    note: 'Relații cu publicul și sesizări colectare.',
  },
  {
    service: 'Transport Public (Autobuze & Tramvaie)',
    institution: 'RAT Craiova',
    phones: ['0251 506 076'],
    note: 'Informații trasee, abonamente și sesizări.',
  },
  {
    service: 'Spitalul Clinic Județean de Urgență',
    institution: 'SCJU Craiova (Str. Tabaci nr. 1)',
    phones: ['0251 502 200', '0251 502 350'],
    note: 'Centrală spital și informații secții.',
  },
];

function nowHHMM(): string {
  return new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function decodeHtml(str: string): string {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '–')
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#038;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function readJsonCache<T>(filePath: string, maxAgeMs: number): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    if (Date.now() - stat.mtimeMs > maxAgeMs) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function writeJsonCache(filePath: string, data: unknown): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch {}
}

export async function getDoljAlerts(): Promise<DoljAlertsPayload> {
  const cached = readJsonCache<DoljAlertsPayload>(ALERTS_CACHE_FILE, 45 * 60_000);
  if (cached) return cached;

  const water: DoljAlertItem[] = [];
  const power: DoljAlertItem[] = [];
  const termo: DoljAlertItem[] = [];

  // 1. Compania de Apă Oltenia (WordPress RSS)
  try {
    const res = await fetch('https://www.apaoltenia.ro/index.php/feed/', {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'Mozilla/5.0 Dolj24Bot/1.0' },
      cache: 'no-store',
    });
    if (res.ok) {
      const xml = await res.text();
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 8);
      for (const m of items) {
        const block = m[1];
        const title = decodeHtml(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
        const link = decodeHtml(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || 'https://www.apaoltenia.ro/');
        const desc = decodeHtml(block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '').slice(0, 260);
        const pubDateRaw = decodeHtml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '');
        const d = pubDateRaw ? new Date(pubDateRaw) : null;
        const dateLabel =
          d && !Number.isNaN(d.getTime())
            ? new Intl.DateTimeFormat('ro-RO', {
                timeZone: 'Europe/Bucharest',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }).format(d)
            : 'Recent';
        if (title) {
          water.push({
            id: `cao-${water.length + 1}`,
            provider: 'apa',
            providerLabel: 'Compania de Apă Oltenia',
            title,
            summary: desc,
            dateLabel,
            url: link,
          });
        }
      }
    }
  } catch {}

  // 2. Distribuție Energie Oltenia (Întreruperi programate Dolj)
  try {
    const baseUrl = 'https://www.distributieoltenia.ro';
    const res = await fetch(
      `${baseUrl}/ro/suport/lucrari-pentru-prevenire-si-corectare-avarii/dolj.html`,
      {
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/126.0.0.0' },
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const html = await res.text();
      const seen = new Set<string>();
      const linkMatches = [...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
      for (const m of linkMatches) {
        const href = m[1].trim();
        const text = decodeHtml(m[2]);
        if (
          text.length >= 10 &&
          /dolj|intrerup|întrerup|lucr/i.test(text) &&
          !/harta|formular|contact|acasa|suport/i.test(text)
        ) {
          const fullUrl = href.startsWith('http')
            ? href
            : `${baseUrl}${href.startsWith('/') ? '' : '/'}${href}`;
          if (seen.has(fullUrl)) continue;
          seen.add(fullUrl);
          power.push({
            id: `deo-${power.length + 1}`,
            provider: 'curent',
            providerLabel: 'Distribuție Oltenia · Dolj',
            title: text,
            summary: 'Consultă lista oficială de localități, străzi și intervale orare pentru lucrările programate din județul Dolj.',
            dateLabel: 'Program oficial',
            url: fullUrl,
          });
          if (power.length >= 6) break;
        }
      }
    }
  } catch {}

  // 3. Termo Urban Craiova
  try {
    const res = await fetch('https://www.termourban.ro/anunturi.php', {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'Mozilla/5.0 Dolj24Bot/1.0' },
      cache: 'no-store',
    });
    if (res.ok) {
      const html = await res.text();
      const matches = [...html.matchAll(/\[(\d{2}\.\d{2}\.\d{4})\]\s*([^<\n]{12,180})/g)].slice(0, 4);
      for (const m of matches) {
        termo.push({
          id: `termo-${termo.length + 1}`,
          provider: 'termo',
          providerLabel: 'Termo Urban Craiova',
          title: decodeHtml(m[2]),
          summary: 'Comunicat oficial privind alimentarea cu agent termic în municipiul Craiova.',
          dateLabel: m[1],
          url: 'https://www.termourban.ro/anunturi.php',
        });
      }
    }
  } catch {}

  const payload: DoljAlertsPayload = {
    updatedAt: new Date().toISOString(),
    updatedAtHHMM: nowHHMM(),
    water:
      water.length > 0
        ? water
        : [
            {
              id: 'cao-fallback',
              provider: 'apa',
              providerLabel: 'Compania de Apă Oltenia',
              title: 'Vezi intervențiile și opririle de apă din Craiova și Dolj',
              summary: 'Consultă anunțurile zilnice de avarii și lucrări programate direct pe pagina oficială CAO sau apelează dispeceratul 0251 422 117.',
              dateLabel: 'Live',
              url: 'https://www.apaoltenia.ro/index.php/category/anunturi-si-comunicate/',
            },
          ],
    power:
      power.length > 0
        ? power
        : [
            {
              id: 'deo-fallback',
              provider: 'curent',
              providerLabel: 'Distribuție Oltenia · Dolj',
              title: 'Întreruperi programate în alimentarea cu energie electrică – Dolj',
              summary: 'Consultă lista actualizată pe săptămâni pentru Craiova și comunele din Dolj sau harta interactivă de avarii.',
              dateLabel: 'Live',
              url: 'https://www.distributieoltenia.ro/ro/suport/lucrari-pentru-prevenire-si-corectare-avarii/dolj.html',
            },
          ],
    termo,
  };

  writeJsonCache(ALERTS_CACHE_FILE, payload);
  return payload;
}

export async function getCraiovaFuelPrices(): Promise<FuelPricesPayload> {
  const cached = readJsonCache<FuelPricesPayload>(FUEL_CACHE_FILE, 2 * 60 * 60_000);
  if (cached) return cached;

  let benzinaRon = 8.95;
  let motorinaRon = 9.93;
  let gplRon = 3.85;
  let stationsCount = 30;

  try {
    const res = await fetch('https://pretcarburant.ro/preturi-carburanti/craiova', {
      signal: AbortSignal.timeout(7000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'ro-RO,ro;q=0.9',
      },
      cache: 'no-store',
    });
    if (res.ok) {
      const html = await res.text();
      const plain = decodeHtml(html);
      const parsePrice = (rx: RegExp, min: number, max: number): number | null => {
        const m = plain.match(rx);
        if (!m?.[1]) return null;
        const val = parseFloat(m[1].replace(',', '.'));
        return !Number.isNaN(val) && val >= min && val <= max ? val : null;
      };

      const b = parsePrice(/benzin[aă][^0-9]{0,25}(\d[.,]\d{2})/i, 5.5, 14);
      const d = parsePrice(/motorin[aă][^0-9]{0,25}(\d[.,]\d{2})/i, 5.5, 14);
      const g = parsePrice(/\bgpl\b[^0-9]{0,25}(\d[.,]\d{2})/i, 2.5, 7);
      const st = plain.match(/(\d{2,3})\s+benzin[aă]rii/i);

      if (b) benzinaRon = b;
      if (d) motorinaRon = d;
      if (g) gplRon = g;
      if (st?.[1]) stationsCount = Number(st[1]) || stationsCount;
    }
  } catch {}

  const payload: FuelPricesPayload = {
    city: 'Craiova, Dolj',
    updatedAt: new Date().toISOString(),
    updatedAtHHMM: nowHHMM(),
    benzinaRon,
    motorinaRon,
    gplRon,
    stationsCount,
    sourceLabel: 'Preț minim estimat stații Craiova',
    sourceUrl: 'https://pretcarburant.ro/preturi-carburanti/craiova',
  };

  writeJsonCache(FUEL_CACHE_FILE, payload);
  return payload;
}

export function getMorningBriefing(
  fallbackArticles: Array<{ category: string; title: string; slug: string }> = []
): MorningBriefingPayload | null {
  try {
    if (fs.existsSync(BRIEFING_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BRIEFING_FILE, 'utf8')) as MorningBriefingPayload;
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch {}

  if (fallbackArticles.length === 0) return null;

  const dateLabel = new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return {
    dateLabel: dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1),
    generatedAt: new Date().toISOString(),
    items: fallbackArticles.slice(0, 4).map((a) => ({
      category: a.category,
      text: a.title,
      slug: a.slug,
    })),
  };
}
