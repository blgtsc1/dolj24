import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, 'data', 'morning-briefing.json');
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

let published = [];
const MIRROR_FILE = path.join(ROOT, 'data', 'firestore-mirror.json');
if (fs.existsSync(MIRROR_FILE)) {
  try {
    const m = JSON.parse(fs.readFileSync(MIRROR_FILE, 'utf8'));
    const arr = Array.isArray(m.articles) ? m.articles : [];
    published = arr
      .filter((a) => a && a.status === 'published' && a.title && a.slug)
      .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime())
      .slice(0, 8);
  } catch (e) {
    console.warn('Mirror indisponibil, încerc Firestore:', e.message);
  }
}
if (published.length === 0) {
  const cfgPath = path.join(ROOT, 'firebase-applet-config.json');
  const cfg = fs.existsSync(cfgPath)
    ? JSON.parse(fs.readFileSync(cfgPath, 'utf8'))
    : {
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
        firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID || '(default)',
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
        messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
      };
  const fbApp = initializeApp(cfg);
  await signInWithEmailAndPassword(getAuth(fbApp), process.env.BOT_EMAIL, process.env.BOT_PASSWORD);
  const db = getFirestore(fbApp, cfg.firestoreDatabaseId);
  const snap = await getDocs(collection(db, 'articles'));
  published = snap.docs
    .map((d) => d.data())
    .filter((a) => a && a.status === 'published' && a.title && a.slug)
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime())
    .slice(0, 8);
}

const dateRaw = new Intl.DateTimeFormat('ro-RO', {
  timeZone: 'Europe/Bucharest',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date());
const dateLabel = dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1);

let items = published.slice(0, 4).map((a) => ({
  category: String(a.category || 'Actualitate'),
  text: String(a.title),
  slug: String(a.slug),
}));

if (process.env.GEMINI_API_KEY && published.length > 0) {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const feedText = published
      .map((a, i) => `${i + 1}. [${a.category}] slug="${a.slug}" | Titlu: ${a.title} | Rezumat: ${a.excerpt || ''}`)
      .join('\n');

    const prompt = `Ești redactor-șef la Dolj24.com (portal de știri din Craiova și Dolj).
Creează "Rezumatul dimineții în 60 de secunde" cu exact 4 puncte foarte scurte, clare și factuale (maxim 135 caractere per punct) din lista de știri de mai jos.
Prioritizează știrile locale (Dolj, Craiova, Sport/Universitatea Craiova) și include câte 1-2 știri importante naționale/economice.
Păstrează exact slug-ul articolului sursă pentru fiecare punct. NU inventa fapte.

ȘTIRI RECENTE:
${feedText}`;

    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  text: { type: Type.STRING },
                  slug: { type: Type.STRING },
                },
                required: ['category', 'text', 'slug'],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const parsed = JSON.parse(res.text || '{}');
    const validSlugs = new Set(published.map((a) => a.slug));
    if (Array.isArray(parsed.items) && parsed.items.length >= 3) {
      items = parsed.items.slice(0, 5).map((it) => ({
        category: String(it.category || 'Dolj24').slice(0, 30),
        text: String(it.text || '').trim().slice(0, 180),
        slug: validSlugs.has(it.slug) ? it.slug : undefined,
      }));
    }
  } catch (err) {
    console.warn('⚠️ Gemini fallback pentru morning briefing:', err.message);
  }
}

const payload = {
  dateLabel,
  generatedAt: new Date().toISOString(),
  items,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
console.log(`✅ Rezumatul dimineții salvat (${items.length} puncte): ${OUT_FILE}`);
process.exit(0);
