export interface ChatRoomDefinition {
  id: ChatRoomId;
  label: string;
  description: string;
}

export const CHAT_ROOMS = [
  {
    id: 'general',
    label: '# General',
    description: 'Discuții libere pentru cititorii din Craiova și Dolj',
  },
  {
    id: 'salutari',
    label: '# Salutări',
    description: 'Bun venit, prezentări și mesaje de dimineață',
  },
  {
    id: 'discutii-locale',
    label: '# Discuții locale',
    description: 'Trafic, cartiere, administrație, utilități în Dolj',
  },
  {
    id: 'sport',
    label: '# Sport',
    description: 'Universitatea Craiova, SuperLiga și sport local',
  },
  {
    id: 'piata',
    label: '# Piață',
    description: 'Recomandări, cereri și oferte rapide între localnici',
  },
] as const;

export type ChatRoomId = (typeof CHAT_ROOMS)[number]['id'];

export const CHAT_REACTIONS = ['👍', '❤️', '😂'] as const;
export type ChatReactionEmoji = (typeof CHAT_REACTIONS)[number];

export interface ChatReplyRef {
  id: string;
  authorName: string;
  text: string;
}

export interface ChatMessageRecord {
  id: string;
  room: ChatRoomId;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole: 'admin' | 'cititor';
  text: string;
  replyTo?: ChatReplyRef | null;
  reactions: Record<ChatReactionEmoji, string[]>;
  createdAt: string;
}

export interface ChatPinnedMessage {
  text: string;
  authorName: string;
  messageId?: string;
  updatedAt: string;
}

export interface ChatReportRecord {
  id: string;
  room: ChatRoomId;
  messageId: string;
  messageText: string;
  messageAuthorUid: string;
  messageAuthorName: string;
  reason: string;
  reporterName: string;
  createdAt: string;
}

export interface ModeratedUserRecord {
  uid: string;
  name: string;
  type: 'muted' | 'banned';
  until: string | null;
  reason: string;
  createdAt: string;
}

export interface OnlineUserItem {
  id: string;
  name: string;
  role: 'admin' | 'cititor' | 'vizitator';
  photoUrl?: string;
  room: ChatRoomId;
}

export const FORUM_CATEGORIES = [
  {
    id: 'administratie-urbanism',
    label: 'Administrație & Urbanism',
    description: 'Proiecte locale, străzi, parcuri, buget și decizii publice',
  },
  {
    id: 'mobilitate-mediu',
    label: 'Mobilitate & Mediu',
    description: 'Trafic, transport public RAT, parcări, spații verzi și calitate aer',
  },
  {
    id: 'recomandari-locale',
    label: 'Recomandări locale',
    description: 'Meșteri, medici, restaurante, servicii și locuri bune din Dolj',
  },
  {
    id: 'sport-timp-liber',
    label: 'Sport & Timp liber',
    description: 'Universitatea Craiova, evenimente, concerte și activități în weekend',
  },
  {
    id: 'educatie-comunitate',
    label: 'Educație & Comunitate',
    description: 'Școli, universități, inițiative civice și voluntariat',
  },
] as const;

export type ForumCategoryId = (typeof FORUM_CATEGORIES)[number]['id'];

export interface ForumReplyRecord {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole: 'admin' | 'cititor';
  content: string;
  createdAt: string;
}

export interface ForumTopicSummary {
  id: string;
  title: string;
  category: ForumCategoryId;
  excerpt: string;
  authorName: string;
  authorPhoto?: string;
  authorRole: 'admin' | 'cititor';
  pinned: boolean;
  locked: boolean;
  views: number;
  replyCount: number;
  createdAt: string;
  lastActivityAt: string;
  isOwner?: boolean;
}

export interface ForumTopicDetail extends ForumTopicSummary {
  content: string;
  replies: Array<ForumReplyRecord & { isOwner?: boolean }>;
}

export const CHAT_RULES = [
  'Respectă ceilalți membri — fără insulte, amenințări sau limbaj licențios.',
  'Fără spam, linkuri înșelătoare sau mesaje repetitive (limită 1 mesaj la 3 secunde).',
  'Nu publica date personale (CNP, adrese private, numere fără acord).',
  'Păstrează discuțiile relevante pentru camera aleasă.',
  'Moderatorii pot șterge mesaje sau restricționa conturile care încalcă regulile.',
] as const;
