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
  const target = poll.options.find((o) => o.id === optionId);
  if (!target) return null;
  target.votes += 1;
  poll.updatedAt = new Date().toISOString();
  writePoll(poll);
  return poll;
}
