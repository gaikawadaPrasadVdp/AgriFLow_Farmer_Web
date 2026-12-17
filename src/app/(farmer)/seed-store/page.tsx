'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useLocale, useToast } from '@/context';
import { grainSaleService, seedService, warehouseService } from '@/services';
import {
  SeedPublic,
  SeedPurchaseOut,
  SeedPurchaseIn,
  SeedPurchaseReceipt,
  WarehousePublic,
  GrainGrade,
  MarketRateOut,
} from '@/types';
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
  TableSkeleton,
  Alert,
  Tabs,
  PaginationBar,
  SortableTh,
} from '@/components/ui';
import { formatCurrency, formatDate, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath, resolveSafeAssetUrl } from '@/lib/cropAssets';
import { downloadSeedInvoicePdf } from '@/lib/invoicePdf';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { validateFutureOrTodayDateMessage } from '@/lib/validations';
import {
  ShoppingBag,
  Package,
  ShoppingCart,
  Receipt,
  CheckCircle2,
  RefreshCw,
  Search,
  Download,
  Minus,
  Plus,
  SlidersHorizontal,
  MapPin,
  Calendar,
} from 'lucide-react';

const MAX_SEED_ORDER_KG = 50;

function resolveGradePrice(
  seed: SeedPublic,
  grade: GrainGrade,
  marketRates: MarketRateOut[] = []
): number {
  if (grade === 'A' && seed.price_grade_a != null) return Number(seed.price_grade_a);
  if (grade === 'B' && seed.price_grade_b != null) return Number(seed.price_grade_b);
  if (grade === 'C' && seed.price_grade_c != null) return Number(seed.price_grade_c);

  const base = Number(seed.price_per_kg) || 0;
  if (grade === 'A' || base <= 0) return base;

  // Compute dynamic ratio from market rates if matching crop grades exist (matches seed_catalog_screen.dart)
  const cropKey = (seed.crop_type || seed.name || '').trim().toLowerCase();
  if (cropKey && marketRates.length > 0) {
    const rateA = marketRates.find(
      (r) => r.crop_type.trim().toLowerCase() === cropKey && String(r.grade).toUpperCase() === 'A'
    );
    const rateTarget = marketRates.find(
      (r) =>
        r.crop_type.trim().toLowerCase() === cropKey &&
        String(r.grade).toUpperCase() === grade
    );
    if (rateA && rateTarget && Number(rateA.price_per_kg) > 0 && Number(rateTarget.price_per_kg) > 0) {
      return Number(
        (base * (Number(rateTarget.price_per_kg) / Number(rateA.price_per_kg))).toFixed(2)
      );
    }
  }

  // Fallback standard App multipliers: Grade B = 0.90x, Grade C = 0.80x
  if (grade === 'B') return Number((base * 0.9).toFixed(2));
  if (grade === 'C') return Number((base * 0.8).toFixed(2));
  return base;
}

function getEffectiveMaxKg(seed: SeedPublic): number {
  const stock = Math.floor(Number(seed.stock_kg) || 0);
  const backendMax = seed.max_order_quantity_kg
    ? Math.floor(Number(seed.max_order_quantity_kg))
    : MAX_SEED_ORDER_KG;
  return Math.max(0, Math.min(stock, backendMax, MAX_SEED_ORDER_KG));
}

export default function FarmerSeedsPage() {
  const { user, profile } = useAuth();
  const { t, tStatus, tCrop, tGrade, locale } = useLocale();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'catalog' | 'purchases'>('catalog');
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [purchases, setPurchases] = useState<SeedPurchaseOut[]>([]);
  const [warehouses, setWarehouses] = useState<WarehousePublic[]>([]);
  const [marketRates, setMarketRates] = useState<MarketRateOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showCatalogSkeleton = useDelayedLoading(loading && seeds.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<SeedPurchaseReceipt | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<SeedPurchaseOut | null>(null);

  // Filters (matches seed_catalog_screen.dart Filter Sheet)
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [filterWarehouseId, setFilterWarehouseId] = useState('');

  // Quick quantity per seed card (1..50, matching seed_catalog_screen.dart)
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>({});

  // Purchases Pagination & Sorting
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPurchases, setTotalPurchases] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [purchasesLoading, setPurchasesLoading] = useState(false);

  // Purchase Modal State
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedSeed, setSelectedSeed] = useState<SeedPublic | null>(null);
  const [purchaseQty, setPurchaseQty] = useState<number>(1);
  const [selectedGrade, setSelectedGrade] = useState<GrainGrade>('A');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [pickupDate, setPickupDate] = useState<string>(
    new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<string>('warehouse');
  const [purchasing, setPurchasing] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadCatalogAndWarehouses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [seedsRes, warehousesRes, ratesRes] = await Promise.allSettled([
        seedService.getSeeds(),
        warehouseService.getWarehouses(),
        grainSaleService.getMarketRates(),
      ]);

      if (seedsRes.status === 'fulfilled' && seedsRes.value.data) {
        setSeeds(safeArray(seedsRes.value.data));
      }
      if (warehousesRes.status === 'fulfilled' && warehousesRes.value.data) {
        const wList = safeArray<WarehousePublic>(warehousesRes.value.data);
        setWarehouses(wList);
        if (wList.length > 0 && !selectedWarehouseId) {
          setSelectedWarehouseId(wList[0].id);
        }
      }
      if (ratesRes.status === 'fulfilled' && ratesRes.value.data) {
        setMarketRates(safeArray(ratesRes.value.data));
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Failed to load seed catalog. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [selectedWarehouseId]);

  const loadPurchases = useCallback(async () => {
    setPurchasesLoading(true);
    try {
      const res = await seedService.getPurchases(page, pageSize, sortBy, sortOrder);
      const list = safeArray<SeedPurchaseOut>(res.data);
      setPurchases(list);
      setTotalPurchases(res.pagination?.total || 0);
      setTotalPages(res.pagination?.total_pages || 1);
      setInvoiceOrder((curr) => (curr ? list.find((item) => item.id === curr.id) || curr : null));
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Failed to load seed orders.');
    } finally {
      setPurchasesLoading(false);
    }
  }, [page, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    loadCatalogAndWarehouses();
  }, [loadCatalogAndWarehouses]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'purchases') setActiveTab('purchases');
    }
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    seeds.forEach((s) => {
      if (s.crop_type?.trim()) set.add(s.crop_type.trim());
    });
    return Array.from(set);
  }, [seeds]);

  const handleSortPurchases = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const warehouseNameMap = useMemo(() => {
    const map = new Map<string, string>();
    warehouses.forEach((w) => map.set(w.id, w.name));
    return map;
  }, [warehouses]);

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSeed || purchasing) return;
    setModalError(null);

    const stock = Number(selectedSeed.stock_kg) || 0;
    if (stock <= 0) {
      setModalError('This seed variety is currently out of stock.');
      return;
    }

    const maxCap = getEffectiveMaxKg(selectedSeed);
    const qty = Number(purchaseQty);

    if (!Number.isFinite(qty) || qty <= 0) {
      setModalError(t('invalidQuantity'));
      return;
    }
    if (qty > MAX_SEED_ORDER_KG) {
      setModalError(t('maxFiftyKgNotice'));
      return;
    }
    if (qty > maxCap) {
      setModalError(`${t('invalidQuantity')} (${t('maxOrderLimit', { qty: maxCap })})`);
      return;
    }

    const availableHubs =
      selectedSeed.warehouses && selectedSeed.warehouses.length > 0
        ? selectedSeed.warehouses
        : warehouses;
    if (availableHubs.length > 0 && !selectedWarehouseId) {
      setModalError(t('selectValidWarehouse'));
      return;
    }

    const dateErr = validateFutureOrTodayDateMessage(pickupDate, 'Pickup date');
    if (dateErr) {
      setModalError(dateErr);
      return;
    }

    setPurchasing(true);
    try {
      const payload: SeedPurchaseIn = {
        seed_id: selectedSeed.id,
        quantity_kg: qty,
        grade: selectedGrade,
        warehouse_id: selectedWarehouseId || undefined,
        pickup_date: pickupDate || undefined,
        payment_method: paymentMethod,
      };

      const res = await seedService.purchaseSeed(payload);
      if (res.data) {
        const receipt = res.data;
        const boughtSeed = selectedSeed;
        setLastReceipt(receipt);
        setCardQuantities((prev) => ({ ...prev, [boughtSeed.id]: 1 }));
        setInvoiceOrder({
          id: receipt.order_id,
          invoice_number: receipt.invoice_number,
          quantity_kg: receipt.quantity_kg,
          price_per_kg: receipt.price_per_kg,
          total_amount: receipt.total_amount,
          grade: receipt.grade || selectedGrade,
          payment_status: receipt.payment_status,
          pickup_date: receipt.pickup_date || payload.pickup_date || null,
          warehouse_id: receipt.warehouse_id || payload.warehouse_id || null,
          created_at: new Date().toISOString(),
          seed: boughtSeed,
        });
        const msg = `${receipt.invoice_number} • ${receipt.quantity_kg} ${t('kg')} ${receipt.seed_name} (${formatCurrency(receipt.total_amount, locale)})`;
        setSuccessMsg(msg);
        showToast({ title: t('purchaseSuccessful'), message: msg, variant: 'success' });
        setSelectedSeed(null);
        await Promise.all([loadCatalogAndWarehouses(), loadPurchases()]);
        setActiveTab('purchases');
      }
    } catch (err: unknown) {
      setModalError(parseApiError(err));
    } finally {
      setPurchasing(false);
    }
  };

  const filteredSeeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    return seeds.filter((s) => {
      const price = Number(s.price_per_kg) || 0;
      const matchesCat =
        selectedCategory === 'All' ||
        (s.crop_type || '').toLowerCase() === selectedCategory.toLowerCase();
      const matchesStock = !inStockOnly || Number(s.stock_kg) > 0;
      const matchesMin = minP === null || !Number.isFinite(minP) || price >= minP;
      const matchesMax = maxP === null || !Number.isFinite(maxP) || price <= maxP;
      const matchesWh =
        !filterWarehouseId ||
        s.warehouse_id === filterWarehouseId ||
        (s.warehouse_ids && s.warehouse_ids.includes(filterWarehouseId)) ||
        (s.warehouses && s.warehouses.some((w) => w.id === filterWarehouseId));
      const matchesQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.variety || '').toLowerCase().includes(q) ||
        (s.crop_type || '').toLowerCase().includes(q);
      return matchesCat && matchesStock && matchesMin && matchesMax && matchesWh && matchesQ;
    });
  }, [seeds, search, selectedCategory, inStockOnly, minPrice, maxPrice, filterWarehouseId]);

  const activeFilterCount =
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (filterWarehouseId ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (selectedCategory !== 'All' ? 1 : 0);

  const activePrice = selectedSeed ? resolveGradePrice(selectedSeed, selectedGrade, marketRates) : 0;
  const maxOrderKg = selectedSeed ? Math.max(1, getEffectiveMaxKg(selectedSeed)) : MAX_SEED_ORDER_KG;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <ShoppingBag className="w-7 h-7 text-canopy" />
            {t('seedStoreTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('seedStoreSubtitle')}
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          onClick={() => {
            loadCatalogAndWarehouses();
            loadPurchases();
          }}
          isLoading={loading || purchasesLoading}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          {t('refreshStore')}
        </Button>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {/* Instant Invoice Success Receipt Banner (matching Flutter successInvoice view) */}
      {lastReceipt && (
        <Card className="p-5 bg-meadow/70 border-canopy/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-scaleUp">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-forest text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-forest">
                {t('purchaseSuccessful')} •{' '}
                <span className="font-mono">{lastReceipt.invoice_number}</span>
              </div>
              <p className="text-xs text-botanical-muted mt-0.5">
                {lastReceipt.seed_name} ({lastReceipt.quantity_kg} {t('kg')} • {tGrade(lastReceipt.grade || 'A')}) •{' '}
                <strong className="text-forest">{formatCurrency(lastReceipt.total_amount, locale)}</strong> •{' '}
                {tStatus(lastReceipt.payment_status_label || lastReceipt.payment_status)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() =>
                downloadSeedInvoicePdf({
                  ...lastReceipt,
                  locale,
                  farmerName: profile?.name || user?.name,
                  farmerPhone: profile?.phone || user?.phone,
                  farmerCode: profile?.farmer_code,
                })
              }
            >
              {t('downloadInvoice')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setLastReceipt(null)}>
              {t('close')}
            </Button>
          </div>
        </Card>
      )}

      <Tabs
        tabs={[
          { id: 'catalog', label: t('browseSeeds'), icon: <Package className="w-4 h-4" /> },
          {
            id: 'purchases',
            label: t('purchaseHistory'),
            icon: <Receipt className="w-4 h-4" />,
            badge: totalPurchases,
          },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as typeof activeTab)}
      />

      {/* TAB 1: CATALOG */}
      {activeTab === 'catalog' && (
        <div className="space-y-5 animate-fadeIn">
          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="w-full sm:w-80">
                <Input
                  placeholder={t('searchSeedsPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-botanical-muted cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="rounded border-botanical-line text-canopy focus:ring-canopy"
                  />
                  {t('inStockOnly')}
                </label>

                <Button
                  variant={showFiltersPanel || activeFilterCount > 0 ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={() => setShowFiltersPanel((prev) => !prev)}
                  leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                >
                  {t('filtersLabel')}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </Button>
              </div>
            </div>

            {showFiltersPanel && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-botanical-line animate-fadeIn items-end">
                <Input
                  label={t('minPriceLabel')}
                  type="number"
                  min="0"
                  placeholder="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
                <Input
                  label={t('maxPriceLabel')}
                  type="number"
                  min="0"
                  placeholder="5000"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
                <Select
                  label={t('pickupWarehouse')}
                  value={filterWarehouseId}
                  onChange={(e) => setFilterWarehouseId(e.target.value)}
                >
                  <option value="">{t('allWarehousesLabel')}</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('All');
                    setInStockOnly(false);
                    setMinPrice('');
                    setMaxPrice('');
                    setFilterWarehouseId('');
                  }}
                >
                  {t('clearFilters')}
                </Button>
              </div>
            )}

            {categories.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory pt-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`snap-start px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      selectedCategory === cat
                        ? 'bg-forest text-white shadow-xs'
                        : 'bg-canvas text-botanical-muted border border-botanical-line hover:bg-meadow'
                    }`}
                  >
                    {cat === 'All' ? t('allCropsLabel') : tCrop(cat)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {showCatalogSkeleton ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="p-6 rounded-2xl bg-white border border-botanical-line space-y-4">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ))}
            </div>
          ) : filteredSeeds.length === 0 ? (
            <Card className="p-12 text-center text-botanical-muted space-y-1">
              <p className="font-bold text-forest">{t('noSeedsFound')}</p>
              <p className="text-xs">{t('noSeedsFoundDesc')}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSeeds.map((seed) => {
                const stock = Number(seed.stock_kg) || 0;
                const price = Number(seed.price_per_kg) || 0;
                const oldPrice = seed.old_price ? Number(seed.old_price) : 0;
                const effectiveMax = getEffectiveMaxKg(seed);
                const cardQty = Math.min(Math.max(1, cardQuantities[seed.id] ?? 1), Math.max(1, effectiveMax));
                const pickupHubs = seed.warehouses && seed.warehouses.length > 0 ? seed.warehouses : warehouses;
                const fallbackThumb = getCropAssetPath(seed.crop_type || seed.name, true);
                const thumb = resolveSafeAssetUrl(seed.image_url, seed.crop_type || seed.name, true);
                return (
                  <Card key={seed.id} className="flex flex-col justify-between p-6">
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumb}
                          alt={seed.name}
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallbackApplied === '1') return;
                            e.currentTarget.dataset.fallbackApplied = '1';
                            e.currentTarget.src = fallbackThumb;
                          }}
                          className="w-20 h-20 rounded-2xl object-cover border border-botanical-line shrink-0 bg-canvas"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <Badge variant={stock > 0 ? 'success' : 'neutral'} size="sm">
                            {stock > 0 ? t('availableQty', { qty: stock }) : t('outOfStock')}
                          </Badge>
                          <h3 className="text-base font-extrabold text-forest leading-snug">
                            {seed.name}
                          </h3>
                          <p className="text-[11px] font-bold text-canopy uppercase tracking-wide truncate">
                            {seed.variety || (seed.crop_type ? tCrop(seed.crop_type) : '')}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-botanical-muted line-clamp-3 leading-relaxed">
                        {seed.description || ''}
                      </p>

                      <p className="text-[11px] text-botanical-faint">
                        {t('maxOrderLimit', { qty: Math.min(seed.max_order_quantity_kg ? Number(seed.max_order_quantity_kg) : MAX_SEED_ORDER_KG, MAX_SEED_ORDER_KG) })}
                      </p>
                    </div>

                    <div className="pt-5 mt-5 border-t border-botanical-line space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="text-[11px] text-botanical-faint block font-semibold">{t('unitPrice')}</span>
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-xl font-bold text-forest">{formatCurrency(price, locale)}{t('perKg')}</span>
                            {oldPrice > price && (
                              <span className="font-mono text-xs line-through text-botanical-faint">
                                {formatCurrency(oldPrice, locale)}
                              </span>
                            )}
                          </div>
                        </div>

                        {stock > 0 && (
                          <div className="inline-flex items-center rounded-xl border border-botanical-line bg-canvas p-0.5">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${seed.name}`}
                              onClick={() =>
                                setCardQuantities((prev) => ({
                                  ...prev,
                                  [seed.id]: Math.max(1, cardQty - 1),
                                }))
                              }
                              className="p-1.5 rounded-lg text-forest hover:bg-meadow disabled:opacity-40"
                              disabled={cardQty <= 1}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 font-mono text-xs font-bold text-forest">
                              {cardQty} {t('kg')}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${seed.name}`}
                              onClick={() =>
                                setCardQuantities((prev) => ({
                                  ...prev,
                                  [seed.id]: Math.min(Math.max(1, effectiveMax), cardQty + 1),
                                }))
                              }
                              className="p-1.5 rounded-lg text-forest hover:bg-meadow disabled:opacity-40"
                              disabled={cardQty >= Math.max(1, effectiveMax)}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full"
                        disabled={stock <= 0}
                        onClick={() => {
                          setModalError(null);
                          setSelectedSeed(seed);
                          setSelectedGrade('A');
                          setPurchaseQty(Math.min(effectiveMax || 1, Math.max(1, cardQty)));
                          if (filterWarehouseId && pickupHubs.some((w) => w.id === filterWarehouseId)) {
                            setSelectedWarehouseId(filterWarehouseId);
                          } else if (pickupHubs.length > 0) {
                            setSelectedWarehouseId(pickupHubs[0].id);
                          } else {
                            setSelectedWarehouseId('');
                          }
                        }}
                        leftIcon={<ShoppingCart className="w-4 h-4" />}
                      >
                        {locale === 'en' ? 'Order Seed' : t('purchase')}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PURCHASE HISTORY */}
      {activeTab === 'purchases' && (
        <div className="space-y-4 animate-fadeIn">
          {purchasesLoading && purchases.length === 0 ? (
            <TableSkeleton rows={5} />
          ) : purchases.length === 0 ? (
            <Card className="p-12 text-center space-y-3">
              <Receipt className="w-12 h-12 text-botanical-faint mx-auto" />
              <h3 className="font-bold text-forest">{t('noPurchaseHistory')}</h3>
              <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                {t('noPurchaseHistoryDesc')}
              </p>
              <Button variant="primary" size="sm" onClick={() => setActiveTab('catalog')}>
                {t('browseCatalogBtn')}
              </Button>
            </Card>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <SortableTh
                        label={t('invoiceCol')}
                        column="created_at"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSortPurchases}
                      />
                      <th className="px-6 py-4">{t('seedVarietyCol')}</th>
                      <SortableTh
                        label={t('quantityCol')}
                        column="quantity_kg"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSortPurchases}
                      />
                      <SortableTh
                        label={t('totalPriceCol')}
                        column="total_amount"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSortPurchases}
                      />
                      <th className="px-6 py-4">{t('pickupDetailsCol')}</th>
                      <SortableTh
                        label={t('paymentCol')}
                        column="payment_status"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSortPurchases}
                      />
                      <th className="px-6 py-4 text-right">{t('invoiceActionCol')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {purchases.map((p) => {
                      const whName = p.warehouse_id
                        ? warehouseNameMap.get(p.warehouse_id) || t('pickupWarehouse')
                        : t('pickupWarehouse');
                      return (
                        <tr key={p.id} className="hover:bg-canvas/50 transition-colors">
                          <td className="px-6 py-4">
                            <span className="font-mono font-bold text-forest block text-xs">
                              {p.invoice_number || `#${p.id.slice(0, 8)}`}
                            </span>
                            <span className="text-xs text-botanical-faint">{formatDate(p.created_at, locale)}</span>
                          </td>
                          <td className="px-6 py-4 font-bold text-forest">
                            {p.seed?.name || t('seedVarietyCol')}
                            <span className="block text-xs text-botanical-muted font-normal">
                              {tGrade(p.grade || 'A')} • <span className="font-mono">{formatCurrency(p.price_per_kg, locale)}{t('perKg')}</span>
                            </span>
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold text-forest">{p.quantity_kg} {t('kg')}</td>
                          <td className="px-6 py-4 font-mono font-bold text-canopy-deep">
                            {formatCurrency(p.total_amount, locale)}
                          </td>
                          <td className="px-6 py-4 text-xs text-botanical-muted">
                            {whName}
                            {p.pickup_date && (
                              <span className="block text-botanical-faint">{formatDate(p.pickup_date, locale)}</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <Badge
                              variant={
                                p.payment_status === 'paid'
                                  ? 'success'
                                  : p.payment_status === 'failed'
                                  ? 'error'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {tStatus(p.payment_status)}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Receipt className="w-3.5 h-3.5" />}
                                onClick={() => setInvoiceOrder(p)}
                              >
                                {t('orderInvoiceTitle')}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Download className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  downloadSeedInvoicePdf({
                                    ...p,
                                    locale,
                                    warehouseName: whName,
                                    farmerName: profile?.name || user?.name,
                                    farmerPhone: profile?.phone || user?.phone,
                                    farmerCode: profile?.farmer_code,
                                  })
                                }
                              >
                                PDF
                              </Button>
                            </div>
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
                total={totalPurchases}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz);
                  setPage(1);
                }}
                isFetching={purchasesLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* Buy Seed Modal */}
      {selectedSeed && (
        <Modal
          isOpen={!!selectedSeed}
          onClose={() => setSelectedSeed(null)}
          closeOnBackdrop={false}
          title={t('orderSeedTitle', { name: selectedSeed.name })}
          description={`${selectedSeed.variety || (selectedSeed.crop_type ? tCrop(selectedSeed.crop_type) : '')} • ${t('availableQty', { qty: selectedSeed.stock_kg })}`}
        >
          <form onSubmit={handlePurchaseSubmit} className="space-y-4">
            {modalError && (
              <Alert variant="error" onDismiss={() => setModalError(null)}>
                {modalError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-forest mb-1.5">
                  {t('quantityKg')}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPurchaseQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 rounded-xl border border-botanical-line bg-canvas hover:bg-meadow text-forest"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max={maxOrderKg}
                    required
                    value={purchaseQty}
                    onChange={(e) => setPurchaseQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-botanical-line px-3 py-2 text-center font-mono font-bold text-forest focus:outline-none focus:ring-2 focus:ring-canopy"
                  />
                  <button
                    type="button"
                    onClick={() => setPurchaseQty((q) => Math.min(maxOrderKg, q + 1))}
                    className="p-2.5 rounded-xl border border-botanical-line bg-canvas hover:bg-meadow text-forest"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] text-botanical-muted mt-1">{t('maxOrderLimit', { qty: maxOrderKg })}</p>
              </div>

              <Select
                label={t('seedQualityGrade')}
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value as GrainGrade)}
              >
                <option value="A">
                  {t('gradeOption', { grade: 'A', price: resolveGradePrice(selectedSeed, 'A', marketRates) })}
                </option>
                <option value="B">
                  {t('gradeOption', { grade: 'B', price: resolveGradePrice(selectedSeed, 'B', marketRates) })}
                </option>
                <option value="C">
                  {t('gradeOption', { grade: 'C', price: resolveGradePrice(selectedSeed, 'C', marketRates) })}
                </option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label={t('pickupWarehouse')}
                value={selectedWarehouseId}
                onChange={(e) => setSelectedWarehouseId(e.target.value)}
              >
                <option value="">{t('selectWarehouse')}</option>
                {(selectedSeed.warehouses && selectedSeed.warehouses.length > 0
                  ? selectedSeed.warehouses
                  : warehouses
                ).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} {w.location ? `(${w.location})` : ''}
                  </option>
                ))}
              </Select>

              <Input
                label={t('preferredPickupDate')}
                type="date"
                min={todayStr}
                required
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
              />
            </div>

            <Select
              label={t('paymentMethod')}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="warehouse">{t('payAtWarehouse')}</option>
              <option value="bank_transfer">Bank Transfer / NEFT</option>
              <option value="upi">UPI / QR</option>
            </Select>

            <div className="p-3.5 rounded-xl bg-amberwarm-soft/50 border border-amberwarm/30 text-xs text-forest">
              <strong>{t('payAtWarehouse')}:</strong> {t('payAtWarehouseDesc')}
            </div>

            <div className="p-4 rounded-2xl bg-meadow border border-botanical-line flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-forest block">{t('totalPayable')}:</span>
                <span className="text-xs font-mono text-botanical-muted">
                  {purchaseQty} {t('kg')} × {formatCurrency(activePrice, locale)}
                </span>
              </div>
              <div className="font-mono text-2xl font-bold text-forest">
                {formatCurrency(purchaseQty * activePrice, locale)}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setSelectedSeed(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                isLoading={purchasing}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
              >
                {locale === 'en' ? 'Confirm Seed Order' : t('confirmOrder')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Full Order Invoice Modal (matches seed_catalog_screen.dart _OrderInvoiceSheet) */}
      <Modal
        isOpen={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrder(null)}
        title={t('orderInvoiceTitle')}
        description={
          invoiceOrder
            ? `Invoice: ${invoiceOrder.invoice_number || `#${invoiceOrder.id.slice(0, 8)}`}`
            : undefined
        }
        maxWidth="md"
      >
        {invoiceOrder && (() => {
          const whName = invoiceOrder.warehouse_id
            ? warehouseNameMap.get(invoiceOrder.warehouse_id) || t('pickupWarehouse')
            : t('pickupWarehouse');
          return (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-forest text-white flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-canopy-light font-bold">{t('brandName')}</div>
                  <div className="font-mono text-lg font-bold">
                    {invoiceOrder.invoice_number || `#${invoiceOrder.id.slice(0, 8)}`}
                  </div>
                </div>
                <Badge
                  variant={
                    invoiceOrder.payment_status === 'paid'
                      ? 'success'
                      : invoiceOrder.payment_status === 'failed'
                      ? 'error'
                      : 'warning'
                  }
                >
                  {tStatus(invoiceOrder.payment_status)}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">Order Date</span>
                  <span className="font-bold text-forest flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3.5 h-3.5 text-canopy" />
                    {formatDate(invoiceOrder.created_at, locale)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">{t('pickupWarehouse')}</span>
                  <span className="font-bold text-forest flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-canopy shrink-0" />
                    {whName}
                  </span>
                </div>
                {invoiceOrder.pickup_date && (
                  <div className="p-3 rounded-xl bg-canvas border border-botanical-line col-span-2">
                    <span className="text-botanical-muted block">{t('preferredPickupDate')}</span>
                    <span className="font-bold text-forest">
                      {formatDate(invoiceOrder.pickup_date, locale)}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-canvas border border-botanical-line space-y-2 text-xs">
                <div className="flex justify-between font-bold text-forest text-sm">
                  <span>{invoiceOrder.seed?.name || t('seedVarietyCol')}</span>
                  <span>{tGrade(invoiceOrder.grade || 'A')}</span>
                </div>
                <div className="flex justify-between text-botanical-muted">
                  <span>
                    {invoiceOrder.quantity_kg} {t('kg')} × {formatCurrency(invoiceOrder.price_per_kg, locale)}{t('perKg')}
                  </span>
                  <span className="font-mono font-bold text-forest text-base">
                    {formatCurrency(invoiceOrder.total_amount, locale)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-botanical-line">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadPurchases}
                  isLoading={purchasesLoading}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                >
                  {t('refreshStatusBtn')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Download className="w-4 h-4" />}
                  onClick={() =>
                    downloadSeedInvoicePdf({
                      ...invoiceOrder,
                      locale,
                      warehouseName: whName,
                      farmerName: profile?.name || user?.name,
                      farmerPhone: profile?.phone || user?.phone,
                      farmerCode: profile?.farmer_code,
                    })
                  }
                >
                  {t('downloadInvoice')}
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
