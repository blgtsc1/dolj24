import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';

const NOINDEX_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '::1' || h === '[::1]' || h.endsWith('.local')) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

function isFacebookHost(hostname: string): boolean {
  return /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/i.test(hostname);
}

function decodeEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function extractMeta(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const r1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const r2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const m = html.match(r1) || html.match(r2);
  return m ? decodeEntities(m[1].trim()) : '';
}

function extractJsonLd(html: string): { text: string; image: string; headline: string } {
  const scripts = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  let text = '';
  let image = '';
  let headline = '';

  const inspect = (obj: unknown) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      obj.forEach(inspect);
      return;
    }
    const rec = obj as Record<string, unknown>;
    if (typeof rec.headline === 'string' && !headline) headline = rec.headline;
    if (typeof rec.articleBody === 'string' && rec.articleBody.length > text.length) {
      text = rec.articleBody;
    }
    if (!image && rec.image) {
      if (typeof rec.image === 'string') image = rec.image;
      else if (Array.isArray(rec.image) && typeof rec.image[0] === 'string') image = rec.image[0];
      else if (
        typeof rec.image === 'object' &&
        rec.image !== null &&
        typeof (rec.image as Record<string, unknown>).url === 'string'
      ) {
        image = String((rec.image as Record<string, unknown>).url);
      }
    }
    if (rec['@graph']) inspect(rec['@graph']);
  };

  for (const s of scripts) {
    const inner = s.replace(/^<script[^>]*>|<\/script>$/gi, '').trim();
    try {
      inspect(JSON.parse(inner));
    } catch {}
  }
  return { text, image, headline };
}

function extractFallbackImage(html: string, baseUrl: string): string {
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  const scopes = articleMatch ? [articleMatch[0], html] : [html];
  const badPattern = /(logo|icon|avatar|sprite|pixel|spacer|emoji|badge|spinner|placeholder|1x1|\.svg(\?|$)|\.gif(\?|$)|^data:image)/i;

  for (const scope of scopes) {
    const imgTags = scope.match(/<img[^>]+>/gi) || [];
    for (const tag of imgTags) {
      const srcMatch = tag.match(/(?:data-lazy-src|data-src|src)=["']([^"']+)["']/i);
      if (!srcMatch) continue;
      const candidate = decodeEntities(srcMatch[1].trim());
      if (!candidate || badPattern.test(candidate)) continue;
      try {
        const resolved = new URL(candidate, baseUrl).toString();
        if (/^https?:\/\//i.test(resolved)) return resolved;
      } catch {}
    }
  }
  return '';
}

function extractReadableText(html: string): string {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<(nav|footer|aside|header)[\s\S]*?<\/\1>/gi, ' ');

  const articleMatch = cleaned.match(/<article[\s\S]*?<\/article>/i);
  const scope = articleMatch ? articleMatch[0] : cleaned;

  const paragraphs = Array.from(scope.matchAll(/<(p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi))
    .map((m) => decodeEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))
    .filter((t) => t.length > 25);

  if (paragraphs.length >= 3) {
    return paragraphs.join('\n\n');
  }

  return decodeEntities(scope.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

async function fetchHtml(url: string, userAgent: string) {
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: {
      'User-Agent': userAgent,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.8',
    },
  });
  const html = res.ok ? (await res.text()).slice(0, 600000) : '';
  return { ok: res.ok, status: res.status, html, finalUrl: res.url || url };
}


type ExtractedVideoType = 'youtube' | 'mp4' | 'hls' | 'embed' | '';

function isJunkVideoUrl(u: string): boolean {
  if (!u) return true;
  return /doubleclick|googlesyndication|imasdk|adservice|prebid|banner|advert|cookie|consent|tracking|pixel|plugins\/like\.php|googletagmanager/i.test(u);
}

function normalizeVideoUrl(raw: unknown, baseUrl: string): string {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const clean = raw.replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
    if (!clean || clean === 'about:blank' || clean.startsWith('data:') || clean.startsWith('blob:')) return '';
    return new URL(clean, baseUrl).href;
  } catch {
    return '';
  }
}

function extractYoutubeIdFromUrl(u: string): string | null {
  const m = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return m ? m[1] : null;
}

function extractVideoFromHtml(html: string, baseUrl: string): { videoUrl: string; videoType: ExtractedVideoType } {
  if (!html) return { videoUrl: '', videoType: '' };
  const mainHtml = html.replace(/<(header|footer|nav|aside)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  // 1. JSON-LD VideoObject
  const ldMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const nodes: Record<string, unknown>[] = [];
      const walk = (n: unknown) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        const obj = n as Record<string, unknown>;
        nodes.push(obj);
        if (obj['@graph']) walk(obj['@graph']);
        if (obj.video) walk(obj.video);
      };
      walk(parsed);
      for (const node of nodes) {
        const typeStr = Array.isArray(node['@type']) ? node['@type'].join(',') : String(node['@type'] || '');
        if (!/VideoObject/i.test(typeStr)) continue;
        const cUrl = normalizeVideoUrl(node.contentUrl, baseUrl);
        if (cUrl && !isJunkVideoUrl(cUrl)) {
          if (/\.m3u8(\?|$)/i.test(cUrl)) return { videoUrl: cUrl, videoType: 'hls' };
          if (/\.(mp4|webm)(\?|$)/i.test(cUrl)) return { videoUrl: cUrl, videoType: 'mp4' };
        }
        const eUrl = normalizeVideoUrl(node.embedUrl, baseUrl);
        if (eUrl && !isJunkVideoUrl(eUrl)) {
          const ytId = extractYoutubeIdFromUrl(eUrl);
          if (ytId) return { videoUrl: `https://www.youtube.com/embed/${ytId}`, videoType: 'youtube' };
          if (/\.m3u8(\?|$)/i.test(eUrl)) return { videoUrl: eUrl, videoType: 'hls' };
          if (/\.(mp4|webm)(\?|$)/i.test(eUrl)) return { videoUrl: eUrl, videoType: 'mp4' };
        }
      }
    } catch {}
  }

  // 2. Tag-uri <iframe> (inclusiv lazy-load data-litespeed-src / data-lazy-src / data-src)
  const iframeTags = mainHtml.match(/<iframe\b[^>]*>/gi) || [];
  for (const tag of iframeTags) {
    const attrs = [...tag.matchAll(/\b(?:data-litespeed-src|data-lazy-src|data-src|src)=["']([^"']+)["']/gi)];
    for (const a of attrs) {
      const u = normalizeVideoUrl(a[1], baseUrl);
      if (!u || isJunkVideoUrl(u)) continue;
      const ytId = extractYoutubeIdFromUrl(u);
      if (ytId) return { videoUrl: `https://www.youtube.com/embed/${ytId}`, videoType: 'youtube' };
      if (/player\.vimeo\.com\/video\/|facebook\.com\/plugins\/video\.php|dailymotion\.com\/embed\/video\/|rumble\.com\/embed\//i.test(u)) {
        return { videoUrl: u, videoType: 'embed' };
      }
    }
  }

  // 3. YouTube embed/shorts/youtu.be oriunde în corpul articolului
  const ytRaw = mainHtml.match(/(?:https?:)?\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  if (ytRaw) {
    return { videoUrl: `https://www.youtube.com/embed/${ytRaw[1]}`, videoType: 'youtube' };
  }

  // 4. Meta og:video / twitter:player:stream
  const metaVid =
    html.match(/<meta[^>]+(?:property|name)=["'](?:og:video:secure_url|og:video:url|og:video|twitter:player:stream)["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:video:secure_url|og:video:url|og:video|twitter:player:stream)["']/i);
  if (metaVid) {
    const u = normalizeVideoUrl(metaVid[1], baseUrl);
    if (u && !isJunkVideoUrl(u)) {
      const ytId = extractYoutubeIdFromUrl(u);
      if (ytId) return { videoUrl: `https://www.youtube.com/embed/${ytId}`, videoType: 'youtube' };
      if (/\.m3u8(\?|$)/i.test(u)) return { videoUrl: u, videoType: 'hls' };
      if (/\.(mp4|webm)(\?|$)/i.test(u)) return { videoUrl: u, videoType: 'mp4' };
    }
  }

  // 5. Stream direct .m3u8 / .mp4
  const directMedia = mainHtml.match(/https?:\\?\/\\?\/[^"'\s<>\\]+\.(?:m3u8|mp4)(?:\?[^"'\s<>\\]*)?/gi) || [];
  for (const raw of directMedia) {
    const u = normalizeVideoUrl(raw, baseUrl);
    if (!u || isJunkVideoUrl(u)) continue;
    if (/\.m3u8(\?|$)/i.test(u)) return { videoUrl: u, videoType: 'hls' };
    if (/\.mp4(\?|$)/i.test(u)) return { videoUrl: u, videoType: 'mp4' };
  }

  return { videoUrl: '', videoType: '' };
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Lipsește GEMINI_API_KEY pe server.' },
        { status: 503, headers: NOINDEX_HEADERS }
      );
    }

    const body = (await req.json()) as {
      mode?: 'url' | 'text';
      url?: unknown;
      rawText?: unknown;
      sourceLabel?: unknown;
      coverImageUrl?: unknown;
      categories?: Array<{ name?: string; slug?: string }>;
    };

    const mode = body.mode === 'text' ? 'text' : 'url';
    let sourceHost = '';
    let sourceTitle = '';
    let sourceDesc = '';
    let sourceText = '';
    let coverImageUrl = '';
    let videoUrl = '';
    let videoType: ExtractedVideoType = '';

    if (mode === 'text') {
      sourceText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 12000) : '';
      if (sourceText.length < 40) {
        return NextResponse.json(
          { error: 'Textul este prea scurt. Lipește cel puțin 40 de caractere din postare sau comunicat.' },
          { status: 400, headers: NOINDEX_HEADERS }
        );
      }

      sourceHost =
        typeof body.sourceLabel === 'string' && body.sourceLabel.trim()
          ? body.sourceLabel.trim().slice(0, 120)
          : 'Facebook / Comunicat';

      const manualImg = typeof body.coverImageUrl === 'string' ? body.coverImageUrl.trim() : '';
      if (manualImg) {
        try {
          const parsedImg = new URL(manualImg);
          if (['http:', 'https:'].includes(parsedImg.protocol) && !isPrivateHost(parsedImg.hostname)) {
            coverImageUrl = parsedImg.toString();
          }
        } catch {}
      }

      sourceTitle = sourceText.split(/\r?\n/)[0].trim().slice(0, 140);
    } else {
      const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        return NextResponse.json(
          { error: 'Link invalid. Introdu un URL complet (https://...).' },
          { status: 400, headers: NOINDEX_HEADERS }
        );
      }

      if (!['http:', 'https:'].includes(parsedUrl.protocol) || isPrivateHost(parsedUrl.hostname)) {
        return NextResponse.json(
          { error: 'URL nepermis.' },
          { status: 400, headers: NOINDEX_HEADERS }
        );
      }

      const isFb = isFacebookHost(parsedUrl.hostname);
      const browserUa =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
      const fbCrawlerUa = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

      let fetched = await fetchHtml(parsedUrl.toString(), isFb ? fbCrawlerUa : browserUa);
      if (isFb && (!fetched.ok || fetched.html.length < 500)) {
        fetched = await fetchHtml(parsedUrl.toString(), browserUa);
      }

      if (!fetched.ok) {
        return NextResponse.json(
          {
            error: isFb
              ? 'Facebook a blocat preluarea automată. Schimbă pe tab-ul „Din text (Facebook / Comunicat)” și lipește textul postării.'
              : `Site-ul sursă a răspuns cu eroarea HTTP ${fetched.status} (posibil blocat anti-bot).`,
          },
          { status: 422, headers: NOINDEX_HEADERS }
        );
      }

      const { html, finalUrl } = fetched;
      let parsedFinalUrl: URL;
      try {
        parsedFinalUrl = new URL(finalUrl);
      } catch {
        return NextResponse.json(
          { error: 'URL final invalid după redirecționare.' },
          { status: 400, headers: NOINDEX_HEADERS }
        );
      }
      if (!['http:', 'https:'].includes(parsedFinalUrl.protocol) || isPrivateHost(parsedFinalUrl.hostname)) {
        return NextResponse.json(
          { error: 'Redirecționare către o adresă nepermisă.' },
          { status: 400, headers: NOINDEX_HEADERS }
        );
      }
      sourceHost = parsedFinalUrl.hostname.replace(/^www\./, '');

      const jsonLd = extractJsonLd(html);
      const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
      sourceTitle =
        extractMeta(html, 'og:title') ||
        extractMeta(html, 'twitter:title') ||
        jsonLd.headline ||
        decodeEntities(titleTag.replace(/\s+/g, ' ').trim());

      sourceDesc = extractMeta(html, 'og:description') || extractMeta(html, 'description');

      coverImageUrl =
        extractMeta(html, 'og:image') ||
        extractMeta(html, 'twitter:image') ||
        jsonLd.image ||
        extractFallbackImage(html, finalUrl) ||
        '';

      if (coverImageUrl) {
        try {
          coverImageUrl = new URL(coverImageUrl, finalUrl).toString();
        } catch {
          coverImageUrl = '';
        }
      }

      const extractedVideo = extractVideoFromHtml(html, finalUrl);
      videoUrl = extractedVideo.videoUrl;
      videoType = extractedVideo.videoType;

      const readable = extractReadableText(html);
      const fbLoginWall = /(log in|log into facebook|conectează-te la facebook|create new account|creează un cont nou)/i;

      if (isFb) {
        const cleanDesc = sourceDesc && !fbLoginWall.test(sourceDesc) ? sourceDesc : '';
        const cleanReadable = readable && !fbLoginWall.test(readable) ? readable : '';
        sourceText = (cleanReadable.length > cleanDesc.length ? cleanReadable : cleanDesc).slice(0, 12000);
        if (sourceText.length < 40) {
          return NextResponse.json(
            {
              error:
                'Facebook nu a permis citirea textului complet din acest link. Folosește tab-ul „Din text (Facebook / Comunicat)” și dă copy-paste la textul postării.',
            },
            { status: 422, headers: NOINDEX_HEADERS }
          );
        }
        sourceHost = sourceTitle ? `Facebook (${sourceTitle.slice(0, 60)})` : 'Facebook';
      } else {
        sourceText = (jsonLd.text.length > readable.length ? jsonLd.text : readable).slice(0, 12000);
        if (sourceText.length < 80 && sourceDesc.length < 40) {
          return NextResponse.json(
            {
              error:
                'Nu am putut extrage textul articolului din acest link. Încearcă tab-ul „Din text (Facebook / Comunicat)”.',
            },
            { status: 422, headers: NOINDEX_HEADERS }
          );
        }
      }
    }

    const cats = Array.isArray(body.categories)
      ? body.categories
          .filter((c) => c && typeof c.name === 'string' && typeof c.slug === 'string')
          .map((c) => `${c.slug} (${c.name})`)
      : [];

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const prompt = `Ești redactor-șef la publicația de știri Dolj24 (dolj24.com).
Transformă și rescrie complet informația de mai jos într-o știre originală de presă, în limba română corectă (cu diacritice: ă, â, î, ș, ț), în stil jurnalistic profesionist, clar și obiectiv.
Reguli obligatorii:
- NU copia fraze identice din sursă; reformulează natural, elimină emoji-urile excesive sau hashtag-urile de social media, păstrând 100% acuratețea faptelor, cifrelor, numelor, orelor și citatelor.
- Nu inventa informații care nu apar în textul sursă.
- În câmpul "body" întoarce HTML curat format doar din paragrafe <p>...</p> și eventual subtitluri <h2>...</h2>, fără <h1>, fără <html>, fără inline CSS.
- La finalul "body", adaugă un ultim paragraf discret de atribuire: <p><em>Sursă: ${sourceHost}</em></p>.
- Alege cel mai potrivit categorySlug din lista disponibilă: ${cats.length ? cats.join(', ') : 'local'}.

Sursă: ${sourceHost}
Titlu/Context: ${sourceTitle}
Descriere: ${sourceDesc}
Text sursă:
${sourceText}`;

    const modelsToTry = Array.from(
      new Set([process.env.GEMINI_MODEL, 'gemini-4-hydrogen', 'gemini-2.5-flash'].filter(Boolean) as string[])
    );

    let generatedText = '';
    let lastErr: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            temperature: 0.35,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Titlu jurnalistic captivant în română, max 120 caractere.' },
                excerpt: { type: Type.STRING, description: 'Rezumat / lead de 1-2 propoziții, max 260 caractere.' },
                body: { type: Type.STRING, description: 'Conținutul articolului rescris în HTML (<p> și <h2>).' },
                categorySlug: { type: Type.STRING, description: 'Slug-ul categoriei potrivite din listă.' },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3-6 etichete scurte relevante.',
                },
                metaTitle: { type: Type.STRING, description: 'Titlu SEO max 65 caractere.' },
                metaDescription: { type: Type.STRING, description: 'Descriere SEO max 155 caractere.' },
                coverImageAlt: { type: Type.STRING, description: 'Text alternativ descriptiv pentru imagine.' },
              },
              required: ['title', 'excerpt', 'body', 'categorySlug', 'tags'],
            },
          },
        });
        if (response.text) {
          generatedText = response.text;
          break;
        }
      } catch (e) {
        lastErr = e;
        console.error(`Import AI failed on model ${modelName}:`, e);
      }
    }

    if (!generatedText) {
      console.error('All AI models failed:', lastErr);
      return NextResponse.json(
        { error: 'AI-ul nu a putut procesa știrea în acest moment. Verifică GEMINI_API_KEY / cota.' },
        { status: 502, headers: NOINDEX_HEADERS }
      );
    }

    const parsed = JSON.parse(generatedText) as Record<string, unknown>;
    let htmlBody = typeof parsed.body === 'string' ? parsed.body.trim() : '';
    if (htmlBody && !htmlBody.includes('<p>')) {
      htmlBody = htmlBody
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `<p>${line}</p>`)
        .join('\n');
    }

    return NextResponse.json(
      {
        title: typeof parsed.title === 'string' ? parsed.title.trim() : sourceTitle,
        excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt.trim() : sourceDesc,
        body: htmlBody,
        categorySlug: typeof parsed.categorySlug === 'string' ? parsed.categorySlug.trim() : 'local',
        tags: Array.isArray(parsed.tags)
          ? parsed.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 8)
          : [],
        metaTitle: typeof parsed.metaTitle === 'string' ? parsed.metaTitle.trim() : '',
        metaDescription: typeof parsed.metaDescription === 'string' ? parsed.metaDescription.trim() : '',
        coverImageAlt: typeof parsed.coverImageAlt === 'string' ? parsed.coverImageAlt.trim() : sourceTitle,
        coverImageUrl,
        videoUrl,
        videoType,
        sourceHost,
      },
      { status: 200, headers: NOINDEX_HEADERS }
    );
  } catch (err) {
    console.error('Import URL/Text error:', err);
    return NextResponse.json(
      { error: 'Eroare internă la preluarea știrii.' },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
