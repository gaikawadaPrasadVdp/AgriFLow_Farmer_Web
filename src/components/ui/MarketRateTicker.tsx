'use client';

import React from 'react';
import Link from 'next/link';
import { MarketRateOut, MarketRatePublic } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useLocale } from '@/context/LocaleContext';

export interface MarketRateTickerProps {
  rates: Array<MarketRateOut | MarketRatePublic>;
  href?: string;
}

export function MarketRateTicker({ rates, href = '/market-rates' }: MarketRateTickerProps) {
  const { t, tCrop, locale } = useLocale();
  if (!rates || rates.length === 0) return null;

  const items = rates.slice(0, 12);
  // Duplicate array once for seamless CSS marquee loop when motion is enabled
  const track = [...items, ...items];

  return (
    <div
      className="bg-forest text-meadow border-b border-canopy/30 overflow-hidden"
      role="region"
      aria-label="Live Commodity Market Rates Ticker"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center gap-3">
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amberwarm shrink-0 hover:underline"
        >
          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
          {t('liveMandiBenchmarks')}
        </Link>
        <div className="flex-1 overflow-x-auto no-scrollbar overflow-y-hidden">
          <div className="animate-ticker items-center gap-6 whitespace-nowrap">
            {track.map((r, idx) => {
              const chg = Number(r.change_percentage ?? 0);
              return (
                <span
                  key={`${r.crop_type}-${r.grade}-${idx}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                >
                  <span className="font-bold text-white">{tCrop(r.crop_type)}</span>
                  <span className="text-[10px] text-meadow/75">({r.grade})</span>
                  <span className="font-mono font-bold tabular-nums text-amberwarm">
                    {formatCurrency(Number(r.price_per_kg), locale)}{t('perKg')}
                  </span>
                  {chg !== 0 && (
                    <span
                      className={`inline-flex items-center text-[10px] font-bold tabular-nums ${
                        chg > 0 ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {chg > 0 ? (
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                      )}
                      {chg > 0 ? `+${chg}%` : `${chg}%`}
                    </span>
                  )}
                  <span className="text-canopy/50 pl-3" aria-hidden="true">|</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
