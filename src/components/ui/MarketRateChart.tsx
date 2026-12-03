'use client';

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from 'recharts';
import { MarketRateHistoryPoint } from '@/types';
import { formatDate, formatCurrency } from '@/lib/utils';
import { TrendingUp } from 'lucide-react';
import { useLocale } from '@/context/LocaleContext';

export interface MarketRateChartProps {
  history: MarketRateHistoryPoint[];
  cropType?: string;
  loading?: boolean;
}

interface ChartDatum {
  dateLabel: string;
  rawDate: string;
  pricePerKg: number;
  trendForecast?: number;
}

/**
 * Renders historical commodity rates (Recharts) plus a linear trend projection line
 * computed strictly from actual DB observations when >= 3 points exist.
 */
export function MarketRateChart({ history, cropType, loading = false }: MarketRateChartProps) {
  const { t, tCrop, locale } = useLocale();
  const chartData = useMemo<ChartDatum[]>(() => {
    if (!history || history.length === 0) return [];
    const sorted = [...history].sort((a, b) =>
      a.effective_date.localeCompare(b.effective_date)
    );
    const n = sorted.length;
    const basePoints: ChartDatum[] = sorted.map((pt) => ({
      dateLabel: formatDate(pt.effective_date, locale),
      rawDate: pt.effective_date,
      pricePerKg: Number(pt.price_per_kg) || 0,
    }));

    if (n < 3) {
      return basePoints;
    }

    // Least-squares linear trend over observed database points (never fabricated standalone data)
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    basePoints.forEach((p, i) => {
      sumX += i;
      sumY += p.pricePerKg;
      sumXY += i * p.pricePerKg;
      sumXX += i * i;
    });
    const denom = n * sumXX - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / n;

    return basePoints.map((p, i) => ({
      ...p,
      trendForecast: Number((intercept + slope * i).toFixed(2)),
    }));
  }, [history, locale]);

  if (loading) {
    return (
      <div className="h-64 rounded-2xl bg-canvas/60 border border-botanical-line flex items-center justify-center text-xs text-botanical-muted">
        {t('loading')}
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="h-56 rounded-2xl bg-canvas/60 border border-botanical-line flex flex-col items-center justify-center gap-2 text-center px-4">
        <TrendingUp className="w-8 h-8 text-botanical-faint" aria-hidden="true" />
        <p className="text-sm font-semibold text-forest">
          {t('noMandiData')}{cropType ? ` (${tCrop(cropType)})` : ''}
        </p>
      </div>
    );
  }

  const hasTrend = chartData.length >= 3;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-botanical-muted">
        <span>
          <strong className="text-forest">{chartData.length}</strong>
          {cropType ? ` • ${tCrop(cropType)}` : ''}
        </span>
        {hasTrend && (
          <span className="inline-flex items-center gap-2 text-[11px]">
            <span className="inline-block w-3 h-0.5 bg-canopy" /> {t('mandiPricePerKg')}
            <span className="inline-block w-3 h-0.5 bg-amberwarm ml-2" /> {t('mandiChartTitle')}
          </span>
        )}
      </div>
      <div className="h-64 w-full" aria-label="Historical Mandi Price Chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="agriflowRateFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2E7D5B" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#2E7D5B" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E1E8D8" vertical={false} />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: 11, fill: '#657268' }}
              tickLine={false}
              axisLine={{ stroke: '#E1E8D8' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#657268' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
              width={56}
            />
            <RechartsTooltip
              formatter={(value: unknown, name: unknown) => [
                formatCurrency(Number(value), locale),
                name === 'trendForecast' ? t('mandiChartTitle') : t('mandiPricePerKg'),
              ]}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #E1E8D8',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="pricePerKg"
              stroke="#2E7D5B"
              strokeWidth={2.5}
              fill="url(#agriflowRateFill)"
              activeDot={{ r: 5 }}
            />
            {hasTrend && (
              <Line
                type="linear"
                dataKey="trendForecast"
                stroke="#E39A3B"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
