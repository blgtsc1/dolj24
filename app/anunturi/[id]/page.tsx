import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/SiteShell';
import { ListingDetailClient } from '@/components/ListingDetailClient';
import { getListingDetail } from '@/src/lib/listingsStore';
import { buildCanonicalUrl } from '@/src/lib/slugify';
import { formatListingPrice } from '@/src/lib/listingsShared';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const detail = getListingDetail(id);
  if (!detail) {
    return {
      title: 'Anunț inexistent',
      robots: { index: false, follow: false },
    };
  }
  const { listing } = detail;
  return {
    title: `${listing.title} — ${listing.city} | Anunțuri Dolj`,
    description: `${listing.category} în ${listing.city} · ${formatListingPrice(
      listing.price,
      listing.currency
    )}. ${listing.description.slice(0, 140)}`,
    alternates: {
      canonical: buildCanonicalUrl(`/anunturi/${listing.id}`),
    },
  };
}

export default async function AnuntDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = getListingDetail(id, { incrementView: true });
  if (!detail) {
    notFound();
  }

  return (
    <SiteShell>
      <ListingDetailClient listing={detail.listing} similar={detail.similar} />
    </SiteShell>
  );
}
