'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';

function htmlToPlainText(html: string): string {
  return String(html || '')
    .replace(/<\/(p|h1|h2|h3|h4|li|br|div)>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .replace(/(\.\s*){2,}/g, '. ')
    .trim();
}

function splitIntoChunks(text: string, maxLen = 210): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  for (const s of sentences) {
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        const words = s.split(/\s+/);
        let part = '';
        for (const w of words) {
          if ((part + ' ' + w).trim().length <= maxLen) {
            part = (part + ' ' + w).trim();
          } else {
            if (part) chunks.push(part);
            part = w;
          }
        }
        current = part;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function ListenArticleButton({
  title,
  excerpt,
  body,
}: {
  title: string;
  excerpt?: string;
  body: string;
}) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [rate, setRate] = useState<number>(1);
  const [progress, setProgress] = useState<number>(0);

  const chunksRef = useRef<string[]>([]);
  const idxRef = useRef<number>(0);
  const activeRunRef = useRef<number>(0);

  const fullText = useMemo(() => {
    const cleanBody = htmlToPlainText(body);
    return `${title}. ${excerpt ? excerpt + '. ' : ''}${cleanBody}`;
  }, [title, excerpt, body]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setSupported(true);
    }
    return () => {
      activeRunRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  const pickRomanianVoice = (): SpeechSynthesisVoice | null => {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === 'ro-ro') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ro')) ||
      null
    );
  };

  const speakChunk = (runId: number, startIdx: number, playRate: number) => {
    if (runId !== activeRunRef.current) return;
    const chunks = chunksRef.current;
    if (startIdx >= chunks.length) {
      setStatus('idle');
      setProgress(0);
      idxRef.current = 0;
      return;
    }

    idxRef.current = startIdx;
    setProgress(Math.round(((startIdx + 1) / chunks.length) * 100));

    const utter = new SpeechSynthesisUtterance(chunks[startIdx]);
    utter.lang = 'ro-RO';
    utter.rate = playRate;
    const roVoice = pickRomanianVoice();
    if (roVoice) utter.voice = roVoice;

    utter.onend = () => {
      if (runId === activeRunRef.current) {
        speakChunk(runId, startIdx + 1, playRate);
      }
    };
    utter.onerror = () => {
      if (runId === activeRunRef.current) {
        setStatus('idle');
      }
    };

    window.speechSynthesis.speak(utter);
  };

  const handlePlayPause = () => {
    const synth = window.speechSynthesis;
    if (status === 'playing') {
      synth.pause();
      setStatus('paused');
      return;
    }
    if (status === 'paused') {
      synth.resume();
      setStatus('playing');
      return;
    }
    synth.cancel();
    chunksRef.current = splitIntoChunks(fullText);
    activeRunRef.current += 1;
    setStatus('playing');
    speakChunk(activeRunRef.current, 0, rate);
  };

  const handleStop = () => {
    activeRunRef.current += 1;
    window.speechSynthesis.cancel();
    setStatus('idle');
    setProgress(0);
    idxRef.current = 0;
  };

  const toggleRate = () => {
    const nextRate = rate === 1 ? 1.25 : 1;
    setRate(nextRate);
    if (status === 'playing') {
      const currentIdx = idxRef.current;
      window.speechSynthesis.cancel();
      activeRunRef.current += 1;
      speakChunk(activeRunRef.current, currentIdx, nextRate);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handlePlayPause}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer"
        >
          {status === 'playing' ? (
            <>
              <Pause className="w-3.5 h-3.5" /> Pauză audio
            </>
          ) : status === 'paused' ? (
            <>
              <Play className="w-3.5 h-3.5" /> Continuă audio
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5" /> Ascultă știrea
            </>
          )}
        </button>

        {status !== 'idle' && (
          <button
            type="button"
            onClick={handleStop}
            title="Oprește citirea"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Square className="w-3 h-3" /> Stop
          </button>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
        {status !== 'idle' && (
          <span className="tabular-nums font-medium text-[var(--accent)]">{progress}%</span>
        )}
        <button
          type="button"
          onClick={toggleRate}
          title="Viteză citire"
          className="px-2 py-1 border border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer tabular-nums"
        >
          {rate}x
        </button>
      </div>
    </div>
  );
}
