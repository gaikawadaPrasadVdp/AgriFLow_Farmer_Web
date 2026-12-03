'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useLocale, useToast } from '@/context';
import { seedService, warehouseService } from '@/services';
import {
  SeedPublic,
  SeedPurchaseOut,
  SeedPurchaseIn,
  SeedPurchaseReceipt,
  WarehousePublic,
  GrainGrade,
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
import { getCropAssetPath } from '@/lib/cropAssets';
import { downloadSeedInvoicePdf } from '@/lib/invoicePdf';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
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
} from 'lucide-react';

function resolveGradePrice(seed: SeedPublic, grade: GrainGrade): number {
  if (grade === 'A' && seed.price_grade_a != null) return Number(seed.price_grade_a);
  if (grade === 'B' && seed.price_grade_b != null) return Number(seed.price_grade_b);
  if (grade === 'C' && seed.price_grade_c != null) return Number(seed.price_grade_c);
  return Number(seed.price_per_kg) || 0;
}

export default function FarmerSeedsPage() {
  const { user, profile } = useAuth();
  const { t, tStatus, tCrop, tGrade, locale } = useLocale();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'catalog' | 'purchases'>('catalog');
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [purchases, setPurchases] = useState<SeedPurchaseOut[]>([]);
  const [warehouses, setWarehouses] = useState<WarehousePublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showCatalogSkeleton = useDelayedLoading(loading && seeds.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<SeedPurchaseReceipt | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);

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
  const [purchaseQty, setPurchaseQty] = useState<number>(50);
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
      const [seedsRes, warehousesRes] = await Promise.allSettled([
        seedService.getSeeds(),
        warehouseService.getWarehouses(),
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
    } catch (err: unknown) {
      setError(parseApiError(err) || t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  }, [selectedWarehouseId]);

  const loadPurchases = useCallback(async () => {
    setPurchasesLoading(true);
    try {
      const res = await seedService.getPurchases(page, pageSize, sortBy, sortOrder);
      setPurchases(safeArray(res.data));
      setTotalPurchases(res.pagination?.total || 0);
      setTotalPages(res.pagination?.total_pages || 1);
    } catch (err: unknown) {
      setError(parseApiError(err) || t('unexpectedError'));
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
    if (!selectedSeed) return;
    setModalError(null);

    const stock = Number(selectedSeed.stock_kg) || 0;
    const maxCap = selectedSeed.max_order_quantity_kg
      ? Math.min(stock, Number(selectedSeed.max_order_quantity_kg))
      : stock;
    const qty = Number(purchaseQty);

    if (!Number.isFinite(qty) || qty <= 0) {
      setModalError(t('invalidQuantity'));
      return;
    }
    if (qty > maxCap) {
      setModalError(`${t('invalidQuantity')} (${t('maxOrderLimit', { qty: maxCap })})`);
      return;
    }
    if (pickupDate && pickupDate < todayStr) {
      setModalError(t('selectValidDate'));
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
        setLastReceipt(res.data);
        const msg = `${res.data.invoice_number} • ${res.data.quantity_kg} ${t('kg')} ${res.data.seed_name} (${formatCurrency(res.data.total_amount, locale)})`;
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
    return seeds.filter((s) => {
      const matchesCat =
        selectedCategory === 'All' ||
        (s.crop_type || '').toLowerCase() === selectedCategory.toLowerCase();
      const matchesStock = !inStockOnly || Number(s.stock_kg) > 0;
      const matchesQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.variety || '').toLowerCase().includes(q) ||
        (s.crop_type || '').toLowerCase().includes(q);
      return matchesCat && matchesStock && matchesQ;
    });
  }, [seeds, search, selectedCategory, inStockOnly]);

  const activePrice = selectedSeed ? resolveGradePrice(selectedSeed, selectedGrade) : 0;
  const maxOrderKg = selectedSeed
    ? selectedSeed.max_order_quantity_kg
      ? Math.min(Number(selectedSeed.stock_kg) || 0, Number(selectedSeed.max_order_quantity_kg))
      : Number(selectedSeed.stock_kg) || 10000
    : 10000;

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
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-botanical-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="rounded border-botanical-line text-canopy focus:ring-canopy"
                />
                {t('inStockOnly')}
              </label>
            </div>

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
                    {cat === 'All' ? t('all') : tCrop(cat)}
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
                const pickupHubs = seed.warehouses && seed.warehouses.length > 0 ? seed.warehouses : warehouses;
                const thumb = seed.image_url || getCropAssetPath(seed.crop_type || seed.name, true);
                return (
                  <Card key={seed.id} className="flex flex-col justify-between p-6">
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumb}
                          alt={seed.name}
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

                      {seed.max_order_quantity_kg && (
                        <p className="text-[11px] text-botanical-faint">
                          {t('maxOrderLimit', { qty: seed.max_order_quantity_kg })}
                        </p>
                      )}
                    </div>

                    <div className="pt-5 mt-5 border-t border-botanical-line flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-botanical-faint block font-semibold">{t('unitPrice')}</span>
                        <span className="font-mono text-xl font-bold text-forest">{formatCurrency(price, locale)}{t('perKg')}</span>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        disabled={stock <= 0}
                        onClick={() => {
                          setModalError(null);
                          setSelectedSeed(seed);
                          setSelectedGrade('A');
                          const cap = seed.max_order_quantity_kg
                            ? Math.min(stock, Number(seed.max_order_quantity_kg))
                            : stock;
                          setPurchaseQty(Math.min(50, Math.max(1, cap)));
                          if (pickupHubs.length > 0) {
                            setSelectedWarehouseId(pickupHubs[0].id);
                          } else {
                            setSelectedWarehouseId('');
                          }
                        }}
                        leftIcon={<ShoppingCart className="w-4 h-4" />}
                      >
                        {t('purchase')}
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
                    onClick={() => setPurchaseQty((q) => Math.max(1, q - 5))}
                    className="p-2.5 rounded-xl border border-botanical-line bg-canvas hover:bg-meadow text-forest"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max={maxOrderKg}
                    required
                    value={purchaseQty}
                    onChange={(e) => setPurchaseQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-botanical-line px-3 py-2 text-center font-mono font-bold text-forest focus:outline-none focus:ring-2 focus:ring-canopy"
                  />
                  <button
                    type="button"
                    onClick={() => setPurchaseQty((q) => Math.min(maxOrderKg, q + 5))}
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
                  {t('gradeOption', { grade: 'A', price: resolveGradePrice(selectedSeed, 'A') })}
                </option>
                <option value="B">
                  {t('gradeOption', { grade: 'B', price: resolveGradePrice(selectedSeed, 'B') })}
                </option>
                <option value="C">
                  {t('gradeOption', { grade: 'C', price: resolveGradePrice(selectedSeed, 'C') })}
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
                {t('confirmOrder')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
