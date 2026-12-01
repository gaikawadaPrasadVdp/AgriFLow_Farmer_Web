'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { warehouseService } from '@/services';
import { WarehousePublic, WarehouseSlotPublic, BookingOut, BookSlotIn } from '@/types';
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
import { formatDate, formatNumber, parseApiError, safeArray } from '@/lib/utils';
import { formatQuintals } from '@/lib/cropAssets';
import {
  Warehouse,
  Calendar,
  MapPin,
  Trash2,
  CheckCircle2,
  Building,
  RefreshCw,
} from 'lucide-react';

export default function FarmerWarehousesPage() {
  const [activeTab, setActiveTab] = useState<'warehouses' | 'bookings'>('warehouses');
  const [warehouses, setWarehouses] = useState<WarehousePublic[]>([]);
  const [bookings, setBookings] = useState<BookingOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [bookingsLoading, setBookingsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Bookings pagination & filter
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalBookings, setTotalBookings] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');

  // Booking Modal State
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehousePublic | null>(null);
  const [slots, setSlots] = useState<WarehouseSlotPublic[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [slotId, setSlotId] = useState('');
  const [grainType, setGrainType] = useState('Cotton');
  const [quantityKg, setQuantityKg] = useState<number>(1000);
  const [bookingDate, setBookingDate] = useState(
    new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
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
      const bRes = await warehouseService.getBookings(page, pageSize, statusFilter);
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
  }, [loadWarehouses]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenBookModal = async (w: WarehousePublic) => {
    setSelectedWarehouse(w);
    setModalError(null);
    setLoadingSlots(true);
    setDeliveryAddress(w.address || (w.location ? `${w.location} Hub Delivery` : 'Main Warehouse Gate'));
    try {
      const res = await warehouseService.getSlots(w.id);
      const list = safeArray<WarehouseSlotPublic>(res.data).filter(
        (s) => s.status !== 'closed' && s.status !== 'full' && s.available_bookings > 0
      );
      setSlots(list);
      setSlotId(list.length > 0 ? list[0].id : '');
    } catch {
      setSlots([]);
      setSlotId('');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleBookSlotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWarehouse) return;
    setModalError(null);

    const qty = Number(quantityKg);
    const trimmedGrain = grainType.trim();
    const trimmedAddr = deliveryAddress.trim();

    if (trimmedGrain.length < 2) {
      setModalError('Grain type must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000000) {
      setModalError('Estimated quantity must be greater than 0 kg.');
      return;
    }
    if (!bookingDate || bookingDate < todayStr) {
      setModalError('Intake delivery date cannot be in the past.');
      return;
    }
    if (trimmedAddr.length < 4) {
      setModalError('Delivery / vehicle point must be at least 4 characters.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const payload: BookSlotIn = {
        warehouse_id: selectedWarehouse.id,
        ...(slotId ? { warehouse_slot_id: slotId } : {}),
        grain_type: trimmedGrain,
        quantity_kg: qty,
        booking_date: bookingDate,
        delivery_address: trimmedAddr,
        notes: notes.trim() || undefined,
      };

      const res = await warehouseService.bookSlot(payload);
      if (res.data) {
        setSuccessMsg(
          `Booked storage slot at ${selectedWarehouse.name} (Status: ${res.data.status}).`
        );
        setSelectedWarehouse(null);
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
      setSuccessMsg(`Booking #${cancelTarget.id.slice(0, 8)} cancelled successfully.`);
      setCancelTarget(null);
      await Promise.all([loadWarehouses(), loadBookings()]);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setCancelling(false);
    }
  };

  const visibleWarehouses = useMemo(() => warehouses, [warehouses]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <Warehouse className="w-7 h-7 text-amberwarm" />
            Warehouse &amp; Storage Management
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            Book climate-controlled storage slots ({formatQuintals(100)} = 100 kg), preserve harvested grain, and manage delivery appointments.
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
          Refresh
        </Button>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {/* Tabs */}
      <Tabs
        tabs={[
          { id: 'warehouses', label: 'Storage Hubs & Warehouses', icon: <Building className="w-4 h-4" /> },
          {
            id: 'bookings',
            label: 'My Slot Bookings',
            icon: <Calendar className="w-4 h-4" />,
            badge: totalBookings,
          },
        ]}
        activeTab={activeTab}
        onChange={(t) => setActiveTab(t as typeof activeTab)}
      />

      {/* TAB 1: WAREHOUSES */}
      {activeTab === 'warehouses' && (
        <div className="space-y-6 animate-fadeIn">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="p-6 rounded-2xl bg-white border border-slate-200 space-y-3">
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ))}
            </div>
          ) : visibleWarehouses.length === 0 ? (
            <Card className="p-12 text-center text-slate-500">
              No partner warehouses listed at this time.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleWarehouses.map((w) => {
                const availKg = Number(w.available_capacity ?? 0);
                const totalKg = Number(w.capacity ?? w.total_capacity_kg ?? 0);
                const isFull = w.status === 'Full' || availKg <= 0;
                return (
                  <Card key={w.id} className="flex flex-col justify-between hover:border-harvest-300 transition-all p-6">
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
                        <h3 className="text-xl font-bold text-slate-900">{w.name}</h3>
                        <p className="text-xs font-semibold text-harvest-700 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{w.location || w.address}</span>
                        </p>
                      </div>

                      <div className="space-y-2 py-3 border-y border-botanical-line text-xs text-botanical-muted">
                        <div className="flex items-center justify-between">
                          <span>Total Capacity:</span>
                          <span className="font-mono font-bold text-forest">
                            {formatQuintals(totalKg)} ({formatNumber(totalKg)} kg)
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Available Space:</span>
                          <span className="font-mono font-bold text-canopy-deep">
                            {formatQuintals(availKg)} ({formatNumber(availKg)} kg)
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
                            <span>Contact:</span>
                            <span className="font-mono font-medium text-forest">{w.contact_number}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-5 mt-5 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-medium">Digital Intake</span>
                      <Button
                        variant="harvest"
                        size="sm"
                        disabled={isFull}
                        onClick={() => handleOpenBookModal(w)}
                        leftIcon={<Calendar className="w-4 h-4 text-slate-950" />}
                        className="text-slate-950 font-bold"
                      >
                        {isFull ? 'At Capacity' : 'Book Slot'}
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
          {/* Status Filter */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {['all', 'pending', 'confirmed', 'delivered', 'completed', 'cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st === 'all' ? 'All Bookings' : st}
                </button>
              ))}
            </div>
          </div>

          {bookingsLoading && bookings.length === 0 ? (
            <TableSkeleton rows={5} />
          ) : bookings.length === 0 ? (
            <Card className="p-12 text-center space-y-3">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800">No Slot Bookings Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Reserve space in a partner warehouse before harvest to ensure rapid moisture check and secure storage.
              </p>
              <Button variant="primary" size="sm" onClick={() => setActiveTab('warehouses')}>
                Explore Warehouses
              </Button>
            </Card>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Booking ID</th>
                      <th className="px-6 py-4">Warehouse & Schedule</th>
                      <th className="px-6 py-4">Grain Type</th>
                      <th className="px-6 py-4">Quantity</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((b) => {
                      const canCancel = b.status === 'pending' || b.status === 'confirmed';
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-6 py-4 font-bold text-xs text-slate-900">
                            #{b.id.slice(0, 8)}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-900 block">
                              {b.warehouse?.name || 'Partner Warehouse'}
                            </span>
                            <span className="text-xs text-slate-400">
                              {formatDate(b.booking_date)}
                              {b.slot_time ? ` • ${b.slot_time}` : ''}
                            </span>
                          </td>
                          <td className="px-6 py-4 font-semibold text-slate-800">{b.grain_type}</td>
                          <td className="px-6 py-4 font-bold text-emerald-700">{formatNumber(b.quantity_kg)} kg</td>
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
                              {b.status}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right">
                            {canCancel ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setCancelTarget(b)}
                                leftIcon={<Trash2 className="w-3.5 h-3.5 text-red-500" />}
                                className="text-red-600 hover:bg-red-50"
                              >
                                Cancel
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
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
          title={`Book Storage Slot at ${selectedWarehouse.name}`}
          description={`${selectedWarehouse.location || selectedWarehouse.address} • Available: ${formatNumber(selectedWarehouse.available_capacity)} kg`}
        >
          <form onSubmit={handleBookSlotSubmit} className="space-y-4">
            {modalError && (
              <Alert variant="error" onDismiss={() => setModalError(null)}>
                {modalError}
              </Alert>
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
                  <span className="text-xs font-semibold text-slate-700 block">Loading Slots...</span>
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : slots.length > 0 ? (
                <Select
                  label="Available Slot Window"
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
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

            <Input
              label="Delivery / Vehicle Point"
              required
              minLength={4}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              helperText="E.g. Tractor delivery via North Gate"
            />

            <Textarea
              label="Special Handling / Moisture Notes (Optional)"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button type="button" variant="outline" size="md" onClick={() => setSelectedWarehouse(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                isLoading={bookingSubmitting}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
              >
                Confirm Slot Booking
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
          title="Cancel Storage Slot Booking"
          description={`Are you sure you want to cancel booking #${cancelTarget.id.slice(0, 8)} for ${cancelTarget.quantity_kg} kg ${cancelTarget.grain_type}?`}
        >
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" size="md" onClick={() => setCancelTarget(null)}>
              Keep Booking
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={handleConfirmCancel}
              isLoading={cancelling}
            >
              Confirm Cancellation
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
