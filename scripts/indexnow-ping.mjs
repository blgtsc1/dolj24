import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HOST = (process.env.INDEXNOW_HOST || 'dolj24.com').replace(/^https?:\/\//, '').replace(/\/+$/, '');
const KEY_FILE = path.join(process.cwd(), 'data', 'indexnow-key.txt');

export async function pingIndexNow(urls = []) {
  if (!fs.existsSync(KEY_FILE)) {
    console.warn('⚠️ Lipsește data/indexnow-key.txt');
    return false;
  }
  const key = fs.readFileSync(KEY_FILE, 'utf8').trim();
  const cleanUrls = [...new Set(urls.filter((u) => typeof u === 'string' && u.startsWith(`https://${HOST}/`)))].slice(0, 100);
  if (cleanUrls.length === 0) return false;

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: HOST,
        key,
        keyLocation: `https://${HOST}/${key}.txt`,
        urlList: cleanUrls,
      }),
      signal: AbortSignal.timeout(10000),
    });
    console.log(`🚀 IndexNow ping (${cleanUrls.length} URL-uri) -> HTTP ${res.status}`);
    return res.ok;
  } catch (err) {
    console.warn('⚠️ Eroare IndexNow:', err.message);
    return false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cliUrls = process.argv.slice(2).filter((u) => u.startsWith('http'));
  if (cliUrls.length > 0) {
    await pingIndexNow(cliUrls);
  } else {
    const res = await fetch(`https://${HOST}/sitemap.xml`, { signal: AbortSignal.timeout(10000) });
    const xml = await res.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
    await pingIndexNow(urls);
  }
}
