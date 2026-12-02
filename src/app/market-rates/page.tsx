'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Badge, Input, Select, Button, TableSkeleton, Alert, PaginationBar, MarketRateTicker, MarketRateChart } from '@/components/ui';
import { publicService } from '@/services';
import { useMarketRateHistoryQuery } from '@/hooks/useFarmerQueries';
import { MarketRatePublic } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { TrendingUp, Search, RefreshCw, ArrowRight, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

export default function MarketRatesPage() {
  const [rates, setRates] = useState<MarketRatePublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && rates.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'name'>('price_desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [chartCrop, setChartCrop] = useState<string>('');

  const availableChartCrops = useMemo(
    () => Array.from(new Set(rates.map((r) => r.crop_type))).sort(),
    [rates]
  );
  const activeChartCrop = chartCrop || availableChartCrops[0] || '';
  const { data: rateHistory = [], isLoading: historyLoading } = useMarketRateHistoryQuery(
    activeChartCrop || undefined,
    undefined,
    true
  );

  const fetchRates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await publicService.getMarketRates();
      if (res.data) {
        setRates(res.data);
      }
    } catch (err: any) {
      setError('Unable to load live market rates from the backend. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates();
  }, []);

  const filteredRates = useMemo(() => {
    return rates
      .filter((r) => {
        const matchesSearch =
          r.crop_type.toLowerCase().includes(search.toLowerCase()) ||
          (r.variety && r.variety.toLowerCase().includes(search.toLowerCase()));
        const matchesGrade = gradeFilter === 'all' || r.grade === gradeFilter;
        return matchesSearch && matchesGrade;
      })
      .sort((a, b) => {
        const priceA = Number(a.price_per_kg) || 0;
        const priceB = Number(b.price_per_kg) || 0;
        if (sortBy === 'price_desc') return priceB - priceA;
        if (sortBy === 'price_asc') return priceA - priceB;
        return a.crop_type.localeCompare(b.crop_type);
      });
  }, [rates, search, gradeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRates.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRates = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRates.slice(start, start + pageSize);
  }, [filteredRates, safePage, pageSize]);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />
      <MarketRateTicker rates={rates} />

      {/* Hero Header */}
      <section className="bg-slate-900 text-white py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>APMC Mandi Price Intelligence</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Today&apos;s Mandi Market Rates
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
            Live prices for major agricultural commodities and certified seed yields across regional mandis. Transparent benchmark rates with zero brokerage.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-10 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {error && <Alert variant="error">{error}</Alert>}

          {/* Historical Price & Trend Chart (Recharts — Tech Spec §6.1) */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-canopy" aria-hidden="true" />
                  Historical Price Trend &amp; Trajectory
                </h2>
                <p className="text-xs text-botanical-muted">
                  Real observed mandi rates over time with calculated linear trajectory when 3+ data points exist.
                </p>
              </div>
              {availableChartCrops.length > 0 && (
                <div className="w-full sm:w-52">
                  <Select
                    label="Commodity Series"
                    value={activeChartCrop}
                    onChange={(e) => setChartCrop(e.target.value)}
                  >
                    {availableChartCrops.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
            <MarketRateChart
              history={rateHistory}
              cropType={activeChartCrop}
              loading={historyLoading}
            />
          </Card>

          {/* Filter & Search Toolbar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-80">
              <Input
                placeholder="Search crop (e.g. Cotton, Paddy, Wheat)..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full md:w-auto flex flex-wrap items-center gap-3">
              <div className="w-36">
                <Select
                  value={gradeFilter}
                  onChange={(e) => { setGradeFilter(e.target.value); setPage(1); }}
                >
                  <option value="all">All Grades</option>
                  <option value="A">Grade A (Premium)</option>
                  <option value="B">Grade B (Standard)</option>
                  <option value="C">Grade C (Commercial)</option>
                </Select>
              </div>

              <div className="w-44">
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                >
                  <option value="price_desc">Price: High to Low</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="name">Crop Name: A-Z</option>
                </Select>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={fetchRates}
                isLoading={loading}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Rates Table / Grid */}
          {showSkeleton ? (
            <TableSkeleton rows={8} />
          ) : filteredRates.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-botanical-line space-y-3">
              <TrendingUp className="w-12 h-12 text-botanical-faint mx-auto" />
              <h3 className="text-lg font-bold text-forest">No Market Rates Found</h3>
              <p className="text-sm text-botanical-muted">
                No crops match your current search and filter criteria.
              </p>
              <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setGradeFilter('all'); }}>
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <th className="px-6 py-4">Commodity / Crop</th>
                      <th className="px-6 py-4">Quality Grade</th>
                      <th className="px-6 py-4">Rate / Kg</th>
                      <th className="px-6 py-4">Rate / Quintal</th>
                      <th className="px-6 py-4">Change</th>
                      <th className="px-6 py-4">Effective Date</th>
                      <th className="px-6 py-4 text-right">Farmer Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {pagedRates.map((rate) => {
                      const priceKg = Number(rate.price_per_kg) || 0;
                      const priceQtl = rate.price_per_qtl ? Number(rate.price_per_qtl) : priceKg * 100;
                      const pct = Number(rate.change_percentage || 0);
                      return (
                        <tr key={rate.id || `${rate.crop_type}-${rate.grade}`} className="hover:bg-canvas/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-forest">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-meadow text-forest font-bold text-xs flex items-center justify-center">
                                {rate.crop_type.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span>{rate.crop_type}</span>
                                {rate.variety && (
                                  <span className="block text-xs text-botanical-muted font-normal">
                                    {rate.variety}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Badge
                              variant={rate.grade === 'A' ? 'success' : rate.grade === 'B' ? 'info' : 'warning'}
                              size="sm"
                            >
                              Grade {rate.grade}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-base tabular-nums text-canopy-deep">
                            {formatCurrency(priceKg)}
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold tabular-nums text-forest">
                            {formatCurrency(priceQtl)}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs tabular-nums">
                            {pct > 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-canopy-deep">
                                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /> +{pct.toFixed(1)}%
                              </span>
                            ) : pct < 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-clay-alert">
                                <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" /> {pct.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-botanical-faint">
                                <Minus className="w-3 h-3" aria-hidden="true" /> 0%
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs text-botanical-muted">
                            {formatDate(rate.effective_date)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Link href="/login">
                              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                                Sell at This Rate
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={safePage}
                pageSize={pageSize}
                total={filteredRates.length}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={(sz) => { setPageSize(sz); setPage(1); }}
                pageSizeOptions={[10, 20, 50]}
              />
            </div>
          )}

          {/* Mandi Trading Advisory Note */}
          <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-sm">Need to sell grain in bulk at these prevailing prices?</h4>
              <p className="text-xs text-amber-800 mt-1">
                Registered farmers can book warehouse slots or submit direct grain sale offers directly in the farmer portal.
              </p>
            </div>
            <Link href="/register">
              <Button variant="harvest" size="sm" className="shrink-0 text-slate-950 font-bold">
                Register as Farmer
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
