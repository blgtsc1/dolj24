import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/SiteShell';
import { ForumTopicClient } from '@/components/ForumTopicClient';
import { getForumTopicById } from '@/src/lib/forumStore';
import { buildCanonicalUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const topic = getForumTopicById(id);
  if (!topic) {
    return {
      title: 'Subiect inexistent',
      robots: { index: false, follow: false },
    };
  }
  return {
    title: { absolute: `${topic.title} | Forum Dolj24` },
    description: topic.excerpt,
    alternates: {
      canonical: buildCanonicalUrl(`/comunitate/forum/${topic.id}`),
    },
  };
}

export default async function ForumTopicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const topic = getForumTopicById(id, { incrementView: true });
  if (!topic) notFound();

  return (
    <SiteShell>
      <ForumTopicClient initialTopic={topic} />
    </SiteShell>
  );
}
