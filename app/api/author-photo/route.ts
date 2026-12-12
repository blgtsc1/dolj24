import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

const CANDIDATES = [
  { file: path.join(process.cwd(), 'data', 'enache-silviu.jpg'), type: 'image/jpeg' },
  { file: path.join(process.cwd(), 'data', 'enache-silviu.jpeg'), type: 'image/jpeg' },
  { file: path.join(process.cwd(), 'data', 'enache-silviu.png'), type: 'image/png' },
  { file: path.join(process.cwd(), 'data', 'enache-silviu.webp'), type: 'image/webp' },
  { file: path.join(process.cwd(), 'public', 'enache-silviu.jpg'), type: 'image/jpeg' },
  { file: path.join(process.cwd(), 'public', 'enache-silviu.png'), type: 'image/png' },
];

export async function GET() {
  for (const c of CANDIDATES) {
    if (fs.existsSync(c.file)) {
      const buf = fs.readFileSync(c.file);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': c.type,
          'Cache-Control': 'public, max-age=300, must-revalidate',
        },
      });
    }
  }
  return new NextResponse('Not found', { status: 404 });
}
