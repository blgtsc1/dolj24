'use client';

import React, { useState } from 'react';
import type { BnrRateItem } from '@/src/lib/externalData';

export function BnrConverterCard({ rates }: { rates: BnrRateItem[] }) {
  const [amount, setAmount] = useState('100');
  const [currency, setCurrency] = useState<BnrRateItem['code']>('EUR');

  const selected = rates.find((r) => r.code === currency) || rates[0];
  const parsed = parseFloat(amount.replace(',', '.')) || 0;
  const ronValue = selected ? (parsed * selected.rate) / selected.multiplier : 0;

  return (
    <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)] mb-3">
        Convertor valutar BNR → RON
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label
            htmlFor="bnr-page-amount"
            className="block text-xs text-[var(--text-muted)] mb-1"
          >
            Sumă
          </label>
          <input
            id="bnr-page-amount"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="bnr-page-currency"
            className="block text-xs text-[var(--text-muted)] mb-1"
          >
            Valută
          </label>
          <select
            id="bnr-page-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as BnrRateItem['code'])}
            className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {rates.map((r) => (
              <option key={r.code} value={r.code}>
                {r.code} — {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="border border-[var(--accent)] bg-[var(--bg-elevated)] px-4 py-2">
          <p className="text-[11px] text-[var(--text-muted)]">Echivalent în lei (BNR)</p>
          <p className="text-lg font-bold tabular-nums text-[var(--accent)]">
            {ronValue.toFixed(2)} RON
          </p>
        </div>
      </div>
    </div>
  );
}
