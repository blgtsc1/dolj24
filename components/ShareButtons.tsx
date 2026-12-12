'use client';

import React, { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);

  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(title)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5 py-4 border-y border-[var(--border-hairline)] my-6">
      <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1 inline-flex items-center gap-1.5">
        <Share2 className="w-3.5 h-3.5" /> Distribuie:
      </span>
      <a
        href={facebookHref}
        target="_blank"
        rel="noopener noreferrer"
        className="px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors whitespace-nowrap"
      >
        Facebook
      </a>
      <button
        type="button"
        onClick={handleCopy}
        className="px-3 py-1.5 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-[var(--success)]" /> Link copiat pentru Instagram / WhatsApp
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" /> Copiază link (Instagram)
          </>
        )}
      </button>
    </div>
  );
}
