import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { containsProfanity, slugifyRo } from './slugify';
import {
  DOLJ_CITIES,
  LISTING_CATEGORIES,
  type AdminListing,
  type ListingCategory,
  type ListingCurrency,
  type ListingReport,
  type ListingStatus,
  type PublicListing,
} from './listingsShared';

interface StoredListing {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: ListingCurrency;
  category: ListingCategory;
  city: string;
  phone: string;
  images: string[];
  status: ListingStatus;
  promoted: boolean;
  authorUid: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  renewedCount: number;
  views: number;
  reports: ListingReport[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const LISTINGS_FILE = path.join(DATA_DIR, 'listings.json');
export const LISTING_IMAGES_DIR = path.join(DATA_DIR, 'listing-images');
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function makeSeedListings(): StoredListing[] {
  const now = Date.now();
  const iso = (offsetHours: number) => new Date(now - offsetHours * 3600_000).toISOString();
  const exp = (offsetHours: number) =>
    new Date(now - offsetHours * 3600_000 + THIRTY_DAYS_MS).toISOString();

  return [
    {
      id: 'anunt-apartament-2-camere-craiova-central',
      title: 'Apartament 2 camere decomandat, Craiova – zona Rovine / Centru',
      description:
        'Vând apartament 2 camere decomandat, 56 mp utili, etaj 2/4, centrală termică proprie, tâmplărie PVC, izolat exterior, aproape de stații RAT, școli și supermarket. Acte la zi, disponibil imediat.',
      price: 89500,
      currency: 'EUR',
      category: 'Imobiliare',
      city: 'Craiova',
      phone: '0740123456',
      images: ['/media/dolj-craiova-center.jpg'],
      status: 'approved',
      promoted: true,
      authorUid: 'seed-dolj24',
      authorName: 'Redacția Dolj24',
      createdAt: iso(4),
      updatedAt: iso(4),
      expiresAt: exp(4),
      renewedCount: 0,
      views: 42,
      reports: [],
    },
    {
      id: 'anunt-dacia-duster-2021-dolj',
      title: 'Dacia Duster 1.5 Blue dCi 115 CP, 4x4, 2021 – unic proprietar Dolj',
      description:
        'Autoturism întreținut, revizii efectuate la reprezentanță Craiova, 78.000 km reali, climă automată, cameră marșarier, navigație, anvelope vară + iarnă. Se acceptă verificare în service.',
      price: 14900,
      currency: 'EUR',
      category: 'Auto',
      city: 'Craiova',
      phone: '0722345678',
      images: ['/media/dolj-danube-port.jpg'],
      status: 'approved',
      promoted: false,
      authorUid: 'seed-dolj24',
      authorName: 'Redacția Dolj24',
      createdAt: iso(11),
      updatedAt: iso(11),
      expiresAt: exp(11),
      renewedCount: 0,
      views: 28,
      reports: [],
    },
    {
      id: 'anunt-servicii-instalatii-termice-sanitare-craiova',
      title: 'Instalator autorizat Craiova & județul Dolj – centrale, sanitare, urgențe',
      description:
        'Executăm montaj și înlocuire centrale termice, calorifere, instalații sanitare și reparații rapide în Craiova, Malu Mare, Cârcea, Podari, Pielești și localitățile limitrofe. Garanție pentru lucrări.',
      price: 150,
      currency: 'RON',
      category: 'Servicii',
      city: 'Craiova',
      phone: '0765987654',
      images: ['/media/dolj-agriculture-oltenia.jpg'],
      status: 'approved',
      promoted: false,
      authorUid: 'seed-dolj24',
      authorName: 'Redacția Dolj24',
      createdAt: iso(20),
      updatedAt: iso(20),
      expiresAt: exp(20),
      renewedCount: 0,
      views: 19,
      reports: [],
    },
  ];
}

function writeListings(items: StoredListing[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${LISTINGS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
  fs.renameSync(tmp, LISTINGS_FILE);
}

function readListings(): StoredListing[] {
  try {
    if (fs.existsSync(LISTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LISTINGS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed as StoredListing[];
    }
  } catch {}
  const seeded = makeSeedListings();
  writeListings(seeded);
  return seeded;
}

export function isListingExpired(item: { expiresAt: string }): boolean {
  const ts = new Date(item.expiresAt).getTime();
  return Number.isFinite(ts) && ts < Date.now();
}

function toPublicListing(item: StoredListing, viewerUid?: string | null): PublicListing {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    price: item.price,
    currency: item.currency,
    category: item.category,
    city: item.city,
    phone: item.phone,
    images: item.images,
    status: item.status,
    promoted: item.promoted,
    authorName: item.authorName,
    isOwner: Boolean(viewerUid && item.authorUid === viewerUid),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    expiresAt: item.expiresAt,
    renewedCount: item.renewedCount,
    views: item.views,
  };
}

function toAdminListing(item: StoredListing): AdminListing {
  return {
    ...toPublicListing(item),
    authorUid: item.authorUid,
    reports: Array.isArray(item.reports) ? item.reports : [],
  };
}

function isValidImageUrl(url: string): boolean {
  const clean = url.trim();
  return (
    /^\/api\/listings\/image\/[a-z0-9_-]+\.webp$/i.test(clean) ||
    /^\/media\/[a-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(clean)
  );
}

function sanitizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[^\d+\s()-]/g, '').slice(0, 24);
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    throw new Error('Introdu un număr de telefon valid (minim 9 cifre).');
  }
  return cleaned;
}

function normalizeCategory(raw: string): ListingCategory {
  const match = LISTING_CATEGORIES.find((c) => c === raw.trim());
  if (!match) throw new Error('Categorie invalidă pentru anunț.');
  return match;
}

function normalizeCity(raw: string): string {
  const clean = raw.trim().slice(0, 60);
  if (!clean) throw new Error('Selectează localitatea.');
  const known = DOLJ_CITIES.find((c) => c.toLowerCase() === clean.toLowerCase());
  return known || clean;
}

export function queryPublicListings(params: {
  q?: string;
  category?: string;
  city?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  limit?: number;
  mineOnly?: boolean;
  viewerUid?: string | null;
}): { items: PublicListing[]; total: number; page: number; totalPages: number } {
  const all = readListings();
  const qNorm = params.q ? slugifyRo(params.q).replace(/-/g, ' ') : '';
  const cat = params.category?.trim() || '';
  const city = params.city?.trim().toLowerCase() || '';

  let filtered = all.filter((item) => {
    if (params.mineOnly) {
      if (!params.viewerUid || item.authorUid !== params.viewerUid) return false;
    } else {
      if (item.status !== 'approved' || isListingExpired(item)) return false;
    }

    if (cat && item.category !== cat) return false;
    if (city && item.city.toLowerCase() !== city) return false;
    if (typeof params.minPrice === 'number' && Number.isFinite(params.minPrice) && item.price < params.minPrice) {
      return false;
    }
    if (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice) && item.price > params.maxPrice) {
      return false;
    }
    if (qNorm) {
      const hay = slugifyRo(`${item.title} ${item.description} ${item.category} ${item.city}`).replace(/-/g, ' ');
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  const sort = params.sort || 'newest';
  filtered = [...filtered].sort((a, b) => {
    if (sort === 'price_asc') {
      if (a.price !== b.price) return a.price - b.price;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sort === 'price_desc') {
      if (a.price !== b.price) return b.price - a.price;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    // newest: promoted first, then newest
    if (a.promoted !== b.promoted) return a.promoted ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const limit = Math.max(1, Math.min(36, params.limit || 12));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, params.page || 1));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map((i) => toPublicListing(i, params.viewerUid));

  return { items, total, page, totalPages };
}

export function listAllListingsForAdmin(): AdminListing[] {
  const all = readListings();
  return [...all]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(toAdminListing);
}

export function getListingDetail(
  id: string,
  options?: { viewerUid?: string | null; isAdmin?: boolean; incrementView?: boolean }
): { listing: PublicListing; similar: PublicListing[] } | null {
  const all = readListings();
  const idx = all.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const target = all[idx];
  const isOwner = Boolean(options?.viewerUid && target.authorUid === options.viewerUid);
  const canView =
    (target.status === 'approved' && !isListingExpired(target)) ||
    isOwner ||
    Boolean(options?.isAdmin);
  if (!canView) return null;

  if (options?.incrementView && target.status === 'approved') {
    target.views = (target.views || 0) + 1;
    all[idx] = target;
    writeListings(all);
  }

  const similar = all
    .filter(
      (item) =>
        item.id !== target.id &&
        item.status === 'approved' &&
        !isListingExpired(item) &&
        (item.category === target.category || item.city === target.city)
    )
    .sort((a, b) => {
      const sameCatA = a.category === target.category ? 1 : 0;
      const sameCatB = b.category === target.category ? 1 : 0;
      if (sameCatA !== sameCatB) return sameCatB - sameCatA;
      if (a.promoted !== b.promoted) return a.promoted ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 4)
    .map((i) => toPublicListing(i, options?.viewerUid));

  return {
    listing: toPublicListing(target, options?.viewerUid),
    similar,
  };
}

export function createListing(input: {
  title: string;
  description: string;
  price: number;
  currency: ListingCurrency;
  category: string;
  city: string;
  phone: string;
  images: string[];
  authorUid: string;
  authorName: string;
  autoApprove?: boolean;
}): PublicListing {
  const title = input.title.trim().slice(0, 120);
  const description = input.description.trim().slice(0, 3000);
  if (title.length < 5) throw new Error('Titlul anunțului trebuie să aibă cel puțin 5 caractere.');
  if (description.length < 15) {
    throw new Error('Descrierea trebuie să aibă cel puțin 15 caractere.');
  }
  if (containsProfanity(`${title} ${description}`)) {
    throw new Error('Anunțul conține cuvinte nepotrivite. Reformulează textul.');
  }

  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) {
    throw new Error('Prețul introdus nu este valid.');
  }
  const currency: ListingCurrency = input.currency === 'EUR' ? 'EUR' : 'RON';
  const category = normalizeCategory(input.category);
  const city = normalizeCity(input.city);
  const phone = sanitizePhone(input.phone);

  const images = Array.isArray(input.images)
    ? input.images.filter((u) => typeof u === 'string' && isValidImageUrl(u)).slice(0, 5)
    : [];

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + THIRTY_DAYS_MS).toISOString();
  const baseSlug = slugifyRo(title).slice(0, 48) || 'anunt';
  const shortId = crypto.randomBytes(3).toString('hex');

  const record: StoredListing = {
    id: `${baseSlug}-${shortId}`,
    title,
    description,
    price: Math.round(price),
    currency,
    category,
    city,
    phone,
    images,
    status: input.autoApprove ? 'approved' : 'pending',
    promoted: false,
    authorUid: input.authorUid,
    authorName: input.authorName.trim().slice(0, 60) || 'Cititor Dolj24',
    createdAt: nowIso,
    updatedAt: nowIso,
    expiresAt,
    renewedCount: 0,
    views: 0,
    reports: [],
  };

  const all = readListings();
  all.unshift(record);
  writeListings(all);
  return toPublicListing(record, input.authorUid);
}

export function renewListing(
  id: string,
  actor: { uid: string; isAdmin: boolean }
): PublicListing {
  const all = readListings();
  const idx = all.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error('Anunțul nu a fost găsit.');
  const target = all[idx];
  if (!actor.isAdmin && target.authorUid !== actor.uid) {
    throw new Error('Doar autorul anunțului sau un administrator poate reînnoi acest anunț.');
  }

  const now = new Date();
  target.expiresAt = new Date(now.getTime() + THIRTY_DAYS_MS).toISOString();
  target.updatedAt = now.toISOString();
  target.renewedCount = (target.renewedCount || 0) + 1;
  all[idx] = target;
  writeListings(all);
  return toPublicListing(target, actor.uid);
}

export function reportListing(id: string, reason: string, reporterUid?: string): void {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 4) {
    throw new Error('Te rugăm să descrii motivul raportării (minim 4 caractere).');
  }
  const all = readListings();
  const idx = all.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error('Anunțul nu a fost găsit.');
  const target = all[idx];
  target.reports = Array.isArray(target.reports) ? target.reports : [];
  target.reports.unshift({
    id: crypto.randomBytes(4).toString('hex'),
    reason: cleanReason,
    createdAt: new Date().toISOString(),
    reporterUid,
  });
  target.reports = target.reports.slice(0, 25);
  all[idx] = target;
  writeListings(all);
}

export function adminUpdateListing(
  id: string,
  patch: {
    status?: ListingStatus;
    promoted?: boolean;
    title?: string;
    description?: string;
    price?: number;
    currency?: ListingCurrency;
    category?: string;
    city?: string;
    phone?: string;
    clearReports?: boolean;
  }
): AdminListing {
  const all = readListings();
  const idx = all.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error('Anunțul nu a fost găsit.');
  const target = all[idx];

  if (patch.status && ['pending', 'approved', 'rejected'].includes(patch.status)) {
    target.status = patch.status;
  }
  if (typeof patch.promoted === 'boolean') {
    target.promoted = patch.promoted;
  }
  if (typeof patch.title === 'string' && patch.title.trim().length >= 5) {
    target.title = patch.title.trim().slice(0, 120);
  }
  if (typeof patch.description === 'string' && patch.description.trim().length >= 10) {
    target.description = patch.description.trim().slice(0, 3000);
  }
  if (typeof patch.price === 'number' && Number.isFinite(patch.price) && patch.price >= 0) {
    target.price = Math.round(patch.price);
  }
  if (patch.currency === 'RON' || patch.currency === 'EUR') {
    target.currency = patch.currency;
  }
  if (typeof patch.category === 'string' && patch.category.trim()) {
    target.category = normalizeCategory(patch.category);
  }
  if (typeof patch.city === 'string' && patch.city.trim()) {
    target.city = normalizeCity(patch.city);
  }
  if (typeof patch.phone === 'string' && patch.phone.trim()) {
    target.phone = sanitizePhone(patch.phone);
  }
  if (patch.clearReports) {
    target.reports = [];
  }

  target.updatedAt = new Date().toISOString();
  all[idx] = target;
  writeListings(all);
  return toAdminListing(target);
}

export function deleteListing(
  id: string,
  actor: { uid: string; isAdmin: boolean }
): boolean {
  const all = readListings();
  const idx = all.findIndex((item) => item.id === id);
  if (idx === -1) return false;
  const target = all[idx];
  if (!actor.isAdmin && target.authorUid !== actor.uid) {
    throw new Error('Nu ai permisiunea să ștergi acest anunț.');
  }

  all.splice(idx, 1);
  writeListings(all);

  // Clean up local uploaded listing images if no other listing references them
  const stillUsed = new Set(all.flatMap((l) => l.images));
  for (const imgUrl of target.images) {
    const match = imgUrl.match(/^\/api\/listings\/image\/([a-z0-9_-]+\.webp)$/i);
    if (match && !stillUsed.has(imgUrl)) {
      const filePath = path.join(LISTING_IMAGES_DIR, match[1]);
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {}
    }
  }
  return true;
}
