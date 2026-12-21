import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';
import { addContactMessage } from '@/src/lib/contactStore';
import { checkRateLimit } from '@/src/lib/rateLimit';

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const NEWS_IMG_DIR = path.join(process.cwd(), 'data', 'news-images');

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, 'tips', 4, 15 * 60_000)) {
    return NextResponse.json(
      { error: 'Prea multe trimiteri într-un interval scurt. Încearcă din nou peste câteva minute.' },
      { status: 429, headers: HEADERS }
    );
  }
  try {
    const form = await req.formData();

    // Honeypot anti-spam
    const website = String(form.get('website') || '').trim();
    if (website.length > 0) {
      return NextResponse.json({ ok: true }, { status: 200, headers: HEADERS });
    }

    const title = String(form.get('title') || '').trim().slice(0, 140);
    const locality = String(form.get('locality') || 'Craiova').trim().slice(0, 80);
    const details = String(form.get('details') || '').trim().slice(0, 2600);
    const name = String(form.get('name') || '').trim().slice(0, 100) || 'Cititor Dolj24 (Anonim)';
    const contact = String(form.get('contact') || '').trim().slice(0, 120);

    if (title.length < 4 || details.length < 10) {
      return NextResponse.json(
        { error: 'Te rugăm să scrii un titlu scurt și câteva detalii despre eveniment (minim 10 caractere).' },
        { status: 400, headers: HEADERS }
      );
    }

    let photoUrl = '';
    const file = form.get('photo');
    if (file && typeof file === 'object' && 'arrayBuffer' in file && file.size > 0) {
      if (file.size > 8 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Fotografia depășește limita de 8 MB.' },
          { status: 400, headers: HEADERS }
        );
      }
      const mime = String(file.type || '').toLowerCase();
      if (!mime.startsWith('image/')) {
        return NextResponse.json(
          { error: 'Poți atașa doar fișiere imagine (JPG, PNG, WebP).' },
          { status: 400, headers: HEADERS }
        );
      }
      fs.mkdirSync(NEWS_IMG_DIR, { recursive: true });
      const rawBuf = Buffer.from(await file.arrayBuffer());
      const webpBuf = await sharp(rawBuf)
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
      const fileName = `tip-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}.webp`;
      fs.writeFileSync(path.join(NEWS_IMG_DIR, fileName), webpBuf);
      photoUrl = `https://dolj24.com/api/news-image/${fileName}`;
    }

    const isEmail = contact.includes('@');
    const fullMessage = [
      `Localitate: ${locality}`,
      '',
      details,
      photoUrl ? `\nFotografie atașată: ${photoUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const saved = addContactMessage({
      name,
      email: isEmail ? contact : '',
      phone: isEmail ? '' : contact,
      subject: `[FII REPORTER · ${locality}] ${title}`,
      message: fullMessage,
    });

    return NextResponse.json({ ok: true, id: saved.id, photoUrl }, { status: 201, headers: HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'A apărut o eroare la trimiterea știrii. Încearcă din nou.' },
      { status: 500, headers: HEADERS }
    );
  }
}
