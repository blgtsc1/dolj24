import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type VoteType = 'like' | 'dislike';

interface ArticleReactionRecord {
  likes: number;
  dislikes: number;
  votes: Record<string, VoteType>;
}

interface ReactionsState {
  articles: Record<string, ArticleReactionRecord>;
  loaded: boolean;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'reactions.json');
const HASH_SECRET = process.env.GEMINI_API_KEY?.slice(0, 16) || 'dolj24-reactions-salt';
const globalForReactions = globalThis as unknown as { __doljReactions?: ReactionsState };

function loadFromDisk(store: ReactionsState): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, ArticleReactionRecord>;
    if (parsed && typeof parsed === 'object') {
      store.articles = parsed;
    }
  } catch {
    // Pornim curat
  }
}

function saveToDisk(store: ReactionsState): void {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store.articles), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch {
    // Ignoram erori temporare
  }
}

function getStore(): ReactionsState {
  if (!globalForReactions.__doljReactions) {
    globalForReactions.__doljReactions = {
      articles: {},
      loaded: false,
    };
  }
  const store = globalForReactions.__doljReactions;
  if (!store.loaded) {
    loadFromDisk(store);
    store.loaded = true;
  }
  return store;
}

export function makeVoterHash(ip: string, userAgent: string): string {
  return crypto
    .createHash('sha256')
    .update(`${ip}|${userAgent}|${HASH_SECRET}`)
    .digest('hex')
    .slice(0, 28);
}

export function getArticleReactions(
  slug: string,
  voterHash?: string
): { likes: number; dislikes: number; userVote: VoteType | null } {
  const clean = (slug || '').trim().toLowerCase();
  if (!clean) return { likes: 0, dislikes: 0, userVote: null };

  const store = getStore();
  const rec = store.articles[clean];
  if (!rec) return { likes: 0, dislikes: 0, userVote: null };

  return {
    likes: rec.likes || 0,
    dislikes: rec.dislikes || 0,
    userVote: voterHash ? rec.votes?.[voterHash] ?? null : null,
  };
}

export function voteArticle(
  slug: string,
  voterHash: string,
  vote: VoteType
): { likes: number; dislikes: number; userVote: VoteType | null } {
  const clean = (slug || '').trim().toLowerCase();
  if (!clean || !/^[a-z0-9-]+$/.test(clean)) {
    return { likes: 0, dislikes: 0, userVote: null };
  }

  const store = getStore();
  if (!store.articles[clean]) {
    store.articles[clean] = { likes: 0, dislikes: 0, votes: {} };
  }
  const rec = store.articles[clean];
  const prev = rec.votes[voterHash] ?? null;

  if (prev === vote) {
    delete rec.votes[voterHash];
    if (vote === 'like') rec.likes = Math.max(0, rec.likes - 1);
    else rec.dislikes = Math.max(0, rec.dislikes - 1);
  } else {
    if (prev === 'like') rec.likes = Math.max(0, rec.likes - 1);
    if (prev === 'dislike') rec.dislikes = Math.max(0, rec.dislikes - 1);
    rec.votes[voterHash] = vote;
    if (vote === 'like') rec.likes += 1;
    else rec.dislikes += 1;
  }

  saveToDisk(store);
  return {
    likes: rec.likes,
    dislikes: rec.dislikes,
    userVote: rec.votes[voterHash] ?? null,
  };
}
