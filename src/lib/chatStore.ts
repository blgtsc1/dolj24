import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { containsProfanity } from './slugify';
import {
  CHAT_REACTIONS,
  CHAT_ROOMS,
  type ChatMessageRecord,
  type ChatPinnedMessage,
  type ChatReactionEmoji,
  type ChatReportRecord,
  type ChatRoomId,
  type ModeratedUserRecord,
  type OnlineUserItem,
} from './communityShared';

interface ChatDatabase {
  pinnedByRoom: Partial<Record<ChatRoomId, ChatPinnedMessage | null>>;
  messages: ChatMessageRecord[];
  reports: ChatReportRecord[];
  moderatedUsers: Record<string, ModeratedUserRecord>;
}

interface PresenceEntry extends OnlineUserItem {
  lastSeen: number;
}

interface ChatRuntimeHub {
  emitter: EventEmitter;
  presence: Map<string, PresenceEntry>;
  lastMessageAt: Map<string, number>;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const CHAT_FILE = path.join(DATA_DIR, 'community-chat.json');
const MAX_MESSAGES_PER_ROOM = 200;
const PRESENCE_TTL_MS = 45_000;
const RATE_LIMIT_MS = 3_000;

const globalHubKey = '__dolj24ChatHub';
function getHub(): ChatRuntimeHub {
  const g = globalThis as unknown as Record<string, ChatRuntimeHub | undefined>;
  if (!g[globalHubKey]) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    g[globalHubKey] = {
      emitter,
      presence: new Map<string, PresenceEntry>(),
      lastMessageAt: new Map<string, number>(),
    };
  }
  return g[globalHubKey]!;
}

export function isValidChatRoom(raw: string): raw is ChatRoomId {
  return CHAT_ROOMS.some((r) => r.id === raw);
}

function makeSeedDb(): ChatDatabase {
  const now = Date.now();
  const iso = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();

  return {
    pinnedByRoom: {
      general: {
        text: 'Bun venit în Chatul Live Dolj24! Discutăm civilizat despre Craiova, Dolj, trafic, sport și comunitate.',
        authorName: 'Redacția Dolj24',
        updatedAt: iso(60),
      },
      sport: {
        text: 'Hai Știința! Comentați live meciurile Universității Craiova și rezultatele din SuperLiga.',
        authorName: 'Redacția Dolj24',
        updatedAt: iso(60),
      },
    },
    messages: [
      {
        id: 'seed-msg-1',
        room: 'general',
        authorUid: 'seed-admin',
        authorName: 'Redacția Dolj24',
        authorRole: 'admin',
        text: 'Bună dimineața, Craiova și Dolj! Ce noutăți sunt prin cartierele voastre azi?',
        replyTo: null,
        reactions: { '👍': ['seed-1'], '❤️': ['seed-2'], '😂': [] },
        createdAt: iso(35),
      },
      {
        id: 'seed-msg-2',
        room: 'discutii-locale',
        authorUid: 'seed-admin',
        authorName: 'Redacția Dolj24',
        authorRole: 'admin',
        text: 'Aici puteți semnala în timp real blocaje în trafic, lucrări sau întreruperi de apă/curent din Dolj.',
        replyTo: null,
        reactions: { '👍': ['seed-1'], '❤️': [], '😂': [] },
        createdAt: iso(25),
      },
      {
        id: 'seed-msg-3',
        room: 'sport',
        authorUid: 'seed-admin',
        authorName: 'Redacția Dolj24',
        authorRole: 'admin',
        text: 'Pronosticuri pentru următorul meci al Universității Craiova pe Ion Oblemenco?',
        replyTo: null,
        reactions: { '👍': ['seed-1'], '❤️': ['seed-2'], '😂': [] },
        createdAt: iso(15),
      },
    ],
    reports: [],
    moderatedUsers: {},
  };
}

function writeDb(db: ChatDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${CHAT_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, CHAT_FILE);
}

function readDb(): ChatDatabase {
  try {
    if (fs.existsSync(CHAT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8')) as ChatDatabase;
      if (parsed && Array.isArray(parsed.messages)) {
        return {
          pinnedByRoom: parsed.pinnedByRoom || {},
          messages: parsed.messages,
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          moderatedUsers: parsed.moderatedUsers || {},
        };
      }
    }
  } catch {}
  const seeded = makeSeedDb();
  writeDb(seeded);
  return seeded;
}

function emitEvent(event: { type: string; room?: ChatRoomId; payload: unknown }) {
  getHub().emitter.emit('chat-event', event);
}

export function subscribeChatEvents(
  listener: (event: { type: string; room?: ChatRoomId; payload: unknown }) => void
): () => void {
  const emitter = getHub().emitter;
  emitter.on('chat-event', listener);
  return () => {
    emitter.off('chat-event', listener);
  };
}

function prunePresence(): OnlineUserItem[] {
  const hub = getHub();
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [k, v] of hub.presence.entries()) {
    if (v.lastSeen < cutoff) hub.presence.delete(k);
  }
  return Array.from(hub.presence.values())
    .sort((a, b) => {
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (b.role === 'admin' && a.role !== 'admin') return 1;
      return b.lastSeen - a.lastSeen;
    })
    .map(({ id, name, role, photoUrl, room }) => ({ id, name, role, photoUrl, room }));
}

export function heartbeatPresence(entry: OnlineUserItem): OnlineUserItem[] {
  const hub = getHub();
  hub.presence.set(entry.id, { ...entry, lastSeen: Date.now() });
  const list = prunePresence();
  emitEvent({ type: 'presence', payload: list });
  return list;
}

export function getOnlineUsers(): OnlineUserItem[] {
  return prunePresence();
}

export function getUserModerationStatus(uid: string): ModeratedUserRecord | null {
  const db = readDb();
  const rec = db.moderatedUsers[uid];
  if (!rec) return null;
  if (rec.until && new Date(rec.until).getTime() < Date.now()) {
    delete db.moderatedUsers[uid];
    writeDb(db);
    return null;
  }
  return rec;
}

export function getRoomSnapshot(room: ChatRoomId, limit = 80): {
  room: ChatRoomId;
  pinned: ChatPinnedMessage | null;
  messages: ChatMessageRecord[];
  onlineUsers: OnlineUserItem[];
  roomCounts: Record<ChatRoomId, number>;
} {
  const db = readDb();
  const roomMessages = db.messages.filter((m) => m.room === room).slice(-limit);
  const roomCounts = {} as Record<ChatRoomId, number>;
  for (const r of CHAT_ROOMS) {
    roomCounts[r.id] = db.messages.filter((m) => m.room === r.id).length;
  }
  return {
    room,
    pinned: db.pinnedByRoom[room] || null,
    messages: roomMessages,
    onlineUsers: prunePresence(),
    roomCounts,
  };
}

export function getHomeChatPreview(limit = 4): {
  messages: ChatMessageRecord[];
  onlineCount: number;
} {
  const db = readDb();
  const latest = [...db.messages]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
  return {
    messages: latest,
    onlineCount: Math.max(1, prunePresence().length),
  };
}

export function postChatMessage(input: {
  room: ChatRoomId;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  isAdmin: boolean;
  text: string;
  replyToId?: string;
}): ChatMessageRecord {
  const mod = getUserModerationStatus(input.authorUid);
  if (mod && !input.isAdmin) {
    if (mod.type === 'banned') {
      throw new Error(
        `Contul tău este blocat pe chat${mod.reason ? ` (${mod.reason})` : ''}.`
      );
    }
    throw new Error(
      `Ai restricție temporară (mute) pe chat${mod.until ? ` până la ${mod.until.slice(0, 16).replace('T', ' ')}` : ''}.`
    );
  }

  const hub = getHub();
  const now = Date.now();
  const lastAt = hub.lastMessageAt.get(input.authorUid) || 0;
  if (!input.isAdmin && now - lastAt < RATE_LIMIT_MS) {
    const waitSec = Math.ceil((RATE_LIMIT_MS - (now - lastAt)) / 1000);
    const err = new Error(`Anti-spam: așteaptă ${waitSec}s înainte de următorul mesaj.`);
    (err as Error & { status?: number }).status = 429;
    throw err;
  }

  const text = input.text.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (text.length < 1) {
    throw new Error('Mesajul nu poate fi gol.');
  }
  if (containsProfanity(text)) {
    throw new Error('Mesajul conține cuvinte interzise de regulamentul comunității.');
  }

  const db = readDb();
  let replyTo: ChatMessageRecord['replyTo'] = null;
  if (input.replyToId) {
    const ref = db.messages.find((m) => m.id === input.replyToId && m.room === input.room);
    if (ref) {
      replyTo = {
        id: ref.id,
        authorName: ref.authorName,
        text: ref.text.slice(0, 120),
      };
    }
  }

  const msg: ChatMessageRecord = {
    id: `msg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    room: input.room,
    authorUid: input.authorUid,
    authorName: input.authorName.trim().slice(0, 60) || 'Cititor Dolj24',
    authorPhoto: input.authorPhoto || '',
    authorRole: input.isAdmin ? 'admin' : 'cititor',
    text,
    replyTo,
    reactions: { '👍': [], '❤️': [], '😂': [] },
    createdAt: new Date(now).toISOString(),
  };

  hub.lastMessageAt.set(input.authorUid, now);

  db.messages.push(msg);
  // Trim oldest per room
  const kept: ChatMessageRecord[] = [];
  for (const r of CHAT_ROOMS) {
    kept.push(...db.messages.filter((m) => m.room === r.id).slice(-MAX_MESSAGES_PER_ROOM));
  }
  kept.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  db.messages = kept;
  writeDb(db);

  emitEvent({ type: 'message', room: msg.room, payload: msg });
  return msg;
}

export function toggleMessageReaction(input: {
  messageId: string;
  emoji: ChatReactionEmoji;
  userUid: string;
}): ChatMessageRecord {
  if (!CHAT_REACTIONS.includes(input.emoji)) {
    throw new Error('Reacție invalidă.');
  }
  const db = readDb();
  const target = db.messages.find((m) => m.id === input.messageId);
  if (!target) throw new Error('Mesajul nu a fost găsit.');

  if (!target.reactions) {
    target.reactions = { '👍': [], '❤️': [], '😂': [] };
  }
  const list = Array.isArray(target.reactions[input.emoji]) ? target.reactions[input.emoji] : [];
  const idx = list.indexOf(input.userUid);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(input.userUid);
  }
  target.reactions[input.emoji] = list;
  writeDb(db);

  emitEvent({ type: 'reaction', room: target.room, payload: target });
  return target;
}

export function reportChatMessage(input: {
  messageId: string;
  reason: string;
  reporterName: string;
}): void {
  const cleanReason = input.reason.trim().slice(0, 240);
  if (cleanReason.length < 3) {
    throw new Error('Scrie motivul raportării (minim 3 caractere).');
  }
  const db = readDb();
  const msg = db.messages.find((m) => m.id === input.messageId);
  if (!msg) throw new Error('Mesajul nu mai există.');

  db.reports.unshift({
    id: `rep_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    room: msg.room,
    messageId: msg.id,
    messageText: msg.text.slice(0, 240),
    messageAuthorUid: msg.authorUid,
    messageAuthorName: msg.authorName,
    reason: cleanReason,
    reporterName: input.reporterName.slice(0, 60),
    createdAt: new Date().toISOString(),
  });
  db.reports = db.reports.slice(0, 100);
  writeDb(db);
}

export function deleteChatMessage(
  messageId: string,
  actor: { uid: string; isAdmin: boolean }
): { room: ChatRoomId; id: string } {
  const db = readDb();
  const idx = db.messages.findIndex((m) => m.id === messageId);
  if (idx === -1) throw new Error('Mesajul nu a fost găsit.');
  const target = db.messages[idx];
  if (!actor.isAdmin && target.authorUid !== actor.uid) {
    throw new Error('Nu poți șterge mesajul altui utilizator.');
  }

  db.messages.splice(idx, 1);
  db.reports = db.reports.filter((r) => r.messageId !== messageId);
  writeDb(db);

  emitEvent({ type: 'delete', room: target.room, payload: { id: target.id, room: target.room } });
  return { room: target.room, id: target.id };
}

export function setPinnedRoomMessage(input: {
  room: ChatRoomId;
  text: string | null;
  authorName: string;
  messageId?: string;
}): ChatPinnedMessage | null {
  const db = readDb();
  const clean = input.text ? input.text.trim().slice(0, 320) : '';
  const pinned: ChatPinnedMessage | null = clean
    ? {
        text: clean,
        authorName: input.authorName.slice(0, 60),
        messageId: input.messageId,
        updatedAt: new Date().toISOString(),
      }
    : null;

  db.pinnedByRoom[input.room] = pinned;
  writeDb(db);

  emitEvent({ type: 'pin', room: input.room, payload: { room: input.room, pinned } });
  return pinned;
}

export function moderateChatUser(input: {
  uid: string;
  name: string;
  action: 'mute' | 'ban' | 'unban';
  hours?: number;
  reason?: string;
}): Record<string, ModeratedUserRecord> {
  const db = readDb();
  const uid = input.uid.trim();
  if (!uid) throw new Error('UID utilizator lipsă.');

  if (input.action === 'unban') {
    delete db.moderatedUsers[uid];
  } else {
    const until =
      input.action === 'mute'
        ? new Date(Date.now() + Math.max(1, input.hours || 24) * 3600_000).toISOString()
        : null;
    db.moderatedUsers[uid] = {
      uid,
      name: (input.name || uid).slice(0, 60),
      type: input.action === 'ban' ? 'banned' : 'muted',
      until,
      reason: (input.reason || 'Încălcare regulament comunitate').slice(0, 200),
      createdAt: new Date().toISOString(),
    };
  }
  writeDb(db);
  return db.moderatedUsers;
}

export function dismissChatReport(reportId: string): void {
  const db = readDb();
  db.reports = db.reports.filter((r) => r.id !== reportId);
  writeDb(db);
}

export function getAdminChatOverview(): {
  pinnedByRoom: Partial<Record<ChatRoomId, ChatPinnedMessage | null>>;
  recentMessages: ChatMessageRecord[];
  reports: ChatReportRecord[];
  moderatedUsers: ModeratedUserRecord[];
  onlineUsers: OnlineUserItem[];
} {
  const db = readDb();
  const recentMessages = [...db.messages]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 100);
  return {
    pinnedByRoom: db.pinnedByRoom,
    recentMessages,
    reports: db.reports,
    moderatedUsers: Object.values(db.moderatedUsers),
    onlineUsers: prunePresence(),
  };
}
