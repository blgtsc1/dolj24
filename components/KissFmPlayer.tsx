'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

const STREAM_URL = 'https://live.kissfm.ro/kissfm.aacp';
const DEFAULT_VOL = 0.18;
const STORAGE_OFF_KEY = 'dolj24_kissfm_off';
const STORAGE_VOL_KEY = 'dolj24_kissfm_vol';

export function KissFmPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const userStoppedRef = useRef(false);
  const targetVolRef = useRef(DEFAULT_VOL);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [waitingTap, setWaitingTap] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOL);
  const [muted, setMuted] = useState(false);
  const [minimized, setMinimized] = useState(false);

  const clearFade = useCallback(() => {
    if (fadeTimerRef.current) {
      clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(
    (persist = true) => {
      clearFade();
      userStoppedRef.current = true;
      setWaitingTap(false);
      setIsPlaying(false);
      setIsLoading(false);
      if (persist) {
        try {
          localStorage.setItem(STORAGE_OFF_KEY, '1');
        } catch {}
      }
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    },
    [clearFade]
  );

  const startStream = useCallback(
    async (withFade = true): Promise<boolean> => {
      const audio = audioRef.current;
      if (!audio) return false;

      clearFade();
      userStoppedRef.current = false;
      setIsLoading(true);
      try {
        localStorage.removeItem(STORAGE_OFF_KEY);
      } catch {}

      try {
        audio.src = `${STREAM_URL}?t=${Date.now()}`;
        audio.muted = muted;
        const goal = muted ? 0 : targetVolRef.current;
        audio.volume = withFade ? 0 : goal;

        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);
        setWaitingTap(false);

        if (withFade && goal > 0) {
          let step = 0;
          const totalSteps = 20; // 4 secunde fade-in lin
          fadeTimerRef.current = setInterval(() => {
            step += 1;
            const currentGoal = targetVolRef.current;
            const nextVol = Math.min(currentGoal, (currentGoal * step) / totalSteps);
            if (audioRef.current) {
              audioRef.current.volume = nextVol;
            }
            if (step >= totalSteps) {
              clearFade();
            }
          }, 200);
        }
        return true;
      } catch {
        setIsLoading(false);
        setIsPlaying(false);
        setWaitingTap(true);
        return false;
      }
    },
    [clearFade, muted]
  );

  useEffect(() => {
    let savedOff = false;
    try {
      savedOff = localStorage.getItem(STORAGE_OFF_KEY) === '1';
      const savedVol = parseFloat(localStorage.getItem(STORAGE_VOL_KEY) || '');
      if (!Number.isNaN(savedVol) && savedVol >= 0.02 && savedVol <= 1) {
        targetVolRef.current = savedVol;
        setVolume(savedVol);
      }
    } catch {}

    if (savedOff) {
      userStoppedRef.current = true;
      return;
    }

    let cancelled = false;
    const onFirstInteraction = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target && target.closest('[data-kissfm-player="true"]')) return;
      if (userStoppedRef.current || cancelled) return;
      cleanupListeners();
      void startStream(true);
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
    };

    void startStream(true).then((ok) => {
      if (!ok && !cancelled && !userStoppedRef.current) {
        window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
        window.addEventListener('keydown', onFirstInteraction, { passive: true });
      }
    });

    return () => {
      cancelled = true;
      cleanupListeners();
      clearFade();
    };
  }, [clearFade, startStream]);

  useEffect(() => {
    const onPauseRadio = () => {
      if (audioRef.current && !audioRef.current.paused) {
        stopStream(false);
      }
    };
    window.addEventListener('dolj24:pause-radio', onPauseRadio);
    return () => window.removeEventListener('dolj24:pause-radio', onPauseRadio);
  }, [stopStream]);

  const handleVolumeChange = (next: number) => {
    clearFade();
    targetVolRef.current = next;
    setVolume(next);
    const isNowMuted = next === 0;
    setMuted(isNowMuted);
    if (audioRef.current) {
      audioRef.current.muted = isNowMuted;
      audioRef.current.volume = next;
    }
    try {
      localStorage.setItem(STORAGE_VOL_KEY, String(next));
    } catch {}
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
      if (!nextMuted) {
        audioRef.current.volume = targetVolRef.current;
      }
    }
  };

  return (
    <div
      data-kissfm-player="true"
      className="fixed bottom-4 right-4 z-50 select-none"
      aria-label="Radio Kiss FM Live"
    >
      <audio ref={audioRef} preload="none" />

      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex items-center gap-2 rounded-full border border-sky-500/40 bg-[#071324]/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition hover:border-sky-400"
          title="Deschide Radio Kiss FM"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isPlaying ? 'animate-pulse bg-red-500' : 'bg-slate-400'
            }`}
          />
          <span>Kiss FM</span>
        </button>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/35 bg-[#071324]/95 px-3 py-2 text-slate-100 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => (isPlaying ? stopStream(true) : void startStream(true))}
            disabled={isLoading}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-500 disabled:opacity-60"
            title={isPlaying ? 'Oprește Kiss FM' : 'Pornește Kiss FM'}
            aria-label={isPlaying ? 'Oprește Kiss FM' : 'Pornește Kiss FM'}
          >
            {isPlaying ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4 fill-current">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold tracking-wide text-white">KISS FM</span>
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  isPlaying
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-slate-700/70 text-slate-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPlaying ? 'animate-pulse bg-red-500' : 'bg-slate-400'
                  }`}
                />
                LIVE
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              {isLoading
                ? 'Se conectează...'
                : isPlaying
                ? 'Radio live în fundal'
                : waitingTap
                ? 'Pornește la click / ▶'
                : 'Oprit'}
            </span>
          </div>

          <div className="hidden items-center gap-1.5 pl-1 sm:flex">
            <button
              type="button"
              onClick={toggleMute}
              className="text-slate-300 transition hover:text-white"
              title={muted ? 'Activează sunetul' : 'Mut'}
              aria-label={muted ? 'Activează sunetul' : 'Mut'}
            >
              {muted || volume === 0 ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="h-1 w-16 cursor-pointer accent-sky-400"
              aria-label="Volum Kiss FM"
            />
          </div>

          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="ml-0.5 rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            title="Minimizează"
            aria-label="Minimizează"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth="2">
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
