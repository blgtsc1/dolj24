'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Hls from 'hls.js';

export interface VideoPlaylistItem {
  slug: string;
  title: string;
  category: string;
  coverImageUrl: string;
  videoUrl: string;
  videoType?: 'youtube' | 'mp4' | 'hls' | 'embed';
  publishedAt?: string;
}

interface ArticleVideoPlayerProps {
  currentSlug: string;
  title: string;
  poster?: string;
  videoUrl: string;
  videoType?: 'youtube' | 'mp4' | 'hls' | 'embed';
  otherVideos: VideoPlaylistItem[];
}

interface YTPlayerInstance {
  destroy?: () => void;
  playVideo?: () => void;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onStateChange?: (ev: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function getYoutubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  return m ? m[1] : null;
}

function resolveVideoType(
  url: string,
  hint?: 'youtube' | 'mp4' | 'hls' | 'embed'
): 'youtube' | 'mp4' | 'hls' | 'embed' {
  if (getYoutubeId(url)) return 'youtube';
  if (hint) return hint;
  if (/\.m3u8(\?|$)/i.test(url)) return 'hls';
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return 'mp4';
  return 'embed';
}

function pauseSiteRadio() {
  try {
    window.dispatchEvent(new CustomEvent('dolj24:pause-radio'));
  } catch {}
}

export function ArticleVideoPlayer({
  currentSlug,
  title,
  poster,
  videoUrl,
  videoType,
  otherVideos,
}: ArticleVideoPlayerProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  const kind = resolveVideoType(videoUrl, videoType);
  const ytId = kind === 'youtube' ? getYoutubeId(videoUrl) : null;
  const playlist = otherVideos.filter((v) => v.slug !== currentSlug).slice(0, 6);
  const nextVideo = playlist[0] || null;

  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mediaError, setMediaError] = useState(false);

  const triggerEnded = useCallback(() => {
    setEnded(true);
    if (nextVideo) {
      setCountdown(8);
    }
  }, [nextVideo]);

  // Numărătoare inversă spre următoarea știre video
  useEffect(() => {
    if (countdown === null || !nextVideo) return;
    if (countdown <= 0) {
      setCountdown(null);
      router.push(`/articol/${nextVideo.slug}`);
      return;
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown, nextVideo, router]);

  // Reset la schimbarea articolului
  useEffect(() => {
    setEnded(false);
    setCountdown(null);
    setMediaError(false);
  }, [currentSlug, videoUrl]);

  // Inițializare HLS (.m3u8) sau MP4
  useEffect(() => {
    if (kind !== 'hls' && kind !== 'mp4') return;
    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (kind === 'hls') {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = videoUrl;
      } else if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
        hls.loadSource(videoUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (data.fatal) setMediaError(true);
        });
        hlsRef.current = hls;
      } else {
        setMediaError(true);
      }
    } else {
      video.src = videoUrl;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [kind, videoUrl]);

  // Inițializare YouTube IFrame API (detectează finalul clipului + acoperă recomandările externe)
  useEffect(() => {
    if (kind !== 'youtube' || !ytId) return;
    let cancelled = false;

    const mountPlayer = () => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current?.destroy) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
      ytContainerRef.current.innerHTML = '';
      const host = document.createElement('div');
      host.className = 'w-full h-full';
      ytContainerRef.current.appendChild(host);

      ytPlayerRef.current = new window.YT.Player(host, {
        videoId: ytId,
        width: '100%',
        height: '100%',
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onStateChange: (ev) => {
            if (ev.data === 1) {
              pauseSiteRadio();
              setEnded(false);
              setCountdown(null);
            } else if (ev.data === 0) {
              triggerEnded();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        mountPlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      cancelled = true;
      if (ytPlayerRef.current?.destroy) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
    };
  }, [kind, ytId, triggerEnded]);

  const handleReplay = () => {
    setEnded(false);
    setCountdown(null);
    pauseSiteRadio();
    if (kind === 'youtube') {
      ytPlayerRef.current?.seekTo?.(0, true);
      ytPlayerRef.current?.playVideo?.();
    } else if (videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play();
    }
  };

  return (
    <section
      aria-label={`Video: ${title}`}
      className="my-6 overflow-hidden rounded-xl border border-sky-500/30 bg-[#060f1d] shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-[#09172b] px-4 py-2 text-xs">
        <span className="inline-flex items-center gap-2 font-bold tracking-wide text-white">
          <span className="inline-flex h-2 w-2 rounded-full bg-red-500" />
          VIDEO DOLJ24
        </span>
        {playlist.length > 0 && (
          <span className="text-slate-400">
            +{playlist.length} {playlist.length === 1 ? 'altă știre video' : 'alte știri video'} pe site
          </span>
        )}
      </div>

      <div className="relative aspect-video w-full bg-black">
        {kind === 'youtube' && ytId ? (
          <div ref={ytContainerRef} className="h-full w-full" />
        ) : kind === 'mp4' || kind === 'hls' ? (
          mediaError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-slate-300">
              <p>Clipul nu a putut fi încărcat direct în browser.</p>
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                Deschide videoclipul
              </a>
            </div>
          ) : (
            <video
              ref={videoRef}
              controls
              playsInline
              preload="metadata"
              poster={poster}
              onPlay={() => {
                pauseSiteRadio();
                setEnded(false);
                setCountdown(null);
              }}
              onEnded={triggerEnded}
              onError={() => setMediaError(true)}
              className="h-full w-full object-contain"
            />
          )
        ) : (
          <iframe
            src={videoUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        )}

        {/* Ecran automat la finalul clipului cu celelalte știri video de pe Dolj24 */}
        {ended && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto bg-[#060f1d]/95 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  Următoarele știri video pe Dolj24
                </p>
                {nextVideo && countdown !== null ? (
                  <p className="mt-0.5 text-xs text-slate-300">
                    Urmează în <strong className="text-white">{countdown}s</strong>:{' '}
                    <span className="text-slate-200">{nextVideo.title}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-300">
                    Alege următorul videoclip de pe site
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {nextVideo && countdown !== null && (
                  <>
                    <button
                      type="button"
                      onClick={() => router.push(`/articol/${nextVideo.slug}`)}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-500"
                    >
                      ▶ Redă acum
                    </button>
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-white/10"
                    >
                      Anulează
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleReplay}
                  className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  ↻ Redă din nou
                </button>
              </div>
            </div>

            {playlist.length > 0 ? (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {playlist.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/articol/${item.slug}`}
                    className="group flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0b192e] transition hover:border-sky-400/60"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        ▶ VIDEO
                      </span>
                    </div>
                    <div className="p-2">
                      <span className="text-[10px] font-semibold uppercase text-sky-400">
                        {item.category}
                      </span>
                      <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-white group-hover:text-sky-300">
                        {item.title}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-xs text-slate-300">
                <p>Acesta este primul videoclip publicat pe site. Noile știri video vor apărea automat aici.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bandă rapidă sub player cu celelalte videoclipuri de pe site */}
      {playlist.length > 0 && (
        <div className="border-t border-white/10 bg-[#081527] p-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-sky-400">
            Alte știri video pe Dolj24
          </p>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {playlist.map((item) => (
              <Link
                key={item.slug}
                href={`/articol/${item.slug}`}
                className="group flex w-48 shrink-0 flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0c1d35] transition hover:border-sky-400/60"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.coverImageUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute bottom-1 left-1 rounded bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    ▶ VIDEO
                  </span>
                </div>
                <p className="line-clamp-2 p-2 text-xs font-medium leading-snug text-slate-100 group-hover:text-sky-300">
                  {item.title}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
