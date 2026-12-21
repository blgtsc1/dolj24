export const LISTING_CATEGORIES = [
  'Imobiliare',
  'Auto',
  'Locuri de muncă',
  'Servicii',
  'Electronice',
  'Casă și grădină',
  'Animale',
  'Diverse',
  'Necrologuri',
] as const;

export type ListingCategory = (typeof LISTING_CATEGORIES)[number];

export const DOLJ_CITIES = [
  'Craiova',
  'Calafat',
  'Băilești',
  'Filiași',
  'Segarcea',
  'Bechet',
  'Dăbuleni',
  'Malu Mare',
  'Cârcea',
  'Podari',
  'Ișalnița',
  'Breasta',
  'Pielești',
  'Șimnicu de Sus',
  'Coșoveni',
  'Teasc',
  'Altă localitate din Dolj',
] as const;

export type DoljCity = (typeof DOLJ_CITIES)[number];
export type ListingCurrency = 'RON' | 'EUR';
export type ListingStatus = 'pending' | 'approved' | 'rejected';

export interface ListingReport {
  id: string;
  reason: string;
  createdAt: string;
  reporterUid?: string;
}

export interface PublicListing {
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
  authorName: string;
  isOwner?: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  renewedCount: number;
  views: number;
}

export interface AdminListing extends PublicListing {
  authorUid: string;
  reports: ListingReport[];
}

export function formatListingPrice(price: number, currency: ListingCurrency): string {
  if (!Number.isFinite(price) || price <= 0) return 'Negociabil / Gratuit';
  return `${Math.round(price).toLocaleString('ro-RO')} ${currency}`;
}

export function formatWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) return `40${digits.slice(1)}`;
  return digits;
}
