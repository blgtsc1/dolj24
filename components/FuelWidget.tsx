'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Fuel } from 'lucide-react';
import type { FuelPricesPayload } from '@/src/lib/doljUtilities';

export function FuelWidget({
  initialFuel = null,
}: {
  initialFuel?: FuelPricesPayload | null;
}) {
  const [fuel, setFuel] = useState<FuelPricesPayload | null>(initialFuel);

  useEffect(() => {
    if (initialFuel) return;
    let active = true;
    fetch('/api/widgets/fuel')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: FuelPricesPayload | null) => {
        if (active && d) setFuel(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialFuel]);

  return (
    <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <Fuel className="w-3.5 h-3.5 text-[var(--accent)]" /> Carburanți Craiova
        </h2>
        <Link
          href="/util-dolj"
          className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
        >
          Utile Dolj <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      <div className="min-h-[108px]">
        {!fuel ? (
          <div className="space-y-3 animate-pulse" aria-hidden="true">
            <div className="grid grid-cols-3 gap-2">
              <div className="h-[76px] border border-[var(--border-muted)] bg-[var(--bg-elevated)]" />
              <div className="h-[76px] border border-[var(--border-muted)] bg-[var(--bg-elevated)]" />
              <div className="h-[76px] border border-[var(--border-muted)] bg-[var(--bg-elevated)]" />
            </div>
            <div className="flex items-center justify-between">
              <div className="h-4 w-32 bg-[var(--bg-elevated)]" />
              <div className="h-4 w-24 bg-[var(--bg-elevated)]" />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="min-h-[76px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">Benzină</p>
                <p className="text-sm font-bold tabular-nums text-[var(--accent)] mt-0.5">
                  {fuel.benzinaRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON/L</p>
              </div>
              <div className="min-h-[76px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">Motorină</p>
                <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                  {fuel.motorinaRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON/L</p>
              </div>
              <div className="min-h-[76px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">GPL</p>
                <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                  {fuel.gplRon.toFixed(2)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">RON/L</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] min-h-[16px]">
              <span>{fuel.stationsCount} stații Craiova · {fuel.updatedAtHHMM}</span>
              <Link href="/alerte-dolj" className="font-semibold text-[var(--accent)] hover:underline">
                Alerte curent/apă →
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
