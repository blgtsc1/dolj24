import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import { CommunityChatClient } from '@/components/CommunityChatClient';
import { getRoomSnapshot } from '@/src/lib/chatStore';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Chat Live Comunitate — Craiova & Dolj',
  description:
    'Discută în timp real cu cititorii din Craiova și județul Dolj pe camerele General, Salutări, Discuții locale, Sport și Piață.',
  alternates: {
    canonical: buildCanonicalUrl('/comunitate'),
  },
};

export default async function ComunitatePage() {
  const initialSnapshot = getRoomSnapshot('general', 80);

  return (
    <SiteShell>
      <CommunityChatClient initialSnapshot={initialSnapshot} />
    </SiteShell>
  );
}
