'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useToast } from '@/context';
import { grainSaleService, cropService, warehouseService } from '@/services';
import {
  MarketRateOut,
  GrainOfferOut,
  GrainOfferIn,
  CropOut,
  GrainGrade,
  YieldEstimateOut,
  WarehousePublic,
  WarehouseSlotPublic,
  BookingOut,
  BookSlotIn,
} from '@/types';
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
  validateCustomCropNameMessage,
  validateDeliveryOriginMessage,
  validateFutureOrTodayDateMessage,
} from '@/lib/validations';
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
  Warehouse,
  Clock,
  Sprout,
} from 'lucide-react';

export default function FarmerGrainSalesPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const { t, tStatus, tCrop, tGrade, locale } = useLocale();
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
    if (!Number.isFinite(acresNum) || acresNum <= 0 || acresNum > 10000) {
      showToast({
        title: 'Invalid Acres',
        message: 'Enter cultivated area between 0.1 and 10,000 acres.',
        variant: 'error',
      });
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

  // Harvest-Ready Crop Slot Booking State
  const todayStr = new Date().toISOString().split('T')[0];
  const [warehouses, setWarehouses] = useState<WarehousePublic[]>([]);
  const [bookings, setBookings] = useState<BookingOut[]>([]);
  const [markingReadyId, setMarkingReadyId] = useState<string | null>(null);
  const [bookingCrop, setBookingCrop] = useState<CropOut | null>(null);
  const [bookingSlots, setBookingSlots] = useState<WarehouseSlotPublic[]>([]);
  const [loadingBookingSlots, setLoadingBookingSlots] = useState(false);
  const [harvestWarehouseId, setHarvestWarehouseId] = useState('');
  const [harvestSlotId, setHarvestSlotId] = useState('');
  const [harvestQtyKg, setHarvestQtyKg] = useState<number>(1000);
  const [harvestBookingDate, setHarvestBookingDate] = useState(todayStr);
  const [harvestAddress, setHarvestAddress] = useState('');
  const [harvestVehicle, setHarvestVehicle] = useState('');
  const [harvestNotes, setHarvestNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingModalError, setBookingModalError] = useState<string | null>(null);
  const handledBookCropRef = React.useRef<string | null>(null);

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
      setError(parseApiError(err) || t('unexpectedError'));
    } finally {
      setOffersLoading(false);
    }
  }, [page, pageSize, statusFilter, search, sortBy, sortOrder, t]);

  const loadStaticData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ratesRes, cropsRes, whRes, bookingsRes] = await Promise.allSettled([
        grainSaleService.getMarketRates(),
        cropService.getCrops(),
        warehouseService.getWarehouses(),
        warehouseService.getBookings(1, 50),
      ]);
      if (ratesRes.status === 'fulfilled' && ratesRes.value.data) {
        setMarketRates(safeArray(ratesRes.value.data));
      }
      if (cropsRes.status === 'fulfilled' && cropsRes.value.data) {
        setCrops(safeArray(cropsRes.value.data));
      }
      if (whRes.status === 'fulfilled' && whRes.value.data) {
        setWarehouses(safeArray(whRes.value.data));
      }
      if (bookingsRes.status === 'fulfilled' && bookingsRes.value.data) {
        setBookings(safeArray(bookingsRes.value.data));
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

  useEffect(() => {
    if (typeof window === 'undefined' || crops.length === 0 || warehouses.length === 0) return;
    const bookCropId = new URLSearchParams(window.location.search).get('book_crop_id');
    if (!bookCropId || handledBookCropRef.current === bookCropId) return;
    const targetCrop = crops.find((c) => c.id === bookCropId);
    if (targetCrop) {
      handledBookCropRef.current = bookCropId;
      void openHarvestSlotModal(targetCrop);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crops, warehouses]);

  const cropOptions = useMemo(() => {
    const defaults = ['Cotton', 'Paddy', 'Maize', 'Groundnut', 'Wheat', 'Sugarcane', 'Pulses', 'Soybean', 'Turmeric'];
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
    if (submittingOffer) return;
    setFormError(null);

    const qty = Number(newOffer.quantity_kg);
    const price = newOffer.price_per_kg ? Number(newOffer.price_per_kg) : undefined;
    let cropType = newOffer.crop_type.trim();
    if (cropType === '__other__') {
      const customErr = validateCustomCropNameMessage(customCropType);
      if (customErr) {
        setFormError(customErr);
        return;
      }
      cropType = customCropType.trim();
    }

    if (cropType.length < 2) {
      setFormError(t('enterValidOfferFields'));
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000000) {
      setFormError(t('validationPositiveNumber'));
      return;
    }
    if (price !== undefined && (!Number.isFinite(price) || price <= 0)) {
      setFormError(t('validationPositiveNumber'));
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
        const msg = `#${res.data.id.slice(0, 8)} • ${qty} ${t('kg')} ${tCrop(cropType)}`;
        setSuccessMsg(t('offerSubmittedSuccess'));
        showToast({ title: t('offerSubmittedSuccess'), message: msg, variant: 'success' });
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
      const msg = `#${targetId.slice(0, 8)}`;
      setSuccessMsg(t('offerCancelledSuccess'));
      showToast({ title: t('offerCancelledSuccess'), message: msg, variant: 'info' });
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setWithdrawing(false);
    }
  };

  const isCropHarvestReady = (crop: CropOut): boolean => {
    if (crop.is_deleted || crop.lifecycle_status === 'sold' || crop.lifecycle_status === 'failed') {
      return false;
    }
    return crop.status === 'Harvest' || crop.lifecycle_status === 'harvested';
  };

  const findActiveBookingForCrop = (crop: CropOut): BookingOut | undefined => {
    return bookings.find(
      (b) =>
        (b.status === 'pending' || b.status === 'confirmed') &&
        (b.crop_id === crop.id || (b.notes || '').includes(`[Crop:${crop.id}]`))
    );
  };

  const loadSlotsForWarehouse = async (whId: string) => {
    if (!whId) {
      setBookingSlots([]);
      setHarvestSlotId('');
      return;
    }
    setLoadingBookingSlots(true);
    try {
      const res = await warehouseService.getSlots(whId);
      const list = safeArray<WarehouseSlotPublic>(res.data).filter(
        (s) =>
          s.status !== 'closed' &&
          s.status !== 'full' &&
          s.available_bookings > 0 &&
          (!s.slot_date || s.slot_date.slice(0, 10) >= todayStr)
      );
      setBookingSlots(list);
      if (list.length > 0) {
        setHarvestSlotId(list[0].id);
        if (list[0].slot_date) {
          setHarvestBookingDate(list[0].slot_date.slice(0, 10));
        }
      } else {
        setHarvestSlotId('');
      }
    } catch {
      setBookingSlots([]);
      setHarvestSlotId('');
    } finally {
      setLoadingBookingSlots(false);
    }
  };

  const handleMarkCropHarvestReady = async (crop: CropOut) => {
    setMarkingReadyId(crop.id);
    try {
      await cropService.updateCrop(crop.id, {
        status: 'Harvest',
        lifecycle_status: 'harvested',
        harvest_date: crop.harvest_date || todayStr,
      });
      showToast({
        title: 'Crop Marked Harvest-Ready',
        message: `${crop.crop_name || crop.crop_type} is now eligible for harvest slot booking.`,
        variant: 'success',
      });
      await loadStaticData();
    } catch (err: unknown) {
      showToast({ title: 'Update Failed', message: parseApiError(err), variant: 'error' });
    } finally {
      setMarkingReadyId(null);
    }
  };

  const openHarvestSlotModal = async (crop: CropOut) => {
    if (!isCropHarvestReady(crop)) {
      showToast({
        title: 'Crop Not Ready',
        message: 'Mark the crop as Harvest Ready before booking a collection slot.',
        variant: 'warning',
      });
      return;
    }
    if (findActiveBookingForCrop(crop)) {
      showToast({
        title: 'Duplicate Booking Prevented',
        message: 'This crop already has an active pending or confirmed slot booking.',
        variant: 'warning',
      });
      return;
    }
    setBookingModalError(null);
    setBookingCrop(crop);
    setHarvestQtyKg(Math.max(100, Math.round((Number(crop.acres) || 1) * 500)));
    setHarvestBookingDate(todayStr);
    const defaultOrigin =
      [profile?.village, profile?.district, profile?.state].filter(Boolean).join(', ') ||
      profile?.address ||
      'Farm Dispatch Point';
    setHarvestAddress(defaultOrigin);
    setHarvestVehicle('');
    setHarvestNotes('');
    const activeWh = warehouses.find((w) => w.status !== 'Full' && Number(w.available_capacity) > 0) || warehouses[0];
    if (activeWh) {
      setHarvestWarehouseId(activeWh.id);
      await loadSlotsForWarehouse(activeWh.id);
    } else {
      setHarvestWarehouseId('');
      setBookingSlots([]);
    }
  };

  const handleConfirmHarvestSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCrop || bookingSubmitting) return;
    setBookingModalError(null);

    if (!harvestWarehouseId) {
      setBookingModalError('Please select a warehouse hub.');
      return;
    }
    const qty = Number(harvestQtyKg);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000000) {
      setBookingModalError('Please enter a valid harvest quantity in kg.');
      return;
    }
    const dateErr = validateFutureOrTodayDateMessage(harvestBookingDate, 'Collection date');
    if (dateErr) {
      setBookingModalError(dateErr);
      return;
    }
    const addrErr = validateDeliveryOriginMessage(harvestAddress);
    if (addrErr) {
      setBookingModalError(addrErr);
      return;
    }

    setBookingSubmitting(true);
    try {
      const cropTag = `[Crop:${bookingCrop.id}]`;
      const combinedNotes = [cropTag, harvestNotes.trim()].filter(Boolean).join(' ');
      const payload: BookSlotIn = {
        warehouse_id: harvestWarehouseId,
        warehouse_slot_id: harvestSlotId || undefined,
        crop_id: bookingCrop.id,
        grain_type: bookingCrop.crop_type,
        quantity_kg: qty,
        booking_date: harvestBookingDate,
        delivery_address: harvestAddress.trim(),
        vehicle_number: harvestVehicle.trim() ? harvestVehicle.trim().toUpperCase() : undefined,
        notes: combinedNotes,
      };
      await warehouseService.bookSlot(payload);
      showToast({
        title: 'Harvest Slot Booked',
        message: `${bookingCrop.crop_name || bookingCrop.crop_type} scheduled for ${harvestBookingDate}.`,
        variant: 'success',
      });
      setBookingCrop(null);
      await loadStaticData();
    } catch (err: unknown) {
      setBookingModalError(parseApiError(err));
    } finally {
      setBookingSubmitting(false);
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
            {t('grainSalesTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('grainSalesSubtitle')}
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
            {t('refresh')}
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setFormError(null);
              setIsOfferOpen(true);
            }}
            leftIcon={<PlusCircle className="w-4 h-4" />}
            className="font-bold shadow-md shadow-forest/15"
          >
            {t('submitSellingOffer')}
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
            label: t('myGrainOffers'),
            icon: <Receipt className="w-4 h-4" />,
            badge: totalOffers,
          },
          {
            id: 'market_rates',
            label: t('liveMandiBenchmarks'),
            icon: <TrendingUp className="w-4 h-4" />,
          },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as typeof activeTab)}
      />

      {/* TAB 1: OFFERS */}
      {activeTab === 'offers' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Harvest-Ready Crops & Collection Slot Booking */}
          <Card className="p-5 border-botanical-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-forest flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-canopy" aria-hidden="true" />
                  Harvest-Ready Crops &amp; Collection Slots
                </h2>
                <p className="text-xs text-botanical-muted">
                  Mark mature crops as Harvest Ready to book a warehouse collection slot directly.
                </p>
              </div>
              <Link href="/warehouses?tab=bookings" className="text-xs font-bold text-canopy hover:text-forest">
                View All Bookings ({bookings.length}) →
              </Link>
            </div>

            {crops.length === 0 ? (
              <div className="p-4 rounded-xl bg-canvas border border-botanical-line text-xs text-botanical-muted flex items-center justify-between gap-3">
                <span>No crops registered yet. Register a crop to track harvest readiness and book collection slots.</span>
                <Link href="/crops">
                  <Button variant="secondary" size="sm">Register Crop</Button>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {crops.slice(0, 6).map((crop) => {
                  const ready = isCropHarvestReady(crop);
                  const activeBooking = findActiveBookingForCrop(crop);
                  return (
                    <div
                      key={crop.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                        ready ? 'bg-meadow/40 border-canopy/30' : 'bg-canvas/60 border-botanical-line'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getCropAssetPath(crop.crop_type)}
                            alt={crop.crop_type}
                            className="w-10 h-10 rounded-xl object-cover border border-botanical-line shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-forest truncate">
                              {crop.crop_name || tCrop(crop.crop_type)}
                            </div>
                            <div className="text-[11px] text-botanical-muted">
                              {tCrop(crop.crop_type)} • {crop.acres} {t('acres')}
                            </div>
                          </div>
                        </div>
                        <Badge variant={ready ? 'success' : 'neutral'} size="sm">
                          {ready ? 'Harvest Ready' : crop.status}
                        </Badge>
                      </div>

                      {activeBooking ? (
                        <div className="p-2.5 rounded-xl bg-white border border-canopy/25 text-[11px] space-y-1">
                          <div className="flex items-center justify-between font-bold text-forest">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-canopy" />
                              {formatDate(activeBooking.booking_date, locale)}
                            </span>
                            <Badge variant={activeBooking.status === 'confirmed' ? 'success' : 'warning'} size="sm">
                              {tStatus(activeBooking.status)}
                            </Badge>
                          </div>
                          <div className="text-botanical-muted truncate">
                            {activeBooking.warehouse?.name || 'Partner Warehouse'} • {formatNumber(activeBooking.quantity_kg, locale)} {t('kg')}
                          </div>
                        </div>
                      ) : ready ? (
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full font-bold"
                          leftIcon={<Calendar className="w-3.5 h-3.5" />}
                          onClick={() => openHarvestSlotModal(crop)}
                        >
                          Book Harvest Slot
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          isLoading={markingReadyId === crop.id}
                          onClick={() => handleMarkCropHarvestReady(crop)}
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-canopy" />}
                        >
                          Mark Harvest Ready
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Yield & Revenue Estimator (Tech Spec §4.3) */}
          <Card className="p-5 bg-meadow/40 border-botanical-line">
            <form onSubmit={handleEstimateYield} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="lg:col-span-1">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest mb-1">
                  <Calculator className="w-4 h-4 text-canopy" aria-hidden="true" />
                  {t('yieldEstimator')}
                </div>
                <Select
                  aria-label={t('cropTypeLabel')}
                  value={estCrop}
                  onChange={(e) => setEstCrop(e.target.value)}
                >
                  {['Cotton', 'Paddy', 'Maize', 'Chilli', 'Groundnut', 'Turmeric'].map((c) => (
                    <option key={c} value={c}>{tCrop(c)}</option>
                  ))}
                </Select>
              </div>
              <Input
                label={t('acresCultivated')}
                type="number"
                step="0.1"
                min="0.1"
                value={estAcres}
                onChange={(e) => setEstAcres(e.target.value)}
              />
              <Select
                label={t('expectedGrade')}
                value={estGrade}
                onChange={(e) => setEstGrade(e.target.value as GrainGrade)}
              >
                <option value="A">{tGrade('A')}</option>
                <option value="B">{tGrade('B')}</option>
                <option value="C">{tGrade('C')}</option>
              </Select>
              <Button type="submit" variant="secondary" size="md" isLoading={estimatingYield}>
                {t('estimatePayout')}
              </Button>
              {yieldEstimate ? (
                <div className="p-2.5 rounded-xl bg-white border border-botanical-line text-xs">
                  <div className="text-botanical-muted">
                    {t('estimatedYield')}: <strong className="text-forest tabular-nums">{formatNumber(yieldEstimate.expected_yield_kg, locale)} {t('kg')}</strong>
                  </div>
                  <div className="text-canopy-deep font-mono font-bold tabular-nums mt-0.5">
                    {yieldEstimate.estimated_revenue != null
                      ? `${t('estimatedRevenue')}: ${formatCurrency(yieldEstimate.estimated_revenue, locale)}`
                      : `${formatNumber(yieldEstimate.avg_yield_kg_per_acre, locale)} ${t('kg')}/${t('acres')}`}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-botanical-muted p-2">
                  {t('estimatorNote')}
                </div>
              )}
            </form>
          </Card>

          {/* Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="w-full md:w-72">
              <Input
                placeholder={t('searchOffersPlaceholder')}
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
                  className={`snap-start px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-forest text-white shadow-xs'
                      : 'bg-canvas text-botanical-muted border border-botanical-line hover:bg-meadow'
                  }`}
                >
                  {tStatus(st)}
                </button>
              ))}
            </div>
          </div>

          {showOffersSkeleton ? (
            <TableSkeleton rows={5} />
          ) : offers.length === 0 ? (
            <Card className="p-12 text-center space-y-3">
              <Coins className="w-12 h-12 text-botanical-faint mx-auto" />
              <h3 className="font-bold text-forest">{t('noGrainOffersTitle')}</h3>
              <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                {t('noGrainOffersHeading')} {t('noGrainOffersDesc')}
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
                {t('submitSellingOffer')}
              </Button>
            </Card>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-botanical-ink">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                    <tr>
                      <SortableTh
                        label={t('submittedOnCol')}
                        column="created_at"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4">{t('cropTypeLabel')}</th>
                      <SortableTh
                        label={t('quantityCol')}
                        column="raw_material_kg"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4">{t('askingPriceCol')}</th>
                      <SortableTh
                        label={t('offeredTotalCol')}
                        column="total_amount"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <SortableTh
                        label={t('statusCol')}
                        column="status"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                      <th className="px-6 py-4 text-right">{t('viewDetails')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {offers.map((off) => {
                      const canWithdraw = off.status === 'pending';
                      return (
                        <tr key={off.id} className="hover:bg-canvas/70 transition-colors">
                          <td className="px-6 py-4">
                            <span className="font-mono font-bold text-xs text-forest block">
                              #{off.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-botanical-faint">{formatDate(off.created_at, locale)}</span>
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
                                {tCrop(off.crop_type)}
                                <span className="block text-xs text-botanical-muted font-normal">
                                  {tGrade(off.grade)}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold text-forest">
                            {formatNumber(off.quantity_kg, locale)} {t('kg')}
                            {off.good_material_kg > 0 && (
                              <span className="block text-[11px] text-canopy-deep font-normal">
                                {formatNumber(off.good_material_kg, locale)} {t('kg')}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs">
                            <span className="font-mono font-bold text-canopy-deep block">
                              {off.price_per_kg
                                ? `${formatCurrency(off.price_per_kg, locale)}${t('perKg')}`
                                : off.offered_price_per_kg
                                ? `${formatCurrency(off.offered_price_per_kg, locale)}${t('perKg')}`
                                : '—'}
                            </span>
                            {off.price_per_kg && off.offered_price_per_kg && (
                              <span className="font-mono text-botanical-faint">
                                {formatCurrency(off.offered_price_per_kg, locale)}{t('perKg')}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-forest">
                            {off.total_amount > 0 ? formatCurrency(off.total_amount, locale) : '—'}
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
                              {tStatus(off.status)}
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
                                  {t('bookSlot')}
                                </Button>
                              </Link>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleInspectOffer(off)}
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              {t('viewDetails')}
                            </Button>
                            {(off.status === 'approved' || off.status === 'paid') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  downloadGrainOfferReceiptPdf({
                                    ...off,
                                    locale,
                                    farmerName: profile?.name,
                                    farmerPhone: profile?.phone,
                                    farmerCode: profile?.farmer_code,
                                  })
                                }
                                leftIcon={<FileDown className="w-3.5 h-3.5 text-canopy" />}
                              >
                                {t('downloadReceipt')}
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
                                {t('cancelOfferBtn')}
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
                  {t('mandiChartTitle')}
                </h2>
                <p className="text-xs text-botanical-muted">
                  {t('liveMandiBenchmarks')}
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Select
                  aria-label={t('cropTypeLabel')}
                  value={chartCrop}
                  onChange={(e) => setChartCrop(e.target.value)}
                >
                  {['Cotton', 'Paddy', 'Maize', 'Chilli', 'Groundnut', 'Turmeric'].map((c) => (
                    <option key={c} value={c}>{tCrop(c)}</option>
                  ))}
                </Select>
              </div>
            </div>
            <MarketRateChart history={rateHistory} cropType={chartCrop} loading={historyLoading} />
          </Card>

          <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="w-full sm:w-80">
              <Input
                placeholder={t('searchOffersPlaceholder')}
                value={rateSearch}
                onChange={(e) => setRateSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label={t('qualityGradeLabel')}
                value={rateGradeFilter}
                onChange={(e) => setRateGradeFilter(e.target.value)}
              >
                <option value="all">{t('all')}</option>
                <option value="A">{tGrade('A')}</option>
                <option value="B">{tGrade('B')}</option>
                <option value="C">{tGrade('C')}</option>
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
                      <th className="px-6 py-4">{t('cropTypeLabel')}</th>
                      <th className="px-6 py-4">{t('qualityGradeLabel')}</th>
                      <th className="px-6 py-4">{t('mandiPricePerKg')}</th>
                      <th className="px-6 py-4">{t('mandiPricePerQtl')}</th>
                      <th className="px-6 py-4">%</th>
                      <th className="px-6 py-4">{t('dateCol')}</th>
                      <th className="px-6 py-4 text-right">{t('submitSellingOffer')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-botanical-line">
                    {filteredRates.map((r) => {
                      const pct = Number(r.change_percentage || 0);
                      return (
                        <tr key={r.id || `${r.crop_type}-${r.grade}`} className="hover:bg-canvas/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-forest">
                            {tCrop(r.crop_type)}
                            {r.variety && (
                              <span className="block text-xs text-botanical-muted font-normal">{r.variety}</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant="info" size="sm">{tGrade(r.grade)}</Badge>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold tabular-nums text-canopy-deep">
                            {formatCurrency(r.price_per_kg, locale)}
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold tabular-nums text-forest">
                            {formatCurrency(r.price_per_qtl ?? Number(r.price_per_kg) * 100, locale)}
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
                          <td className="px-6 py-4 text-xs text-botanical-muted">{formatDate(r.effective_date, locale)}</td>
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
                              {t('submitSellingOffer')}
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
        title={t('offerModalTitle')}
        description={t('noGrainOffersDesc')}
      >
        <form onSubmit={handleSubmitOffer} className="space-y-4">
          {formError && (
            <Alert variant="error" onDismiss={() => setFormError(null)}>
              {formError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('cropTypeLabel')}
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
                  {tCrop(c)}
                </option>
              ))}
              <option value="__other__">...</option>
            </Select>

            <Select
              label={t('qualityGradeLabel')}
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
              <option value="A">{t('gradeA')}</option>
              <option value="B">{t('gradeB')}</option>
              <option value="C">{t('gradeC')}</option>
            </Select>
          </div>

          {newOffer.crop_type === '__other__' && (
            <Input
              label={t('cropTypeLabel')}
              placeholder={t('cropNameLabel')}
              required
              value={customCropType}
              onChange={(e) => setCustomCropType(e.target.value)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('quantityKgLabel')}
              type="number"
              min="1"
              max="10000000"
              required
              value={newOffer.quantity_kg}
              onChange={(e) => setNewOffer({ ...newOffer, quantity_kg: Number(e.target.value) })}
            />

            <Input
              label={t('askingPriceLabel')}
              type="number"
              step="0.25"
              min="0.5"
              value={newOffer.price_per_kg || ''}
              onChange={(e) => setNewOffer({ ...newOffer, price_per_kg: Number(e.target.value) })}
            />
          </div>

          {crops.length > 0 && (
            <Select
              label={t('cropsAndCycles')}
              value={newOffer.crop_id || ''}
              onChange={(e) => setNewOffer({ ...newOffer, crop_id: e.target.value })}
            >
              <option value="">--</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.crop_name || tCrop(c.crop_type)} ({c.acres} {t('acres')})
                </option>
              ))}
            </Select>
          )}

          <Textarea
            label={t('notesLabel')}
            placeholder={t('notesPlaceholder')}
            rows={2}
            value={newOffer.notes || ''}
            onChange={(e) => setNewOffer({ ...newOffer, notes: e.target.value })}
          />

          {/* Feedforward Estimated Value Preview */}
          <div className="p-4 rounded-2xl bg-meadow border border-botanical-line flex items-center justify-between gap-4">
            <div className="text-xs">
              <span className="font-bold text-forest">
                {t('estimatedRevenue')}:
              </span>
              <span className="block font-mono text-botanical-muted mt-0.5 tabular-nums">
                {formatNumber(newOffer.quantity_kg, locale)} {t('kg')} ×{' '}
                {formatCurrency(
                  Number(newOffer.price_per_kg) ||
                    findBenchmarkRate(newOffer.crop_type, newOffer.grade || 'A') ||
                    0,
                  locale
                )}
                {t('perKg')}
              </span>
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-forest">
              {formatCurrency(
                (Number(newOffer.quantity_kg) || 0) *
                  (Number(newOffer.price_per_kg) ||
                    findBenchmarkRate(newOffer.crop_type, newOffer.grade || 'A') ||
                    0),
                locale
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
            <Button type="button" variant="outline" size="md" onClick={() => setIsOfferOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submittingOffer}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              {t('submitOfferBtn')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Inspect Offer Detail Modal */}
      {inspectOffer && (
        <Modal
          isOpen={!!inspectOffer}
          onClose={() => setInspectOffer(null)}
          title={`#${inspectOffer.id.slice(0, 8)}`}
          description={`${tCrop(inspectOffer.crop_type)} • ${tGrade(inspectOffer.grade)} • ${formatDate(inspectOffer.created_at, locale)}`}
        >
          <div className="space-y-4 text-xs">
            {inspectLoading && <p className="text-botanical-faint">{t('loading')}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">{t('quantityCol')}</span>
                <span className="font-mono text-sm font-bold text-forest">{formatNumber(inspectOffer.quantity_kg, locale)} {t('kg')}</span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">{t('statusCol')}</span>
                <span className="text-sm font-bold text-forest">{tStatus(inspectOffer.status)}</span>
              </div>
              <div className="p-3 rounded-xl bg-meadow border border-canopy/30">
                <span className="text-canopy-deep block">{t('quantityKgLabel')}</span>
                <span className="font-mono text-sm font-bold text-forest">
                  {formatNumber(inspectOffer.good_material_kg, locale)} {t('kg')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amberwarm/40">
                <span className="text-amber-800 block">Wastage Deducted</span>
                <span className="font-mono text-sm font-bold text-amber-900">
                  {formatNumber(inspectOffer.wastage_kg, locale)} {t('kg')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">{t('askingPriceCol')}</span>
                <span className="font-mono text-sm font-bold text-forest">
                  {inspectOffer.offered_price_per_kg ? formatCurrency(inspectOffer.offered_price_per_kg, locale) : '—'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-meadow border border-canopy/30">
                <span className="text-canopy-deep block">{t('offeredTotalCol')}</span>
                <span className="font-mono text-base font-bold text-forest">
                  {formatCurrency(inspectOffer.total_amount, locale)}
                </span>
              </div>
            </div>

            {inspectOffer.notes && (
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line text-botanical-ink">
                <strong className="block mb-1">{t('notesLabel')}:</strong>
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
                      locale,
                      farmerName: profile?.name,
                      farmerPhone: profile?.phone,
                      farmerCode: profile?.farmer_code,
                    })
                  }
                  leftIcon={<FileDown className="w-3.5 h-3.5" />}
                >
                  {t('downloadOfferReceipt')}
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
                  {t('cancelOfferBtn')}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setInspectOffer(null)}>
                {t('close')}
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
          title={t('cancelOfferBtn')}
          description={`#${withdrawTarget.id.slice(0, 8)} (${withdrawTarget.quantity_kg} ${t('kg')} ${tCrop(withdrawTarget.crop_type)})`}
        >
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" size="md" onClick={() => setWithdrawTarget(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={handleWithdrawConfirm}
              isLoading={withdrawing}
            >
              {t('confirm')}
            </Button>
          </div>
        </Modal>
      )}

      {/* Harvest-Ready Crop Slot Booking Modal */}
      {bookingCrop && (
        <Modal
          isOpen={!!bookingCrop}
          onClose={() => !bookingSubmitting && setBookingCrop(null)}
          closeOnBackdrop={false}
          title={`Book Harvest Slot — ${bookingCrop.crop_name || tCrop(bookingCrop.crop_type)}`}
          description={`${tCrop(bookingCrop.crop_type)} • ${bookingCrop.acres} ${t('acres')} • Harvest Ready`}
        >
          <form onSubmit={handleConfirmHarvestSlot} className="space-y-4">
            {bookingModalError && (
              <Alert variant="error" onDismiss={() => setBookingModalError(null)}>
                {bookingModalError}
              </Alert>
            )}

            <Select
              label={t('storageHubs')}
              value={harvestWarehouseId}
              onChange={(e) => {
                const whId = e.target.value;
                setHarvestWarehouseId(whId);
                loadSlotsForWarehouse(whId);
              }}
              required
            >
              <option value="">{t('selectWarehouse')}</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id} disabled={w.status === 'Full' || Number(w.available_capacity) <= 0}>
                  {w.name} ({formatNumber(w.available_capacity, locale)} {t('kg')} free)
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Collection Date"
                type="date"
                min={todayStr}
                required
                value={harvestBookingDate}
                onChange={(e) => setHarvestBookingDate(e.target.value)}
              />
              {loadingBookingSlots ? (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-forest block">Available Time Slots</span>
                  <div className="h-10 rounded-xl bg-canvas animate-pulse border border-botanical-line" />
                </div>
              ) : bookingSlots.length > 0 ? (
                <Select
                  label="Available Time Slot"
                  value={harvestSlotId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setHarvestSlotId(id);
                    const picked = bookingSlots.find((s) => s.id === id);
                    if (picked?.slot_date) {
                      setHarvestBookingDate(picked.slot_date.slice(0, 10));
                    }
                  }}
                >
                  <option value="">Direct Warehouse Intake</option>
                  {bookingSlots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.slot_date, locale)} • {s.slot_time || `${s.start_time} - ${s.end_time}`} ({s.available_weight_kg} kg left)
                    </option>
                  ))}
                </Select>
              ) : (
                <Input label="Intake Window" value="Direct Warehouse Intake" disabled />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('quantityKgLabel')}
                type="number"
                min="1"
                max="10000000"
                required
                value={harvestQtyKg}
                onChange={(e) => setHarvestQtyKg(Number(e.target.value))}
              />
              <Input
                label="Vehicle Number (Optional)"
                placeholder="e.g. AP21AB1234"
                value={harvestVehicle}
                onChange={(e) => setHarvestVehicle(e.target.value.toUpperCase())}
              />
            </div>

            <Input
              label="Farm Origin / Dispatch Address"
              required
              minLength={4}
              value={harvestAddress}
              onChange={(e) => setHarvestAddress(e.target.value)}
            />

            <Textarea
              label={t('notesLabel')}
              placeholder="Optional harvest / moisture notes..."
              rows={2}
              value={harvestNotes}
              onChange={(e) => setHarvestNotes(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-3 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setBookingCrop(null)}>
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={bookingSubmitting}
                leftIcon={<Warehouse className="w-4 h-4" />}
              >
                Confirm Harvest Slot
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
