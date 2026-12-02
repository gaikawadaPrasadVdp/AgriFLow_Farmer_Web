'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth, useToast } from '@/context';
import { grainSaleService, cropService } from '@/services';
import { MarketRateOut, GrainOfferOut, GrainOfferIn, CropOut, GrainGrade, YieldEstimateOut } from '@/types';
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  Modal,
  TableSkeleton,
  Alert,
  Tabs,
  PaginationBar,
  SortableTh,
  Tooltip,
  MarketRateTicker,
  MarketRateChart,
} from '@/components/ui';
import { formatCurrency, formatDate, formatNumber, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath } from '@/lib/cropAssets';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { useMarketRateHistoryQuery } from '@/hooks/useFarmerQueries';
import { downloadGrainOfferReceiptPdf } from '@/lib/invoicePdf';
import {
  Coins,
  TrendingUp,
  PlusCircle,
  Receipt,
  RefreshCw,
  Search,
  Eye,
  Trash2,
  CheckCircle2,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Calculator,
  FileDown,
} from 'lucide-react';

export default function FarmerGrainSalesPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'offers' | 'market_rates'>('offers');
  const [offers, setOffers] = useState<GrainOfferOut[]>([]);
  const [marketRates, setMarketRates] = useState<MarketRateOut[]>([]);
  const [crops, setCrops] = useState<CropOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [offersLoading, setOffersLoading] = useState<boolean>(false);
  const showOffersSkeleton = useDelayedLoading(offersLoading && offers.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Pagination, Filtering & Sorting for Offers
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalOffers, setTotalOffers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Market rates filter & intelligence
  const [rateSearch, setRateSearch] = useState('');
  const [rateGradeFilter, setRateGradeFilter] = useState('all');
  const [chartCrop, setChartCrop] = useState('Cotton');

  // Yield & Revenue Estimator (Tech Spec §4.3)
  const [estCrop, setEstCrop] = useState('Cotton');
  const [estAcres, setEstAcres] = useState<string>('5');
  const [estGrade, setEstGrade] = useState<GrainGrade>('A');
  const [estimatingYield, setEstimatingYield] = useState(false);
  const [yieldEstimate, setYieldEstimate] = useState<YieldEstimateOut | null>(null);

  const { data: rateHistory = [], isLoading: historyLoading } = useMarketRateHistoryQuery(
    chartCrop,
    undefined,
    false
  );

  const handleEstimateYield = async (e: React.FormEvent) => {
    e.preventDefault();
    const acresNum = Number(estAcres);
    if (!Number.isFinite(acresNum) || acresNum <= 0) {
      showToast({ title: 'Invalid Acres', message: 'Enter cultivated area greater than 0 acres.', variant: 'error' });
      return;
    }
    setEstimatingYield(true);
    try {
      const res = await grainSaleService.estimateYield({
        cropType: estCrop,
        acres: acresNum,
        grade: estGrade,
      });
      if (res.data) {
        setYieldEstimate(res.data);
      }
    } catch (err: unknown) {
      showToast({ title: 'Estimation Failed', message: parseApiError(err), variant: 'error' });
    } finally {
      setEstimatingYield(false);
    }
  };

  // New Offer Modal
  const [isOfferOpen, setIsOfferOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newOffer, setNewOffer] = useState<GrainOfferIn>({
    crop_type: 'Cotton',
    grade: 'A',
    quantity_kg: 500,
    price_per_kg: 70,
    notes: '',
    crop_id: '',
  });
  const [customCropType, setCustomCropType] = useState('');
  const [submittingOffer, setSubmittingOffer] = useState(false);

  // Detail & Withdraw Modals
  const [inspectOffer, setInspectOffer] = useState<GrainOfferOut | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<GrainOfferOut | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadOffers = useCallback(async () => {
    setOffersLoading(true);
    try {
      const offersRes = await grainSaleService.getOffers({
        page,
        pageSize,
        status: statusFilter,
        search,
        sortBy,
        sortOrder,
      });
      setOffers(safeArray(offersRes.data));
      setTotalOffers(offersRes.pagination?.total || 0);
      setTotalPages(offersRes.pagination?.total_pages || 1);
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to load grain offers.');
    } finally {
      setOffersLoading(false);
    }
  }, [page, pageSize, statusFilter, search, sortBy, sortOrder]);

  const loadStaticData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ratesRes, cropsRes] = await Promise.allSettled([
        grainSaleService.getMarketRates(),
        cropService.getCrops(),
      ]);
      if (ratesRes.status === 'fulfilled' && ratesRes.value.data) {
        setMarketRates(safeArray(ratesRes.value.data));
      }
      if (cropsRes.status === 'fulfilled' && cropsRes.value.data) {
        setCrops(safeArray(cropsRes.value.data));
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to load market rates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaticData();
  }, [loadStaticData]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const findBenchmarkRate = useCallback(
    (cropType: string, grade: GrainGrade | string) => {
      const match = marketRates.find(
        (r) =>
          r.crop_type.toLowerCase() === cropType.toLowerCase() &&
          String(r.grade).toUpperCase() === String(grade).toUpperCase()
      );
      return match ? Number(match.price_per_kg) : null;
    },
    [marketRates]
  );

  // Pre-fill offer when navigated from Dashboard Mandi card (?crop=...&grade=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const cropParam = sp.get('crop');
    const gradeParam = sp.get('grade');
    if (cropParam) {
      const g = (gradeParam === 'B' || gradeParam === 'C' ? gradeParam : 'A') as GrainGrade;
      const bench = findBenchmarkRate(cropParam, g);
      setNewOffer((prev) => ({
        ...prev,
        crop_type: cropParam,
        grade: g,
        price_per_kg: bench ?? prev.price_per_kg,
      }));
      setIsOfferOpen(true);
    }
  }, [findBenchmarkRate]);

  const cropOptions = useMemo(() => {
    const defaults = ['Cotton', 'Paddy', 'Maize', 'Groundnut', 'Wheat', 'Sugarcane', 'Pulses', 'Soybean'];
    const set = new Set<string>(defaults);
    marketRates.forEach((r) => {
      if (r.crop_type?.trim()) set.add(r.crop_type.trim());
    });
    crops.forEach((c) => {
      if (c.crop_type?.trim()) set.add(c.crop_type.trim());
    });
    return Array.from(set);
  }, [marketRates, crops]);

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const qty = Number(newOffer.quantity_kg);
    const price = newOffer.price_per_kg ? Number(newOffer.price_per_kg) : undefined;
    const cropType = (newOffer.crop_type === '__other__' ? customCropType : newOffer.crop_type).trim();

    if (cropType.length < 2) {
      setFormError('Crop commodity must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000000) {
      setFormError('Quantity must be greater than 0 kg.');
      return;
    }
    if (price !== undefined && (!Number.isFinite(price) || price <= 0)) {
      setFormError('Asking price per kg must be greater than 0.');
      return;
    }

    setSubmittingOffer(true);
    try {
      const payload: GrainOfferIn = {
        crop_type: cropType,
        grade: newOffer.grade || 'A',
        quantity_kg: qty,
        price_per_kg: price,
        notes: newOffer.notes?.trim() || undefined,
        crop_id: newOffer.crop_id || undefined,
      };

      const res = await grainSaleService.submitOffer(payload);
      if (res.data) {
        const msg = `Grain offer #${res.data.id.slice(0, 8)} for ${qty} kg ${cropType} submitted successfully.`;
        setSuccessMsg(msg);
        showToast({ title: 'Offer Submitted', message: msg, variant: 'success' });
        setIsOfferOpen(false);
        setNewOffer({ ...newOffer, notes: '' });
        setCustomCropType('');
        setPage(1);
        await loadOffers();
      }
    } catch (err: unknown) {
      setFormError(parseApiError(err));
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleInspectOffer = async (offer: GrainOfferOut) => {
    setInspectOffer(offer);
    setInspectLoading(true);
    try {
      const res = await grainSaleService.getOffer(offer.id);
      if (res.data) {
        setInspectOffer(res.data);
      }
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setInspectLoading(false);
    }
  };

  const handleWithdrawConfirm = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setError(null);
    try {
      const targetId = withdrawTarget.id;
      await grainSaleService.cancelOffer(targetId);
      setOffers((prev) =>
        prev.map((o) => (o.id === targetId ? { ...o, status: 'cancelled' } : o))
      );
      setWithdrawTarget(null);
      await loadOffers();
      const msg = `Grain offer #${targetId.slice(0, 8)} withdrawn.`;
      setSuccessMsg(msg);
      showToast({ title: 'Offer Withdrawn', message: msg, variant: 'info' });
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setWithdrawing(false);
    }
  };

  const filteredRates = useMemo(() => {
    const q = rateSearch.trim().toLowerCase();
    return marketRates.filter((r) => {
      const matchesQ =
        !q ||
        r.crop_type.toLowerCase().includes(q) ||
        (r.variety || '').toLowerCase().includes(q);
      const matchesGrade = rateGradeFilter === 'all' || String(r.grade) === rateGradeFilter;
      return matchesQ && matchesGrade;
    });
  }, [marketRates, rateSearch, rateGradeFilter]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <Coins className="w-7 h-7 text-canopy" />
            Grain Sales &amp; Mandi Trading
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            Submit grain selling offers at APMC mandi benchmarks, track quality inspection, and manage payouts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              loadStaticData();
              loadOffers();
            }}
            isLoading={loading || offersLoading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setFormError(null);
              setIsOfferOpen(true);
            }}
            leftIcon={<PlusCircle className="w-4 h-4" />}
            className="font-bold shadow-md shadow-brand-600/20"
          >
            Submit Selling Offer
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      <MarketRateTicker rates={marketRates} />

      <Tabs
        tabs={[
          {
            id: 'offers',
            label: 'My Grain Selling Offers',
            icon: <Receipt className="w-4 h-4" />,
            badge: totalOffers,
          },
          {
            id: 'market_rates',
            label: 'Today’s Live Mandi Benchmarks',
            icon: <TrendingUp className="w-4 h-4" />,
          },
        ]}
        activeTab={activeTab}
        onChange={(t) => setActiveTab(t as typeof activeTab)}
      />

      {/* TAB 1: OFFERS */}
      {activeTab === 'offers' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Yield & Revenue Estimator (Tech Spec §4.3) */}
          <Card className="p-5 bg-meadow/40 border-botanical-line">
            <form onSubmit={handleEstimateYield} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="lg:col-span-1">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest mb-1">
                  <Calculator className="w-4 h-4 text-canopy" aria-hidden="true" />
                  Yield &amp; Revenue Estimator
                </div>
                <Select
                  aria-label="Estimator crop"
                  value={estCrop}
                  onChange={(e) => setEstCrop(e.target.value)}
                >
                  {['Cotton', 'Paddy', 'Maize', 'Chilli', 'Groundnut', 'Turmeric'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <Input
                label="Acres Cultivated"
                type="number"
                step="0.1"
                min="0.1"
                value={estAcres}
                onChange={(e) => setEstAcres(e.target.value)}
              />
              <Select
                label="Expected Grade"
                value={estGrade}
                onChange={(e) => setEstGrade(e.target.value as GrainGrade)}
              >
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </Select>
              <Button type="submit" variant="secondary" size="md" isLoading={estimatingYield}>
                Estimate Payout
              </Button>
              {yieldEstimate ? (
                <div className="p-2.5 rounded-xl bg-white border border-botanical-line text-xs">
                  <div className="text-botanical-muted">
                    Expected Yield: <strong className="text-forest tabular-nums">{formatNumber(yieldEstimate.expected_yield_kg)} kg</strong>
                  </div>
                  <div className="text-canopy-deep font-mono font-bold tabular-nums mt-0.5">
                    {yieldEstimate.estimated_revenue != null
                      ? `Est. Value: ${formatCurrency(yieldEstimate.estimated_revenue)}`
                      : `Avg: ${formatNumber(yieldEstimate.avg_yield_kg_per_acre)} kg/acre`}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-botanical-muted p-2">
                  Calculate harvest volume &amp; indicative mandi value using live benchmarks.
                </div>
              )}
            </form>
          </Card>

          {/* Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="w-full md:w-72">
              <Input
                placeholder="Search by crop or notes…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory">
              {['all', 'pending', 'received', 'approved', 'paid', 'rejected', 'cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`snap-start px-3 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-forest text-white shadow-xs'
                      : 'bg-canvas text-botanical-muted border border-botanical-line hover:bg-meadow'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {showOffersSkeleton ? (
            <TableSkeleton rows={5} />
          ) : offers.length === 0 ? (
            <Card className="p-12 text-center space-y-3">
              <Coins className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800">No Grain Offers Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Ready to harvest? Submit a grain selling offer with your asking price per kg to receive verified procurement quotes.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setFormError(null);
                  setIsOfferOpen(true);
                }}
                leftIcon={<PlusCircle className="w-4 h-4" />}
              >
                Submit Offer
              </Button>
            </Card>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <SortableTh
                        label="Offer / Date"
                        column="created_at"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4">Commodity</th>
                      <SortableTh
                        label="Quantity"
                        column="raw_material_kg"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4">Asking / Final Rate</th>
                      <SortableTh
                        label="Settlement"
                        column="total_amount"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <SortableTh
                        label="Status"
                        column="status"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {offers.map((off) => {
                      const canWithdraw = off.status === 'pending';
                      return (
                        <tr key={off.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <span className="font-bold text-xs text-slate-900 block">
                              #{off.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-slate-400">{formatDate(off.created_at)}</span>
                          </td>
                          <td className="px-6 py-4 font-bold text-forest">
                            <div className="flex items-center gap-2.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getCropAssetPath(off.crop_type)}
                                alt={off.crop_type}
                                className="w-8 h-8 rounded-lg object-cover border border-botanical-line shrink-0"
                              />
                              <div>
                                {off.crop_type}
                                <span className="block text-xs text-botanical-muted font-normal">
                                  Grade {off.grade}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-semibold text-slate-800">
                            {formatNumber(off.quantity_kg)} kg
                            {off.good_material_kg > 0 && (
                              <span className="block text-[11px] text-emerald-700 font-normal">
                                Verified Good: {formatNumber(off.good_material_kg)} kg
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs">
                            <span className="font-bold text-emerald-700 block">
                              {off.price_per_kg
                                ? `Final: ${formatCurrency(off.price_per_kg)}/kg`
                                : off.offered_price_per_kg
                                ? `Asking: ${formatCurrency(off.offered_price_per_kg)}/kg`
                                : 'Market Rate'}
                            </span>
                            {off.price_per_kg && off.offered_price_per_kg && (
                              <span className="text-slate-400">
                                Asked: {formatCurrency(off.offered_price_per_kg)}/kg
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-900">
                            {off.total_amount > 0 ? formatCurrency(off.total_amount) : '—'}
                          </td>
                          <td className="px-6 py-4">
                            <Badge
                              variant={
                                off.status === 'approved' || off.status === 'paid'
                                  ? 'success'
                                  : off.status === 'rejected' || off.status === 'cancelled'
                                  ? 'error'
                                  : off.status === 'received'
                                  ? 'info'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {off.status}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right whitespace-nowrap space-x-1">
                            {(off.status === 'pending' || off.status === 'received' || off.status === 'approved') && (
                              <Link
                                href={`/warehouses?grain_sale_id=${off.id}&crop=${encodeURIComponent(off.crop_type)}&qty=${off.quantity_kg}`}
                              >
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<Calendar className="w-3.5 h-3.5 text-canopy" />}
                                >
                                  Book Slot
                                </Button>
                              </Link>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleInspectOffer(off)}
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              View
                            </Button>
                            {(off.status === 'approved' || off.status === 'paid') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  downloadGrainOfferReceiptPdf({
                                    ...off,
                                    farmerName: profile?.name,
                                    farmerPhone: profile?.phone,
                                    farmerCode: profile?.farmer_code,
                                  })
                                }
                                leftIcon={<FileDown className="w-3.5 h-3.5 text-canopy" />}
                              >
                                Receipt
                              </Button>
                            )}
                            {canWithdraw && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setWithdrawTarget(off)}
                                leftIcon={<Trash2 className="w-3.5 h-3.5 text-red-500" />}
                                className="text-red-600 hover:bg-red-50"
                              >
                                Withdraw
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                page={page}
                pageSize={pageSize}
                total={totalOffers}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz);
                  setPage(1);
                }}
                isFetching={offersLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MARKET RATES */}
      {activeTab === 'market_rates' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Historical Market Rate Trend & Linear Projection Chart */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-forest flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-canopy" aria-hidden="true" />
                  Historical Market Price Trend
                </h2>
                <p className="text-xs text-botanical-muted">
                  Recorded mandi price series by commodity with observed trend trajectory.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Select
                  aria-label="Select commodity chart"
                  value={chartCrop}
                  onChange={(e) => setChartCrop(e.target.value)}
                >
                  {['Cotton', 'Paddy', 'Maize', 'Chilli', 'Groundnut', 'Turmeric'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
            </div>
            <MarketRateChart history={rateHistory} cropType={chartCrop} loading={historyLoading} />
          </Card>

          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="w-full sm:w-80">
              <Input
                placeholder="Filter rates by crop or variety…"
                value={rateSearch}
                onChange={(e) => setRateSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter by quality grade"
                value={rateGradeFilter}
                onChange={(e) => setRateGradeFilter(e.target.value)}
              >
                <option value="all">All Grades</option>
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </Select>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <th className="px-6 py-4">Crop Commodity</th>
                      <th className="px-6 py-4">Grade</th>
                      <th className="px-6 py-4">Rate / Kg</th>
                      <th className="px-6 py-4">Rate / Quintal</th>
                      <th className="px-6 py-4">Trend</th>
                      <th className="px-6 py-4">Effective Date</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {filteredRates.map((r) => {
                      const pct = Number(r.change_percentage || 0);
                      return (
                        <tr key={r.id || `${r.crop_type}-${r.grade}`} className="hover:bg-canvas/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-forest">
                            {r.crop_type}
                            {r.variety && (
                              <span className="block text-xs text-botanical-muted font-normal">{r.variety}</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant="info" size="sm">Grade {r.grade}</Badge>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold tabular-nums text-canopy-deep">
                            {formatCurrency(r.price_per_kg)}
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold tabular-nums text-forest">
                            {formatCurrency(r.price_per_qtl ?? Number(r.price_per_kg) * 100)}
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
                          <td className="px-6 py-4 text-xs text-botanical-muted">{formatDate(r.effective_date)}</td>
                          <td className="px-6 py-4 text-right">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                const g = (r.grade === 'B' || r.grade === 'C' ? r.grade : 'A') as GrainGrade;
                                setNewOffer((prev) => ({
                                  ...prev,
                                  crop_type: r.crop_type,
                                  grade: g,
                                  price_per_kg: Number(r.price_per_kg),
                                }));
                                setFormError(null);
                                setIsOfferOpen(true);
                              }}
                            >
                              Sell at Rate
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submit Offer Modal */}
      <Modal
        isOpen={isOfferOpen}
        onClose={() => setIsOfferOpen(false)}
        closeOnBackdrop={false}
        title="Submit Grain Selling Offer"
        description="Provide details of your harvest lot to receive verified procurement confirmation."
      >
        <form onSubmit={handleSubmitOffer} className="space-y-4">
          {formError && (
            <Alert variant="error" onDismiss={() => setFormError(null)}>
              {formError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Crop Commodity"
              value={newOffer.crop_type}
              onChange={(e) => {
                const nextCrop = e.target.value;
                const bench = nextCrop !== '__other__' ? findBenchmarkRate(nextCrop, newOffer.grade || 'A') : null;
                setNewOffer({
                  ...newOffer,
                  crop_type: nextCrop,
                  ...(bench ? { price_per_kg: bench } : {}),
                });
              }}
            >
              {cropOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__other__">Other Commodity…</option>
            </Select>

            <Select
              label="Quality Grade"
              value={newOffer.grade || 'A'}
              onChange={(e) => {
                const nextGrade = e.target.value as GrainGrade;
                const bench =
                  newOffer.crop_type !== '__other__'
                    ? findBenchmarkRate(newOffer.crop_type, nextGrade)
                    : null;
                setNewOffer({
                  ...newOffer,
                  grade: nextGrade,
                  ...(bench ? { price_per_kg: bench } : {}),
                });
              }}
            >
              <option value="A">Grade A (Premium clean moisture &lt;10%)</option>
              <option value="B">Grade B (Standard moisture 10-12%)</option>
              <option value="C">Grade C (Commercial grade)</option>
            </Select>
          </div>

          {newOffer.crop_type === '__other__' && (
            <Input
              label="Specify Crop Commodity"
              placeholder="e.g. Turmeric, Chilli…"
              required
              value={customCropType}
              onChange={(e) => setCustomCropType(e.target.value)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Total Quantity (Kilograms)"
              type="number"
              min="1"
              max="10000000"
              required
              value={newOffer.quantity_kg}
              onChange={(e) => setNewOffer({ ...newOffer, quantity_kg: Number(e.target.value) })}
            />

            <Input
              label="Farmer Asking Price (₹/kg)"
              type="number"
              step="0.25"
              min="0.5"
              value={newOffer.price_per_kg || ''}
              onChange={(e) => setNewOffer({ ...newOffer, price_per_kg: Number(e.target.value) })}
              helperText="Optional — leave or adjust based on live mandi benchmarks"
            />
          </div>

          {crops.length > 0 && (
            <Select
              label="Link to Registered Field (Optional)"
              value={newOffer.crop_id || ''}
              onChange={(e) => setNewOffer({ ...newOffer, crop_id: e.target.value })}
            >
              <option value="">-- Select Standing Crop --</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.crop_name || c.crop_type} ({c.acres} Acres)
                </option>
              ))}
            </Select>
          )}

          <Textarea
            label="Lot Notes (Optional)"
            placeholder="Moisture percentage, harvest batch date, or storage details…"
            rows={2}
            value={newOffer.notes || ''}
            onChange={(e) => setNewOffer({ ...newOffer, notes: e.target.value })}
          />

          {/* Feedforward Estimated Value Preview */}
          <div className="p-4 rounded-2xl bg-meadow border border-botanical-line flex items-center justify-between gap-4">
            <div className="text-xs">
              <Tooltip content="Final payout is pinned to the live daily market rate on verified good material weight after inspection.">
                <span className="font-bold text-forest underline decoration-dotted cursor-help">
                  Estimated Gross Value:
                </span>
              </Tooltip>
              <span className="block font-mono text-botanical-muted mt-0.5 tabular-nums">
                {formatNumber(newOffer.quantity_kg)} kg ×{' '}
                {formatCurrency(
                  Number(newOffer.price_per_kg) ||
                    findBenchmarkRate(newOffer.crop_type, newOffer.grade || 'A') ||
                    0
                )}
                /kg
              </span>
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-forest">
              {formatCurrency(
                (Number(newOffer.quantity_kg) || 0) *
                  (Number(newOffer.price_per_kg) ||
                    findBenchmarkRate(newOffer.crop_type, newOffer.grade || 'A') ||
                    0)
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" size="md" onClick={() => setIsOfferOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submittingOffer}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Submit Offer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Inspect Offer Detail Modal */}
      {inspectOffer && (
        <Modal
          isOpen={!!inspectOffer}
          onClose={() => setInspectOffer(null)}
          title={`Grain Offer #${inspectOffer.id.slice(0, 8)}`}
          description={`${inspectOffer.crop_type} • Grade ${inspectOffer.grade} • Submitted ${formatDate(inspectOffer.created_at)}`}
        >
          <div className="space-y-4 text-xs">
            {inspectLoading && <p className="text-slate-400">Refreshing latest breakdown...</p>}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Raw Lot Weight</span>
                <span className="text-sm font-bold text-slate-900">{formatNumber(inspectOffer.quantity_kg)} kg</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Status</span>
                <span className="text-sm font-bold text-slate-900 capitalize">{inspectOffer.status}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block">Good Material Weight</span>
                <span className="text-sm font-bold text-emerald-900">
                  {formatNumber(inspectOffer.good_material_kg)} kg
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-amber-700 block">Wastage Deducted</span>
                <span className="text-sm font-bold text-amber-900">
                  {formatNumber(inspectOffer.wastage_kg)} kg
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Asking Price / Kg</span>
                <span className="text-sm font-bold text-slate-900">
                  {inspectOffer.offered_price_per_kg ? formatCurrency(inspectOffer.offered_price_per_kg) : 'Market Rate'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-brand-50 border border-brand-200">
                <span className="text-brand-700 block">Total Settlement Amount</span>
                <span className="text-base font-black text-brand-950">
                  {formatCurrency(inspectOffer.total_amount)}
                </span>
              </div>
            </div>

            {inspectOffer.notes && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                <strong className="block mb-1">Notes / Review Remarks:</strong>
                {inspectOffer.notes}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {(inspectOffer.status === 'approved' || inspectOffer.status === 'paid') && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadGrainOfferReceiptPdf({
                      ...inspectOffer,
                      farmerName: profile?.name,
                      farmerPhone: profile?.phone,
                      farmerCode: profile?.farmer_code,
                    })
                  }
                  leftIcon={<FileDown className="w-3.5 h-3.5" />}
                >
                  Download Settlement PDF
                </Button>
              )}
              {inspectOffer.status === 'pending' && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    const target = inspectOffer;
                    setInspectOffer(null);
                    setWithdrawTarget(target);
                  }}
                >
                  Withdraw Offer
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setInspectOffer(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Withdraw Offer Confirmation Modal */}
      {withdrawTarget && (
        <Modal
          isOpen={!!withdrawTarget}
          onClose={() => setWithdrawTarget(null)}
          title="Withdraw Grain Selling Offer"
          description={`Withdraw pending offer #${withdrawTarget.id.slice(0, 8)} (${withdrawTarget.quantity_kg} kg ${withdrawTarget.crop_type})? This cannot be undone.`}
        >
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" size="md" onClick={() => setWithdrawTarget(null)}>
              Keep Offer
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={handleWithdrawConfirm}
              isLoading={withdrawing}
            >
              Confirm Withdraw
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
