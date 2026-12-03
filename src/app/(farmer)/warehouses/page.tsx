'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useLocale, useToast } from '@/context';
import { grainSaleService, warehouseService } from '@/services';
import { WarehousePublic, WarehouseSlotPublic, BookingOut, BookSlotIn, GrainOfferOut, MarketRateOut } from '@/types';
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  Modal,
  Skeleton,
  TableSkeleton,
  Alert,
  Tabs,
  PaginationBar,
} from '@/components/ui';
import { formatCurrency, formatDate, formatNumber, parseApiError, safeArray } from '@/lib/utils';
import { formatQuintals } from '@/lib/cropAssets';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { validateDeliveryOriginMessage, validateFutureOrTodayDateMessage } from '@/lib/validations';
import {
  Warehouse,
  Calendar,
  MapPin,
  Trash2,
  CheckCircle2,
  Building,
  RefreshCw,
  Search,
  Phone,
  Eye,
  AlertTriangle,
} from 'lucide-react';

interface ConfirmedBookingSummary {
  bookingId: string;
  warehouseName: string;
  grainType: string;
  quantityKg: number;
  bookingDate: string;
  slotLabel?: string;
  vehicleNumber?: string;
  deliveryAddress: string;
  status: string;
}

export default function FarmerWarehousesPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const { t, tStatus, tCrop, locale } = useLocale();
  const [activeTab, setActiveTab] = useState<'warehouses' | 'bookings'>('warehouses');
  const [warehouses, setWarehouses] = useState<WarehousePublic[]>([]);
  const [bookings, setBookings] = useState<BookingOut[]>([]);
  const [grainOffers, setGrainOffers] = useState<GrainOfferOut[]>([]);
  const [marketRates, setMarketRates] = useState<MarketRateOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [bookingsLoading, setBookingsLoading] = useState<boolean>(false);
  const showHubsSkeleton = useDelayedLoading(loading && warehouses.length === 0, 300);
  const showBookingsSkeleton = useDelayedLoading(bookingsLoading && bookings.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Warehouse search, district & capacity filter (matches grain_sales_screen.dart)
  const [hubSearch, setHubSearch] = useState('');
  const [hubDistrictFilter, setHubDistrictFilter] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Warehouse Details Modal (matches _showWarehouseDetailsSheet)
  const [detailWarehouse, setDetailWarehouse] = useState<WarehousePublic | null>(null);
  const [detailSlots, setDetailSlots] = useState<WarehouseSlotPublic[]>([]);
  const [loadingDetailSlots, setLoadingDetailSlots] = useState(false);

  // Bookings pagination & filter
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalBookings, setTotalBookings] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');

  // Booking Details & Confirmation Pass Modals
  const [detailBooking, setDetailBooking] = useState<BookingOut | null>(null);
  const [confirmedPass, setConfirmedPass] = useState<ConfirmedBookingSummary | null>(null);

  // Booking Modal State
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehousePublic | null>(null);
  const [slots, setSlots] = useState<WarehouseSlotPublic[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [slotId, setSlotId] = useState('');
  const [linkedGrainSaleId, setLinkedGrainSaleId] = useState('');
  const [grainType, setGrainType] = useState('Cotton');
  const [quantityKg, setQuantityKg] = useState<number>(1000);
  const [bookingDate, setBookingDate] = useState(
    new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Cancel confirmation modal
  const [cancelTarget, setCancelTarget] = useState<BookingOut | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadWarehouses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const wRes = await warehouseService.getWarehouses();
      if (wRes.data) {
        setWarehouses(safeArray(wRes.data));
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to load warehouses.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const apiStatus =
        statusFilter === 'active_group' || statusFilter === 'completed_group'
          ? 'all'
          : statusFilter;
      const bRes = await warehouseService.getBookings(page, pageSize, apiStatus);
      setBookings(safeArray(bRes.data));
      setTotalBookings(bRes.pagination?.total || 0);
      setTotalPages(bRes.pagination?.total_pages || 1);
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to load bookings.');
    } finally {
      setBookingsLoading(false);
    }
  }, [page, pageSize, statusFilter]);

  useEffect(() => {
    loadWarehouses();
    grainSaleService
      .getOffers({ page: 1, pageSize: 25 })
      .then((res) => {
        const active = safeArray<GrainOfferOut>(res.data).filter(
          (o) => o.status === 'pending' || o.status === 'received' || o.status === 'approved'
        );
        setGrainOffers(active);
      })
      .catch(() => {});
    grainSaleService
      .getMarketRates()
      .then((res) => setMarketRates(safeArray(res.data)))
      .catch(() => {});
  }, [loadWarehouses]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('tab') === 'bookings') {
      setActiveTab('bookings');
    }
    const saleId = sp.get('grain_sale_id');
    const crop = sp.get('crop');
    const qty = sp.get('qty');
    if (saleId) setLinkedGrainSaleId(saleId);
    if (crop) setGrainType(crop);
    if (qty && Number(qty) > 0) setQuantityKg(Number(qty));
  }, []);

  const handleOpenWarehouseDetails = async (w: WarehousePublic) => {
    setDetailWarehouse(w);
    setLoadingDetailSlots(true);
    try {
      const res = await warehouseService.getSlots(w.id);
      const list = safeArray<WarehouseSlotPublic>(res.data).filter(
        (s) =>
          s.status !== 'closed' &&
          s.status !== 'full' &&
          s.available_bookings > 0 &&
          (!s.slot_date || s.slot_date.slice(0, 10) >= todayStr)
      );
      setDetailSlots(list);
    } catch {
      setDetailSlots([]);
    } finally {
      setLoadingDetailSlots(false);
    }
  };

  const handleOpenBookModal = async (w: WarehousePublic, preselectedSlot?: WarehouseSlotPublic) => {
    setDetailWarehouse(null);
    setSelectedWarehouse(w);
    setModalError(null);
    setLoadingSlots(true);
    const defaultOrigin =
      [profile?.village, profile?.district, profile?.state].filter(Boolean).join(', ') ||
      profile?.address ||
      'Farm Dispatch Point';
    setDeliveryAddress(defaultOrigin);
    try {
      const res = await warehouseService.getSlots(w.id);
      const list = safeArray<WarehouseSlotPublic>(res.data).filter(
        (s) =>
          s.status !== 'closed' &&
          s.status !== 'full' &&
          s.available_bookings > 0 &&
          (!s.slot_date || s.slot_date.slice(0, 10) >= todayStr)
      );
      setSlots(list);
      if (preselectedSlot) {
        setSlotId(preselectedSlot.id);
        if (preselectedSlot.slot_date) {
          setBookingDate(preselectedSlot.slot_date.slice(0, 10));
        }
      } else if (list.length > 0) {
        setSlotId(list[0].id);
        if (list[0].slot_date) {
          setBookingDate(list[0].slot_date.slice(0, 10));
        }
      } else {
        setSlotId('');
      }
    } catch {
      setSlots([]);
      setSlotId('');
    } finally {
      setLoadingSlots(false);
    }
  };

  const duplicateActiveBooking = useMemo(() => {
    if (!selectedWarehouse || !bookingDate) return null;
    return (
      bookings.find(
        (b) =>
          b.warehouse?.id === selectedWarehouse.id &&
          b.booking_date?.slice(0, 10) === bookingDate.slice(0, 10) &&
          (b.status === 'pending' || b.status === 'confirmed')
      ) || null
    );
  }, [bookings, selectedWarehouse, bookingDate]);

  const handleBookSlotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWarehouse || bookingSubmitting) return;
    setModalError(null);

    const qty = Number(quantityKg);
    const trimmedGrain = grainType.trim();
    const trimmedAddr = deliveryAddress.trim();
    const availCap = Number(selectedWarehouse.available_capacity ?? 0);

    if (availCap <= 0) {
      setModalError('This warehouse currently has zero available intake capacity.');
      return;
    }
    if (trimmedGrain.length < 2) {
      setModalError(t('validationRequired'));
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000000) {
      setModalError(t('validationPositiveNumber'));
      return;
    }
    if (availCap > 0 && qty > availCap) {
      setModalError(`Requested quantity exceeds available hub capacity (${formatNumber(availCap)} kg).`);
      return;
    }
    const dateErr = validateFutureOrTodayDateMessage(bookingDate, 'Booking date');
    if (dateErr) {
      setModalError(dateErr);
      return;
    }
    const addrErr = validateDeliveryOriginMessage(trimmedAddr);
    if (addrErr) {
      setModalError(addrErr);
      return;
    }
    if (duplicateActiveBooking) {
      setModalError(t('duplicateBookingWarning'));
      return;
    }

    setBookingSubmitting(true);
    try {
      const payload: BookSlotIn = {
        warehouse_id: selectedWarehouse.id,
        ...(slotId ? { warehouse_slot_id: slotId } : {}),
        ...(linkedGrainSaleId ? { grain_sale_id: linkedGrainSaleId } : {}),
        grain_type: trimmedGrain,
        quantity_kg: qty,
        booking_date: bookingDate,
        delivery_address: trimmedAddr,
        vehicle_number: vehicleNumber.trim() ? vehicleNumber.trim().toUpperCase() : undefined,
        notes: notes.trim() || undefined,
      };

      const pickedSlot = slots.find((s) => s.id === slotId);
      const res = await warehouseService.bookSlot(payload);
      if (res.data) {
        const msg = `${selectedWarehouse.name} (${tStatus(res.data.status)})`;
        setSuccessMsg(t('bookingSuccess'));
        showToast({ title: t('bookingSuccess'), message: msg, variant: 'success' });
        setConfirmedPass({
          bookingId: res.data.booking_id,
          warehouseName: selectedWarehouse.name,
          grainType: trimmedGrain,
          quantityKg: qty,
          bookingDate,
          slotLabel: pickedSlot
            ? pickedSlot.slot_time || `${pickedSlot.start_time} - ${pickedSlot.end_time}`
            : 'Direct Warehouse Intake',
          vehicleNumber: vehicleNumber.trim() ? vehicleNumber.trim().toUpperCase() : undefined,
          deliveryAddress: trimmedAddr,
          status: res.data.status,
        });
        setSelectedWarehouse(null);
        setVehicleNumber('');
        setNotes('');
        await Promise.all([loadWarehouses(), loadBookings()]);
        setActiveTab('bookings');
      }
    } catch (err: unknown) {
      setModalError(parseApiError(err));
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError(null);
    try {
      await warehouseService.cancelBooking(cancelTarget.id);
      const msg = `#${cancelTarget.id.slice(0, 8)}`;
      setSuccessMsg(t('bookingCancelledSuccess'));
      showToast({ title: t('bookingCancelledSuccess'), message: msg, variant: 'info' });
      setCancelTarget(null);
      await Promise.all([loadWarehouses(), loadBookings()]);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setCancelling(false);
    }
  };

  const warehouseDistricts = useMemo(() => {
    const set = new Set<string>();
    warehouses.forEach((w) => {
      const loc = (w.location || '').trim();
      if (loc) set.add(loc);
    });
    return Array.from(set).sort();
  }, [warehouses]);

  const visibleWarehouses = useMemo(() => {
    const q = hubSearch.trim().toLowerCase();
    return warehouses.filter((w) => {
      const matchesQ =
        !q ||
        w.name.toLowerCase().includes(q) ||
        (w.location || '').toLowerCase().includes(q) ||
        (w.address || '').toLowerCase().includes(q);
      const matchesDistrict =
        hubDistrictFilter === 'all' || (w.location || '').trim() === hubDistrictFilter;
      const matchesAvail = !availableOnly || (w.status !== 'Full' && Number(w.available_capacity) > 0);
      return matchesQ && matchesDistrict && matchesAvail;
    });
  }, [warehouses, hubSearch, hubDistrictFilter, availableOnly]);

  const visibleBookings = useMemo(() => {
    const activeSet = new Set(['pending', 'confirmed', 'delivered', 'inspected']);
    const list = bookings.filter((b) => {
      if (statusFilter === 'active_group') return activeSet.has(b.status);
      if (statusFilter === 'completed_group') return b.status === 'completed' || b.status === 'cancelled';
      return true;
    });
    return [...list].sort((a, b) => {
      const aActive = activeSet.has(a.status) ? 0 : 1;
      const bActive = activeSet.has(b.status) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [bookings, statusFilter]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <Warehouse className="w-7 h-7 text-amberwarm" />
            {t('storageHubs')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('warehousesSubtitle')}
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          onClick={() => {
            loadWarehouses();
            loadBookings();
          }}
          isLoading={loading || bookingsLoading}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          {t('refresh')}
        </Button>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {/* Tabs */}
      <Tabs
        tabs={[
          { id: 'warehouses', label: t('storageHubs'), icon: <Building className="w-4 h-4" /> },
          {
            id: 'bookings',
            label: t('myBookings'),
            icon: <Calendar className="w-4 h-4" />,
            badge: totalBookings,
          },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as typeof activeTab)}
      />

      {/* TAB 1: WAREHOUSES */}
      {activeTab === 'warehouses' && (
        <div className="space-y-6 animate-fadeIn">
          {linkedGrainSaleId && (
            <Alert variant="info">
              Linking booking to Grain Sale Offer <strong>#{linkedGrainSaleId.slice(0, 8)}</strong> ({grainType} • {formatNumber(quantityKg)} kg). Choose a warehouse below to complete your slot booking.
            </Alert>
          )}

          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="w-full sm:w-80">
                <Input
                  placeholder={t('search')}
                  value={hubSearch}
                  onChange={(e) => setHubSearch(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-botanical-muted cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={(e) => setAvailableOnly(e.target.checked)}
                    className="rounded border-botanical-line text-canopy focus:ring-canopy"
                  />
                  {t('availableCapOnly')}
                </label>

                {warehouseDistricts.length > 0 && (
                  <div className="w-48">
                    <Select
                      aria-label={t('warehouseLocation')}
                      value={hubDistrictFilter}
                      onChange={(e) => setHubDistrictFilter(e.target.value)}
                    >
                      <option value="all">{t('all')} Locations</option>
                      {warehouseDistricts.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>
            </div>
          </div>

          {showHubsSkeleton ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="p-6 rounded-2xl bg-white border border-botanical-line space-y-3">
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ))}
            </div>
          ) : visibleWarehouses.length === 0 ? (
            <Card className="p-12 text-center text-botanical-muted">
              <p className="font-bold text-forest">{t('noWarehousesFound')}</p>
              <p className="text-xs mt-1">{t('noWarehousesDesc')}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleWarehouses.map((w) => {
                const availKg = Number(w.available_capacity ?? 0);
                const totalKg = Number(w.capacity ?? w.total_capacity_kg ?? 0);
                const isFull = w.status === 'Full' || availKg <= 0;
                return (
                  <Card key={w.id} className="flex flex-col justify-between hover:border-canopy/50 transition-all p-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-harvest-50 text-harvest-700 flex items-center justify-center font-bold">
                          <Building className="w-6 h-6" />
                        </div>
                        <Badge
                          variant={
                            w.status === 'Full'
                              ? 'error'
                              : w.status === 'Moderate'
                              ? 'warning'
                              : 'success'
                          }
                          size="sm"
                        >
                          {w.status || 'Available'}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-bold text-forest">{w.name}</h3>
                        <p className="text-xs font-semibold text-canopy flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{w.location || w.address}</span>
                        </p>
                      </div>

                      <div className="space-y-2 py-3 border-y border-botanical-line text-xs text-botanical-muted">
                        <div className="flex items-center justify-between">
                          <span>{t('totalCapacity', { qty: formatQuintals(totalKg) })}</span>
                          <span className="font-mono font-bold text-forest">
                            {formatNumber(totalKg, locale)} {t('kg')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>{t('availableCapacity', { qty: formatQuintals(availKg) })}</span>
                          <span className="font-mono font-bold text-canopy-deep">
                            {formatNumber(availKg, locale)} {t('kg')}
                          </span>
                        </div>
                        {totalKg > 0 && (
                          <div className="w-full h-1.5 bg-canvas rounded-full overflow-hidden">
                            <div
                              className="h-full bg-canopy rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, Math.round((availKg / totalKg) * 100)))}%`,
                              }}
                            />
                          </div>
                        )}
                        {w.contact_number && (
                          <div className="flex items-center justify-between">
                            <span>{t('navPublicContact')}:</span>
                            <a
                              href={`tel:${w.contact_number}`}
                              className="font-mono font-medium text-canopy-deep hover:underline"
                            >
                              {w.contact_number}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-5 mt-5 border-t border-botanical-line flex items-center justify-between gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenWarehouseDetails(w)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        {t('viewDetails')}
                      </Button>
                      <Button
                        variant="harvest"
                        size="sm"
                        disabled={isFull}
                        onClick={() => handleOpenBookModal(w)}
                        leftIcon={<Calendar className="w-4 h-4 text-forest" />}
                        className="text-forest font-bold"
                      >
                        {locale === 'en' ? 'Book Slot' : t('bookSlot')}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY BOOKINGS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Status Filter (with Active / Completed & Cancelled chips matching App) */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory">
              {[
                { id: 'all', label: tStatus('all') },
                { id: 'active_group', label: t('filterActiveBookings') },
                { id: 'completed_group', label: t('filterCompletedBookings') },
                { id: 'pending', label: tStatus('pending') },
                { id: 'confirmed', label: tStatus('confirmed') },
                { id: 'completed', label: tStatus('completed') },
                { id: 'cancelled', label: tStatus('cancelled') },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.id);
                    setPage(1);
                  }}
                  className={`snap-start px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === st.id
                      ? 'bg-forest text-white shadow-xs'
                      : 'bg-white text-botanical-muted border border-botanical-line hover:bg-meadow'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {showBookingsSkeleton ? (
            <TableSkeleton rows={5} />
          ) : visibleBookings.length === 0 ? (
            <Card className="p-12 text-center space-y-3">
              <Calendar className="w-12 h-12 text-botanical-faint mx-auto" />
              <h3 className="font-bold text-forest">{t('noBookingsYet')}</h3>
              <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                {t('noBookingsDesc')}
              </p>
              <Button variant="primary" size="sm" onClick={() => setActiveTab('warehouses')}>
                {t('storageHubs')}
              </Button>
            </Card>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <th className="px-6 py-4">{t('bookingReference')}</th>
                      <th className="px-6 py-4">{t('storageHubs')}</th>
                      <th className="px-6 py-4">{t('commodityLabel')}</th>
                      <th className="px-6 py-4">{t('quantityCol')}</th>
                      <th className="px-6 py-4">{t('statusCol')}</th>
                      <th className="px-6 py-4 text-right">{t('cancelBookingBtn')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {visibleBookings.map((b) => {
                      const canCancel = b.status === 'pending' || b.status === 'confirmed';
                      return (
                        <tr
                          key={b.id}
                          className="hover:bg-canvas/70 transition-colors cursor-pointer"
                          onClick={() => setDetailBooking(b)}
                        >
                          <td className="px-6 py-4 font-mono font-bold text-xs text-forest">
                            #{b.id.slice(0, 8)}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-bold text-forest block">
                              {b.warehouse?.name || t('storageHubs')}
                            </span>
                            <span className="text-xs text-botanical-muted">
                              {formatDate(b.booking_date, locale)}
                              {b.slot_time ? ` • ${b.slot_time}` : ''}
                            </span>
                            {b.vehicle_number && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-meadow text-forest font-mono text-[10px] font-bold">
                                Vehicle: {b.vehicle_number}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-semibold text-forest">{tCrop(b.grain_type)}</td>
                          <td className="px-6 py-4 font-mono font-bold text-canopy-deep">{formatNumber(b.quantity_kg, locale)} {t('kg')}</td>
                          <td className="px-6 py-4">
                            <Badge
                              variant={
                                b.status === 'confirmed' || b.status === 'completed'
                                  ? 'success'
                                  : b.status === 'cancelled'
                                  ? 'error'
                                  : b.status === 'delivered' || b.status === 'inspected'
                                  ? 'info'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {tStatus(b.status)}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                            {canCancel ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setCancelTarget(b)}
                                leftIcon={<Trash2 className="w-3.5 h-3.5 text-clay-alert" />}
                                className="text-clay-alert hover:bg-red-50"
                              >
                                {locale === 'en' ? 'Cancel' : t('cancel')}
                              </Button>
                            ) : (
                              <span className="text-xs text-botanical-faint">—</span>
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
                total={totalBookings}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz);
                  setPage(1);
                }}
                isFetching={bookingsLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* Book Slot Modal */}
      {selectedWarehouse && (
        <Modal
          isOpen={!!selectedWarehouse}
          onClose={() => setSelectedWarehouse(null)}
          closeOnBackdrop={false}
          title={`${t('bookStorageModalTitle')} — ${selectedWarehouse.name}`}
          description={`${selectedWarehouse.location || selectedWarehouse.address} • ${formatNumber(selectedWarehouse.available_capacity, locale)} ${t('kg')}`}
        >
          <form onSubmit={handleBookSlotSubmit} className="space-y-4">
            {modalError && (
              <Alert variant="error" onDismiss={() => setModalError(null)}>
                {modalError}
              </Alert>
            )}

            {grainOffers.length > 0 && (
              <Select
                label="Link to Grain Sale Offer (Optional)"
                value={linkedGrainSaleId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setLinkedGrainSaleId(nextId);
                  const found = grainOffers.find((o) => o.id === nextId);
                  if (found) {
                    setGrainType(found.crop_type);
                    setQuantityKg(Number(found.quantity_kg));
                  }
                }}
                helperText="Connecting a grain offer links your delivery directly to quality inspection."
              >
                <option value="">-- Standalone Storage Booking --</option>
                {grainOffers.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.id.slice(0, 8)} • {o.crop_type} (Grade {o.grade}) • {formatNumber(o.quantity_kg)} kg [{o.status}]
                  </option>
                ))}
              </Select>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Grain / Crop Type"
                value={grainType}
                onChange={(e) => setGrainType(e.target.value)}
              >
                <option value="Cotton">Cotton (Kapas)</option>
                <option value="Paddy">Paddy / Rice</option>
                <option value="Maize">Maize (Corn)</option>
                <option value="Groundnut">Groundnut</option>
                <option value="Wheat">Wheat</option>
                <option value="Pulses">Pulses</option>
                <option value="Soybean">Soybean</option>
              </Select>

              <Input
                label="Estimated Quantity (Kg)"
                type="number"
                min="1"
                max={Number(selectedWarehouse.available_capacity) || 10000000}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(Number(e.target.value))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Intake Delivery Date"
                type="date"
                min={todayStr}
                required
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
              />

              {loadingSlots ? (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-forest block">Loading Slots...</span>
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : slots.length > 0 ? (
                <Select
                  label="Available Slot Window"
                  value={slotId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSlotId(nextId);
                    const picked = slots.find((s) => s.id === nextId);
                    if (picked?.slot_date) {
                      setBookingDate(picked.slot_date.slice(0, 10));
                    }
                  }}
                >
                  <option value="">Direct Warehouse Intake (Any Time)</option>
                  {slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.slot_date)} • {s.slot_time || `${s.start_time} - ${s.end_time}`} ({s.available_weight_kg} kg left)
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label="Intake Window"
                  value="Direct Warehouse Intake"
                  disabled
                  helperText="No time-slot restriction for this date"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Origin / Dispatch Point"
                required
                minLength={4}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                helperText="Village/farm dispatch origin or tractor gate details"
              />
              <Input
                label="Vehicle Number (Optional)"
                placeholder="e.g. AP21AB1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                helperText="Tractor, trolley, or lorry registration number"
              />
            </div>

            <Textarea
              label="Special Handling / Moisture Notes (Optional)"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            {duplicateActiveBooking && (
              <Alert variant="warning">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t('duplicateBookingWarning')}</span>
                </div>
              </Alert>
            )}

            {/* Feedforward Capacity Impact Preview */}
            <div className="p-3.5 rounded-xl bg-meadow/60 border border-botanical-line flex items-center justify-between text-xs">
              <span className="font-semibold text-forest">Remaining hub space after booking:</span>
              <span className="font-mono font-bold tabular-nums text-canopy-deep">
                {formatNumber(Math.max(0, Number(selectedWarehouse.available_capacity || 0) - (Number(quantityKg) || 0)))} kg
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setSelectedWarehouse(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={Boolean(duplicateActiveBooking)}
                isLoading={bookingSubmitting}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
              >
                {locale === 'en' ? 'Confirm Slot Booking' : t('bookSlot')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel Booking Confirmation Modal */}
      {cancelTarget && (
        <Modal
          isOpen={!!cancelTarget}
          onClose={() => setCancelTarget(null)}
          title={t('cancelBookingBtn')}
          description={`#${cancelTarget.id.slice(0, 8)} • ${cancelTarget.quantity_kg} ${t('kg')} ${tCrop(cancelTarget.grain_type)}`}
        >
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" size="md" onClick={() => setCancelTarget(null)}>
              {t('close')}
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={handleConfirmCancel}
              isLoading={cancelling}
            >
              {locale === 'en' ? 'Confirm Cancellation' : t('confirm')}
            </Button>
          </div>
        </Modal>
      )}

      {/* Warehouse Details & Open Slots Modal (matches grain_sales_screen.dart _showWarehouseDetailsSheet) */}
      <Modal
        isOpen={Boolean(detailWarehouse)}
        onClose={() => setDetailWarehouse(null)}
        title={detailWarehouse?.name || t('warehouseDetailsTitle')}
        description={detailWarehouse ? detailWarehouse.location || detailWarehouse.address : undefined}
        maxWidth="lg"
      >
        {detailWarehouse && (() => {
          const totalKg = Number(detailWarehouse.capacity ?? detailWarehouse.total_capacity_kg ?? 0);
          const availKg = Number(detailWarehouse.available_capacity ?? 0);
          const usedKg = Math.max(0, totalKg - availKg);
          const gradeARates = marketRates.filter((r) => String(r.grade).toUpperCase() === 'A');
          return (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-canvas border border-botanical-line space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-forest">
                  <span>Capacity Utilization</span>
                  <span className="font-mono">
                    {formatQuintals(availKg)} free of {formatQuintals(totalKg)}
                  </span>
                </div>
                {totalKg > 0 && (
                  <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-botanical-line">
                    <div
                      className="h-full bg-canopy rounded-full"
                      style={{ width: `${Math.min(100, Math.round((usedKg / totalKg) * 100))}%` }}
                    />
                  </div>
                )}
                {detailWarehouse.contact_number && (
                  <a
                    href={`tel:${detailWarehouse.contact_number}`}
                    className="inline-flex items-center gap-2 text-xs font-bold text-canopy-deep hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Manager: {detailWarehouse.contact_number}
                  </a>
                )}
              </div>

              {gradeARates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-forest uppercase tracking-wider">
                    Accepted Crops &amp; Grade A Rates
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {gradeARates.slice(0, 8).map((r) => (
                      <span
                        key={`${r.crop_type}-${r.grade}`}
                        className="px-3 py-1.5 rounded-xl bg-meadow text-forest text-xs font-semibold border border-canopy/20"
                      >
                        {tCrop(r.crop_type)} • <span className="font-mono font-bold">{formatCurrency(r.price_per_kg, locale)}/kg</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-forest uppercase tracking-wider">
                  {t('upcomingSlotsLabel')}
                </div>
                {loadingDetailSlots ? (
                  <Skeleton className="h-20 w-full rounded-xl" />
                ) : detailSlots.length === 0 ? (
                  <p className="text-xs text-botanical-muted p-3 rounded-xl bg-canvas border border-botanical-line">
                    Direct warehouse intake is open on your chosen delivery date.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {detailSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="p-3 rounded-xl bg-canvas border border-botanical-line flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-forest">
                            {formatDate(slot.slot_date, locale)} • {slot.slot_time || `${slot.start_time} - ${slot.end_time}`}
                          </div>
                          <div className="text-botanical-muted font-mono">
                            {formatNumber(slot.available_weight_kg, locale)} {t('kg')} open ({slot.available_bookings} bookings left)
                          </div>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenBookModal(detailWarehouse, slot)}
                        >
                          {t('selectSlotBtn')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-botanical-line">
                <Button variant="outline" size="sm" onClick={() => setDetailWarehouse(null)}>
                  {t('close')}
                </Button>
                <Button
                  variant="harvest"
                  size="sm"
                  disabled={availKg <= 0}
                  onClick={() => handleOpenBookModal(detailWarehouse)}
                >
                  {locale === 'en' ? 'Book Slot' : t('bookSlot')}
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Booking Details Modal (matches grain_sales_screen.dart _showBookingDetails) */}
      <Modal
        isOpen={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title={t('bookingDetailsTitle')}
        description={detailBooking ? `Booking #${detailBooking.id.slice(0, 8)}` : undefined}
        maxWidth="md"
      >
        {detailBooking && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-forest text-white flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">{detailBooking.warehouse?.name || t('storageHubs')}</div>
                <div className="text-meadow/80">
                  {formatDate(detailBooking.booking_date, locale)}
                  {detailBooking.slot_time ? ` • ${detailBooking.slot_time}` : ''}
                </div>
              </div>
              <Badge variant={detailBooking.status === 'cancelled' ? 'error' : 'success'}>
                {tStatus(detailBooking.status)}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">{t('commodityLabel')}</span>
                <span className="font-bold text-forest text-sm">{tCrop(detailBooking.grain_type)}</span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">{t('quantityCol')}</span>
                <span className="font-mono font-bold text-forest text-sm">
                  {formatNumber(detailBooking.quantity_kg, locale)} {t('kg')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line col-span-2">
                <span className="text-botanical-muted block">Origin / Dispatch Point</span>
                <span className="font-semibold text-forest">{detailBooking.delivery_address}</span>
              </div>
              {detailBooking.vehicle_number && (
                <div className="p-3 rounded-xl bg-canvas border border-botanical-line col-span-2">
                  <span className="text-botanical-muted block">Vehicle Number</span>
                  <span className="font-mono font-bold text-forest">{detailBooking.vehicle_number}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-botanical-line">
              {(detailBooking.status === 'pending' || detailBooking.status === 'confirmed') && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    const target = detailBooking;
                    setDetailBooking(null);
                    setCancelTarget(target);
                  }}
                >
                  {t('cancelBookingBtn')}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setDetailBooking(null)}>
                {t('close')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Booking Confirmation Pass Modal (matches grain_sales_screen.dart confirmation sheet) */}
      <Modal
        isOpen={Boolean(confirmedPass)}
        onClose={() => setConfirmedPass(null)}
        title={t('bookingSuccess')}
        description={confirmedPass ? `Confirmation #${confirmedPass.bookingId.slice(0, 8)}` : undefined}
        maxWidth="md"
      >
        {confirmedPass && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-meadow border border-canopy/30 flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-canopy-deep shrink-0" />
              <div>
                <div className="font-bold text-sm text-forest">{confirmedPass.warehouseName}</div>
                <div className="text-canopy-deep">
                  {formatDate(confirmedPass.bookingDate, locale)} • {confirmedPass.slotLabel}
                </div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-canvas border border-botanical-line space-y-2">
              <div className="flex justify-between">
                <span className="text-botanical-muted">Commodity</span>
                <strong className="text-forest">{tCrop(confirmedPass.grainType)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-botanical-muted">Quantity</span>
                <strong className="font-mono text-forest">{formatNumber(confirmedPass.quantityKg, locale)} kg</strong>
              </div>
              {confirmedPass.vehicleNumber && (
                <div className="flex justify-between">
                  <span className="text-botanical-muted">Vehicle</span>
                  <strong className="font-mono text-forest">{confirmedPass.vehicleNumber}</strong>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-botanical-muted shrink-0">Origin</span>
                <strong className="text-forest text-right">{confirmedPass.deliveryAddress}</strong>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setConfirmedPass(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
