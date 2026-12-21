import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { containsProfanity, slugifyRo } from './slugify';
import { getUserModerationStatus } from './chatStore';
import {
  FORUM_CATEGORIES,
  type ForumCategoryId,
  type ForumReplyRecord,
  type ForumTopicDetail,
  type ForumTopicSummary,
} from './communityShared';

interface StoredForumTopic {
  id: string;
  title: string;
  category: ForumCategoryId;
  content: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole: 'admin' | 'cititor';
  pinned: boolean;
  locked: boolean;
  views: number;
  replies: ForumReplyRecord[];
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const FORUM_FILE = path.join(DATA_DIR, 'community-forum.json');

export function isValidForumCategory(raw: string): raw is ForumCategoryId {
  return FORUM_CATEGORIES.some((c) => c.id === raw);
}

function makeSeedTopics(): StoredForumTopic[] {
  const now = Date.now();
  const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

  return [
    {
      id: 'regulament-si-propuneri-forum-dolj24',
      title: 'Bun venit în Forumul Dolj24 — Propuneri pentru Craiova și județul Dolj',
      category: 'administratie-urbanism',
      content:
        'Acesta este spațiul dedicat discuțiilor structurate ale comunității din Craiova și Dolj.\n\nDeschide subiecte despre proiecte locale, cartiere, trafic, educație, sport sau recomandări utile. Păstrăm discuțiile argumentate și civilizate.',
      authorUid: 'seed-admin',
      authorName: 'Redacția Dolj24',
      authorRole: 'admin',
      pinned: true,
      locked: false,
      views: 64,
      replies: [
        {
          id: 'seed-rep-1',
          authorUid: 'seed-admin',
          authorName: 'Redacția Dolj24',
          authorRole: 'admin',
          content:
            'Dacă aveți propuneri de categorii noi sau subiecte de interes public pentru investigațiile redacției, le puteți scrie direct aici.',
          createdAt: iso(12),
        },
      ],
      createdAt: iso(24),
      updatedAt: iso(12),
      lastActivityAt: iso(12),
    },
    {
      id: 'trafic-si-parcari-craiova-zone-critice',
      title: 'Trafic, parcări și transport public RAT Craiova — unde sunt cele mai mari blocaje?',
      category: 'mobilitate-mediu',
      content:
        'Haideți să centralizăm intersecțiile și bulevardele din Craiova unde se circulă cel mai greu la orele de vârf și ideile concrete pentru fluidizare sau linii RAT mai eficiente.',
      authorUid: 'seed-admin',
      authorName: 'Redacția Dolj24',
      authorRole: 'admin',
      pinned: false,
      locked: false,
      views: 37,
      replies: [],
      createdAt: iso(18),
      updatedAt: iso(18),
      lastActivityAt: iso(18),
    },
    {
      id: 'recomandari-servicii-mesteri-si-locuri-bune-dolj',
      title: 'Recomandări locale verificate: meșteri, service-uri auto și restaurante bune în Craiova',
      category: 'recomandari-locale',
      content:
        'Când aveți nevoie de un electrician, instalator, mecanic bun sau un loc fain de ieșit în weekend prin Craiova și împrejurimi, împărtășiți aici experiențele voastre reale.',
      authorUid: 'seed-admin',
      authorName: 'Redacția Dolj24',
      authorRole: 'admin',
      pinned: false,
      locked: false,
      views: 29,
      replies: [],
      createdAt: iso(9),
      updatedAt: iso(9),
      lastActivityAt: iso(9),
    },
  ];
}

function writeTopics(topics: StoredForumTopic[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FORUM_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(topics, null, 2), 'utf8');
  fs.renameSync(tmp, FORUM_FILE);
}

function readTopics(): StoredForumTopic[] {
  try {
    if (fs.existsSync(FORUM_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FORUM_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed as StoredForumTopic[];
    }
  } catch {}
  const seeded = makeSeedTopics();
  writeTopics(seeded);
  return seeded;
}

function toSummary(t: StoredForumTopic, viewerUid?: string | null): ForumTopicSummary {
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    excerpt: t.content.replace(/\s+/g, ' ').trim().slice(0, 180),
    authorName: t.authorName,
    authorPhoto: t.authorPhoto,
    authorRole: t.authorRole,
    pinned: t.pinned,
    locked: t.locked,
    views: t.views,
    replyCount: t.replies.length,
    createdAt: t.createdAt,
    lastActivityAt: t.lastActivityAt,
    isOwner: Boolean(viewerUid && t.authorUid === viewerUid),
  };
}

function toDetail(t: StoredForumTopic, viewerUid?: string | null): ForumTopicDetail {
  return {
    ...toSummary(t, viewerUid),
    content: t.content,
    replies: t.replies.map((r) => ({
      ...r,
      isOwner: Boolean(viewerUid && r.authorUid === viewerUid),
    })),
  };
}

export function listForumTopics(params?: {
  category?: string;
  q?: string;
  viewerUid?: string | null;
}): ForumTopicSummary[] {
  const all = readTopics();
  const cat = params?.category && isValidForumCategory(params.category) ? params.category : '';
  const qNorm = params?.q ? slugifyRo(params.q).replace(/-/g, ' ') : '';

  return all
    .filter((t) => {
      if (cat && t.category !== cat) return false;
      if (qNorm) {
        const hay = slugifyRo(`${t.title} ${t.content} ${t.authorName}`).replace(/-/g, ' ');
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime();
    })
    .map((t) => toSummary(t, params?.viewerUid));
}

export function listAllForumDetailsForAdmin(): ForumTopicDetail[] {
  return [...readTopics()]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime();
    })
    .map((t) => toDetail(t));
}

export function getForumTopicById(
  id: string,
  options?: { viewerUid?: string | null; incrementView?: boolean }
): ForumTopicDetail | null {
  const all = readTopics();
  const idx = all.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  if (options?.incrementView) {
    all[idx].views = (all[idx].views || 0) + 1;
    writeTopics(all);
  }
  return toDetail(all[idx], options?.viewerUid);
}

export function createForumTopic(input: {
  title: string;
  category: string;
  content: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  isAdmin: boolean;
}): ForumTopicDetail {
  if (!input.isAdmin) {
    const mod = getUserModerationStatus(input.authorUid);
    if (mod) {
      throw new Error(
        mod.type === 'banned'
          ? 'Contul tău este blocat în comunitate.'
          : 'Ai restricție temporară (mute) în comunitate.'
      );
    }
  }

  const title = input.title.trim().slice(0, 140);
  const content = input.content.trim().slice(0, 5000);
  if (title.length < 6) throw new Error('Titlul subiectului trebuie să aibă minim 6 caractere.');
  if (content.length < 15) {
    throw new Error('Conținutul subiectului trebuie să aibă minim 15 caractere.');
  }
  if (!isValidForumCategory(input.category)) {
    throw new Error('Categorie de forum invalidă.');
  }
  if (containsProfanity(`${title} ${content}`)) {
    throw new Error('Textul conține cuvinte interzise de regulamentul comunității.');
  }

  const nowIso = new Date().toISOString();
  const slug = slugifyRo(title).slice(0, 52) || 'subiect';
  const topic: StoredForumTopic = {
    id: `${slug}-${crypto.randomBytes(3).toString('hex')}`,
    title,
    category: input.category,
    content,
    authorUid: input.authorUid,
    authorName: input.authorName.trim().slice(0, 60) || 'Cititor Dolj24',
    authorPhoto: input.authorPhoto || '',
    authorRole: input.isAdmin ? 'admin' : 'cititor',
    pinned: false,
    locked: false,
    views: 1,
    replies: [],
    createdAt: nowIso,
    updatedAt: nowIso,
    lastActivityAt: nowIso,
  };

  const all = readTopics();
  all.unshift(topic);
  writeTopics(all);
  return toDetail(topic, input.authorUid);
}

export function addForumReply(input: {
  topicId: string;
  content: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  isAdmin: boolean;
}): ForumTopicDetail {
  if (!input.isAdmin) {
    const mod = getUserModerationStatus(input.authorUid);
    if (mod) {
      throw new Error(
        mod.type === 'banned'
          ? 'Contul tău este blocat în comunitate.'
          : 'Ai restricție temporară (mute) în comunitate.'
      );
    }
  }

  const all = readTopics();
  const idx = all.findIndex((t) => t.id === input.topicId);
  if (idx === -1) throw new Error('Subiectul nu a fost găsit.');
  const topic = all[idx];

  if (topic.locked && !input.isAdmin) {
    throw new Error('Acest subiect este blocat și nu mai acceptă răspunsuri noi.');
  }

  const content = input.content.trim().slice(0, 3000);
  if (content.length < 2) throw new Error('Răspunsul este prea scurt.');
  if (containsProfanity(content)) {
    throw new Error('Răspunsul conține cuvinte interzise de regulament.');
  }

  const nowIso = new Date().toISOString();
  topic.replies.push({
    id: `rep_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    authorUid: input.authorUid,
    authorName: input.authorName.trim().slice(0, 60) || 'Cititor Dolj24',
    authorPhoto: input.authorPhoto || '',
    authorRole: input.isAdmin ? 'admin' : 'cititor',
    content,
    createdAt: nowIso,
  });
  topic.updatedAt = nowIso;
  topic.lastActivityAt = nowIso;
  all[idx] = topic;
  writeTopics(all);
  return toDetail(topic, input.authorUid);
}

export function adminUpdateForumTopic(
  topicId: string,
  patch: { pinned?: boolean; locked?: boolean; deleteReplyId?: string }
): ForumTopicDetail {
  const all = readTopics();
  const idx = all.findIndex((t) => t.id === topicId);
  if (idx === -1) throw new Error('Subiectul nu a fost găsit.');
  const topic = all[idx];

  if (typeof patch.pinned === 'boolean') topic.pinned = patch.pinned;
  if (typeof patch.locked === 'boolean') topic.locked = patch.locked;
  if (typeof patch.deleteReplyId === 'string' && patch.deleteReplyId) {
    topic.replies = topic.replies.filter((r) => r.id !== patch.deleteReplyId);
  }
  topic.updatedAt = new Date().toISOString();
  all[idx] = topic;
  writeTopics(all);
  return toDetail(topic);
}

export function deleteForumTopic(
  topicId: string,
  actor: { uid: string; isAdmin: boolean }
): boolean {
  const all = readTopics();
  const idx = all.findIndex((t) => t.id === topicId);
  if (idx === -1) return false;
  if (!actor.isAdmin && all[idx].authorUid !== actor.uid) {
    throw new Error('Nu ai permisiunea să ștergi acest subiect.');
  }
  all.splice(idx, 1);
  writeTopics(all);
  return true;
}
