import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'contact-messages.json');

function readMessages(): ContactMessage[] {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMessages(messages: ContactMessage[]): void {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(messages.slice(0, 500), null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function listContactMessages(): ContactMessage[] {
  return readMessages().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function addContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): ContactMessage {
  const messages = readMessages();
  const entry: ContactMessage = {
    id: `msg-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
    name: input.name.trim().slice(0, 120),
    email: input.email.trim().slice(0, 150),
    phone: (input.phone || '').trim().slice(0, 30),
    subject: input.subject.trim().slice(0, 160),
    message: input.message.trim().slice(0, 3000),
    createdAt: new Date().toISOString(),
    read: false,
  };
  messages.unshift(entry);
  writeMessages(messages);
  return entry;
}

export function markContactMessageRead(id: string, read: boolean): boolean {
  const messages = readMessages();
  const idx = messages.findIndex((m) => m.id === id);
  if (idx === -1) return false;
  messages[idx].read = read;
  writeMessages(messages);
  return true;
}

export function deleteContactMessage(id: string): boolean {
  const messages = readMessages();
  const filtered = messages.filter((m) => m.id !== id);
  if (filtered.length === messages.length) return false;
  writeMessages(filtered);
  return true;
}
