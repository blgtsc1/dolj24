import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import { CommunityForumClient } from '@/components/CommunityForumClient';
import { listForumTopics } from '@/src/lib/forumStore';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Forum Discuții — Comunitatea Dolj24',
  description:
    'Forumul cititorilor din Craiova și județul Dolj: administrație & urbanism, mobilitate & mediu, recomandări locale, sport și educație.',
  alternates: {
    canonical: buildCanonicalUrl('/comunitate/forum'),
  },
};

export default async function ForumPage() {
  const initialTopics = listForumTopics();
  return (
    <SiteShell>
      <CommunityForumClient initialTopics={initialTopics} />
    </SiteShell>
  );
}
