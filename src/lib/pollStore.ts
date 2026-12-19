import fs from 'fs';
import path from 'path';

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollRecord {
  id: string;
  question: string;
  active: boolean;
  updatedAt: string;
  options: PollOption[];
}

export interface UpdatePollInput {
  id?: string;
  question: string;
  active: boolean;
  options: Array<{ id?: string; label: string; votes?: number }>;
  resetVotes?: boolean;
  newSession?: boolean;
}

const POLL_FILE = path.join(process.cwd(), 'data', 'poll.json');

const DEFAULT_POLL: PollRecord = {
  id: 'dolj-prioritate-2027',
  question: 'Ce ar trebui să fie prioritatea nr. 1 în Craiova și județul Dolj în perioada următoare?',
  active: true,
  updatedAt: new Date().toISOString(),
  options: [
    { id: 'drumuri', label: 'Infrastructură rutieră, străzi și parcări', votes: 14 },
    { id: 'sanatate', label: 'Modernizarea spitalelor și sănătate', votes: 19 },
    { id: 'transport', label: 'Transport public și spații verzi', votes: 8 },
    { id: 'sport', label: 'Susținerea sportului și a Universității Craiova', votes: 11 },
  ],
};

function slugifyOptionId(input: string, fallback: string): string {
  const cleaned = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

function writePoll(poll: PollRecord): void {
  const dir = path.dirname(POLL_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${POLL_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(poll, null, 2), 'utf8');
  fs.renameSync(tmp, POLL_FILE);
}

export function getActivePoll(): PollRecord {
  try {
    if (fs.existsSync(POLL_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(POLL_FILE, 'utf8')) as PollRecord;
      if (parsed && parsed.id && Array.isArray(parsed.options) && parsed.options.length >= 2) {
        return parsed;
      }
    }
  } catch {}
  writePoll(DEFAULT_POLL);
  return DEFAULT_POLL;
}

export function voteInPoll(optionId: string): PollRecord | null {
  const poll = getActivePoll();
  if (!poll.active) return null;
  const target = poll.options.find((o) => o.id === optionId);
  if (!target) return null;
  target.votes += 1;
  poll.updatedAt = new Date().toISOString();
  writePoll(poll);
  return poll;
}

export function savePoll(input: UpdatePollInput): PollRecord {
  const current = getActivePoll();
  const question = typeof input.question === 'string' ? input.question.trim().slice(0, 240) : '';
  if (!question) {
    throw new Error('Întrebarea sondajului nu poate fi goală.');
  }

  const rawOptions = Array.isArray(input.options) ? input.options : [];
  const filtered = rawOptions
    .map((opt) => ({
      id: typeof opt?.id === 'string' ? opt.id.trim() : '',
      label: typeof opt?.label === 'string' ? opt.label.trim().slice(0, 140) : '',
      votes: opt?.votes,
    }))
    .filter((opt) => opt.label.length > 0);

  if (filtered.length < 2) {
    throw new Error('Sondajul trebuie să aibă cel puțin 2 opțiuni de răspuns.');
  }
  if (filtered.length > 8) {
    throw new Error('Sondajul poate avea cel mult 8 opțiuni de răspuns.');
  }

  const existingVotes = new Map(current.options.map((o) => [o.id, o.votes]));
  const usedIds = new Set<string>();
  const shouldReset = input.resetVotes === true || input.newSession === true;

  const options: PollOption[] = filtered.map((opt, idx) => {
    const baseId = opt.id
      ? slugifyOptionId(opt.id, `opt-${idx + 1}`)
      : slugifyOptionId(opt.label, `opt-${idx + 1}`);
    let uniqueId = baseId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${baseId.slice(0, 36)}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);

    let votes = 0;
    if (!shouldReset) {
      if (typeof opt.votes === 'number' && Number.isFinite(opt.votes)) {
        votes = Math.max(0, Math.floor(opt.votes));
      } else {
        votes = existingVotes.get(uniqueId) ?? 0;
      }
    }

    return {
      id: uniqueId,
      label: opt.label,
      votes,
    };
  });

  let nextId = current.id;
  if (input.newSession === true) {
    nextId = `sondaj-${Date.now().toString(36)}`;
  } else if (typeof input.id === 'string' && input.id.trim()) {
    const sanitizedId = input.id
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    if (sanitizedId) nextId = sanitizedId;
  }

  const nextPoll: PollRecord = {
    id: nextId,
    question,
    active: Boolean(input.active),
    updatedAt: new Date().toISOString(),
    options,
  };

  writePoll(nextPoll);
  return nextPoll;
}
