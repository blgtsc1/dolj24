import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import { ListingsCatalogClient } from '@/components/ListingsCatalogClient';
import { queryPublicListings } from '@/src/lib/listingsStore';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Anunțuri Dolj — Craiova, Calafat, Băilești, Filiași',
  description:
    'Anunțuri gratuite în Craiova și județul Dolj: imobiliare, auto, locuri de muncă, servicii, electronice, casă și grădină, animale și necrologuri.',
  alternates: {
    canonical: buildCanonicalUrl('/anunturi'),
  },
};

export default async function AnunturiPage() {
  const initialData = queryPublicListings({ page: 1, limit: 12, sort: 'newest' });

  return (
    <SiteShell>
      <ListingsCatalogClient initialData={initialData} />
    </SiteShell>
  );
}
