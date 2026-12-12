import fs from 'node:fs';
import path from 'node:path';

export type StoredVideoType = 'youtube' | 'mp4' | 'hls' | 'embed';

export interface StoredArticleVideo {
  videoUrl: string;
  videoType: StoredVideoType;
  sourceUrl?: string;
  updatedAt: string;
}

const VIDEO_FILE = path.join(process.cwd(), 'data', 'article-videos.json');

let cachedMtime = -1;
let cachedMap: Record<string, StoredArticleVideo> = {};

export function detectVideoType(url: string, hint?: string): StoredVideoType {
  if (
    /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i.test(
      url
    )
  ) {
    return 'youtube';
  }
  if (hint === 'youtube' || hint === 'mp4' || hint === 'hls' || hint === 'embed') {
    return hint;
  }
  if (/\.m3u8(\?|$)/i.test(url)) return 'hls';
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return 'mp4';
  return 'embed';
}

export function normalizeStoredVideoUrl(url: string): string {
  const trimmed = url.trim();
  const yt = trimmed.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  return trimmed;
}

export function getAllArticleVideos(): Record<string, StoredArticleVideo> {
  try {
    if (!fs.existsSync(VIDEO_FILE)) {
      cachedMtime = -1;
      cachedMap = {};
      return {};
    }
    const stat = fs.statSync(VIDEO_FILE);
    if (stat.mtimeMs !== cachedMtime) {
      const raw = fs.readFileSync(VIDEO_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      cachedMap = parsed && typeof parsed === 'object' ? parsed : {};
      cachedMtime = stat.mtimeMs;
    }
    return cachedMap;
  } catch {
    return {};
  }
}

export function getArticleVideo(slug: string): StoredArticleVideo | undefined {
  return getAllArticleVideos()[slug];
}

export function setArticleVideo(
  slug: string,
  videoUrl: string,
  videoTypeHint?: string,
  sourceUrl?: string
): Record<string, StoredArticleVideo> {
  fs.mkdirSync(path.dirname(VIDEO_FILE), { recursive: true });
  const map = { ...getAllArticleVideos() };
  const cleanUrl = videoUrl.trim();
  if (!cleanUrl) {
    delete map[slug];
  } else {
    const normalized = normalizeStoredVideoUrl(cleanUrl);
    map[slug] = {
      videoUrl: normalized,
      videoType: detectVideoType(normalized, videoTypeHint),
      ...(sourceUrl && sourceUrl.trim() ? { sourceUrl: sourceUrl.trim().slice(0, 1000) } : {}),
      updatedAt: new Date().toISOString(),
    };
  }
  fs.writeFileSync(VIDEO_FILE, JSON.stringify(map, null, 2), 'utf8');
  cachedMtime = -1;
  return map;
}
