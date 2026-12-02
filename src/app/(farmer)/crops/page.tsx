'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useToast } from '@/context';
import { cropService } from '@/services';
import { useInvalidateFarmerData } from '@/hooks/useFarmerQueries';
import { CropOut, CropCreateIn, CropStage, CropStatus, CropUpdateIn } from '@/types';
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  Modal,
  Skeleton,
  Alert,
  PaginationBar,
  Tooltip,
} from '@/components/ui';
import { formatDate, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath } from '@/lib/cropAssets';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import {
  Trees,
  PlusCircle,
  ScanLine,
  ArrowRight,
  RefreshCw,
  Search,
  Lock,
  Pencil,
  Archive,
  CheckCircle2,
} from 'lucide-react';

export default function CropsPage() {
  const { profile } = useAuth();
  const { t } = useLocale();
  const { showToast } = useToast();
  const { invalidateDashboard, invalidateCrops } = useInvalidateFarmerData();
  const [crops, setCrops] = useState<CropOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && crops.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters, sorting, pagination
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [includeClosed, setIncludeClosed] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'acres_desc' | 'acres_asc'>('newest');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(9);

  // Register Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newCrop, setNewCrop] = useState<CropCreateIn>({
    crop_name: '',
    crop_type: 'Cotton',
    acres: 1,
    sowing_date: new Date().toISOString().split('T')[0],
    harvest_date: '',
    status: 'Sowing',
    notes: '',
    location: '',
  });

  // Update Crop Stage / Harvest Readiness State
  const [editCrop, setEditCrop] = useState<CropOut | null>(null);
  const [editForm, setEditForm] = useState<CropUpdateIn>({});
  const [updatingCrop, setUpdatingCrop] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Close / Soft-Delete Crop State (Poka-Yoke)
  const [closeTarget, setCloseTarget] = useState<CropOut | null>(null);
  const [closeReason, setCloseReason] = useState('Harvest completed');
  const [closingCrop, setClosingCrop] = useState(false);

  const openEditCrop = (crop: CropOut, presetHarvest = false) => {
    setEditError(null);
    setEditCrop(crop);
    setEditForm({
      crop_name: crop.crop_name || '',
      status: (presetHarvest ? 'Harvest' : (crop.status as CropStage)) || 'Sowing',
      lifecycle_status: (presetHarvest
        ? 'harvested'
        : (crop.lifecycle_status as CropStatus)) || 'growing',
      harvest_date:
        crop.harvest_date || (presetHarvest ? new Date().toISOString().split('T')[0] : ''),
      notes: crop.notes || '',
      farmer_comment: crop.farmer_comment || '',
    });
  };

  const handleUpdateCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCrop) return;
    setEditError(null);
    setUpdatingCrop(true);
    try {
      const payload: CropUpdateIn = {
        crop_name: editForm.crop_name?.trim() || null,
        status: editForm.status,
        lifecycle_status: editForm.lifecycle_status,
        harvest_date: editForm.harvest_date || null,
        notes: editForm.notes?.trim() || null,
        farmer_comment: editForm.farmer_comment?.trim() || null,
      };
      const res = await cropService.updateCrop(editCrop.id, payload);
      if (res.data) {
        const msg = `${res.data.crop_name || res.data.crop_type} updated to ${res.data.status}.`;
        setSuccessMsg(msg);
        showToast({ title: 'Crop Updated', message: msg, variant: 'success' });
        setEditCrop(null);
        await fetchCrops();
        invalidateDashboard();
        invalidateCrops();
      }
    } catch (err: unknown) {
      setEditError(parseApiError(err));
    } finally {
      setUpdatingCrop(false);
    }
  };

  const handleCloseCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeTarget) return;
    const reason = closeReason.trim();
    if (reason.length < 3) {
      showToast({
        title: 'Reason Required',
        message: 'Please enter at least 3 characters explaining why the crop is closing.',
        variant: 'error',
      });
      return;
    }
    setClosingCrop(true);
    try {
      await cropService.deleteCrop(closeTarget.id, reason);
      const msg = `${closeTarget.crop_name || closeTarget.crop_type} closed and archived.`;
      setSuccessMsg(msg);
      showToast({ title: 'Crop Archived', message: msg, variant: 'info' });
      setCloseTarget(null);
      await fetchCrops();
      invalidateDashboard();
      invalidateCrops();
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setClosingCrop(false);
    }
  };

  const fetchCrops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await cropService.getCrops(includeClosed);
      if (res.data) {
        setCrops(safeArray(res.data));
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Failed to load crop records. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [includeClosed]);

  useEffect(() => {
    fetchCrops();
  }, [fetchCrops]);

  const activeCropAcres = useMemo(
    () => crops.filter((c) => !c.is_deleted).reduce((sum, c) => sum + (Number(c.acres) || 0), 0),
    [crops]
  );
  const farmRegisteredAcres = Number(profile?.acres_of_land || 0);
  const utilizationPct =
    farmRegisteredAcres > 0 ? Math.min(100, Math.round((activeCropAcres / farmRegisteredAcres) * 100)) : 0;

  const handleRegisterCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setError(null);

    const trimmedType = newCrop.crop_type.trim();
    const numericAcres = Number(newCrop.acres);
    if (trimmedType.length < 2) {
      setFormError('Crop type must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(numericAcres) || numericAcres <= 0 || numericAcres > 10000) {
      setFormError('Cultivated area must be between 0.1 and 10,000 acres.');
      return;
    }
    if (!newCrop.sowing_date) {
      setFormError('Sowing date is required.');
      return;
    }
    if (newCrop.harvest_date && newCrop.harvest_date < newCrop.sowing_date) {
      setFormError('Expected harvest date cannot be earlier than the sowing date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: CropCreateIn = {
        crop_name: newCrop.crop_name?.trim() || undefined,
        crop_type: trimmedType,
        acres: numericAcres,
        sowing_date: newCrop.sowing_date,
        harvest_date: newCrop.harvest_date || undefined,
        status: newCrop.status || 'Sowing',
        notes: newCrop.notes?.trim() || undefined,
        location: newCrop.location?.trim() || undefined,
      };

      const res = await cropService.createCrop(payload);
      if (res.data?.crop) {
        setCrops((prev) => [res.data.crop, ...prev]);
        const visitCount = res.data.visits?.length || 0;
        const msg = `Crop "${res.data.crop.crop_name || res.data.crop.crop_type}" registered (${visitCount} agronomy visits scheduled).`;
        setSuccessMsg(msg);
        showToast({ title: 'Crop Registered', message: msg, variant: 'success' });
        setIsRegisterOpen(false);
        setPage(1);
        setNewCrop({
          crop_name: '',
          crop_type: 'Cotton',
          acres: 1,
          sowing_date: new Date().toISOString().split('T')[0],
          harvest_date: '',
          status: 'Sowing',
          notes: '',
          location: '',
        });
      }
    } catch (err: unknown) {
      setFormError(parseApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCrops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return crops
      .filter((c) => {
        const matchesStage = stageFilter === 'all' || c.status === stageFilter;
        const matchesQuery =
          !q ||
          (c.crop_name || '').toLowerCase().includes(q) ||
          c.crop_type.toLowerCase().includes(q) ||
          (c.notes || '').toLowerCase().includes(q);
        return matchesStage && matchesQuery;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        }
        if (sortBy === 'acres_desc') return Number(b.acres) - Number(a.acres);
        if (sortBy === 'acres_asc') return Number(a.acres) - Number(b.acres);
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [crops, stageFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredCrops.length / pageSize));
  const pagedCrops = filteredCrops.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <Trees className="w-7 h-7 text-canopy" />
            {t('cropsAndCycles')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            Register standing crops, monitor lifecycle milestones, and inspect agronomist visits.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={fetchCrops}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setFormError(null);
              setIsRegisterOpen(true);
            }}
            leftIcon={<PlusCircle className="w-4 h-4" />}
            className="font-bold"
          >
            {t('addCrop')}
          </Button>
        </div>
      </div>

      {/* Land Utilization Strip (from Flutter CropsScreen) */}
      <Card className="p-4 sm:p-5 bg-meadow/60 border-botanical-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-extrabold text-forest uppercase tracking-wider">
            Registered Farm Acreage Coverage
          </div>
          <p className="text-xs text-botanical-muted">
            <strong className="font-mono text-forest">{activeCropAcres.toFixed(1)} acres</strong> planted across{' '}
            <strong className="font-mono text-forest">{crops.filter((c) => !c.is_deleted).length}</strong> active fields
            {farmRegisteredAcres > 0 ? ` (of ${farmRegisteredAcres.toFixed(1)} total holding acres)` : ''}.
          </p>
        </div>
        {farmRegisteredAcres > 0 && (
          <div className="w-full sm:w-56 space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-forest">
              <span>Utilization</span>
              <span className="font-mono">{utilizationPct}%</span>
            </div>
            <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-botanical-line">
              <div
                className="h-full bg-canopy rounded-full transition-all"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>
        )}
      </Card>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {/* Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="w-full md:w-80">
            <Input
              placeholder="Search by crop name, type, or notes..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-botanical-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeClosed}
                onChange={(e) => {
                  setIncludeClosed(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-botanical-line text-canopy focus:ring-canopy"
              />
              Include closed/history crops
            </label>

            <div className="w-44">
              <Select
                aria-label="Sort crops"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as typeof sortBy);
                  setPage(1);
                }}
              >
                <option value="newest">Newest Registered</option>
                <option value="oldest">Oldest First</option>
                <option value="acres_desc">Largest Area (Acres)</option>
                <option value="acres_asc">Smallest Area (Acres)</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory pt-1">
          {['all', 'Sowing', 'Growing', 'Maturity', 'Harvest'].map((stg) => (
            <button
              key={stg}
              type="button"
              onClick={() => {
                setStageFilter(stg);
                setPage(1);
              }}
              className={`snap-start px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                stageFilter === stg
                  ? 'bg-forest text-white shadow-xs'
                  : 'bg-canvas text-botanical-muted border border-botanical-line hover:bg-meadow'
              }`}
            >
              {stg === 'all' ? 'All Stages' : `${stg} Stage`}
            </button>
          ))}
        </div>
      </div>

      {/* Crops List */}
      {showSkeleton ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-6 rounded-2xl bg-white border border-botanical-line space-y-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : pagedCrops.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-3xl bg-meadow text-forest flex items-center justify-center mx-auto">
            <Trees className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-forest">No Crops Found</h3>
          <p className="text-xs text-botanical-muted max-w-sm mx-auto">
            {stageFilter === 'all' && !search
              ? 'You have not registered any crops yet. Add your first standing crop to track growth and disease scans.'
              : 'No crops match the selected stage or search filter.'}
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setFormError(null);
              setIsRegisterOpen(true);
            }}
            leftIcon={<PlusCircle className="w-4 h-4" />}
          >
            Register New Crop
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pagedCrops.map((crop) => (
              <Card key={crop.id} className="flex flex-col justify-between p-6">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getCropAssetPath(crop.crop_type)}
                        alt={crop.crop_type}
                        className="w-12 h-12 rounded-xl object-cover border border-botanical-line shrink-0 bg-canvas"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-forest truncate">
                          {crop.crop_name || `${crop.crop_type} Field`}
                        </h3>
                        <p className="text-xs font-bold text-canopy uppercase tracking-wide">
                          {crop.crop_type} • {crop.lifecycle_status || 'growing'}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        crop.status === 'Harvest'
                          ? 'harvest'
                          : crop.status === 'Maturity'
                          ? 'warning'
                          : crop.status === 'Growing'
                          ? 'info'
                          : 'success'
                      }
                      size="sm"
                    >
                      {crop.status}
                    </Badge>
                  </div>

                  <div className="space-y-2 py-3 border-y border-botanical-line text-xs text-botanical-muted">
                    <div className="flex items-center justify-between">
                      <span>Cultivated Area</span>
                      <span className="font-mono font-bold text-forest">{crop.acres} Acres</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Sowing Date</span>
                      <span className="font-mono font-semibold text-forest">{formatDate(crop.sowing_date)}</span>
                    </div>
                    {crop.harvest_date && (
                      <div className="flex items-center justify-between">
                        <span>Target Harvest</span>
                        <span className="font-mono font-semibold text-forest">{formatDate(crop.harvest_date)}</span>
                      </div>
                    )}
                    {crop.stage_progress_percent !== undefined && (
                      <div className="pt-1 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span>Stage Progress</span>
                          <span className="font-mono font-bold text-forest">{crop.stage_progress_percent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-canvas rounded-full overflow-hidden">
                          <div
                            className="h-full bg-canopy rounded-full"
                            style={{ width: `${crop.stage_progress_percent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {crop.notes && (
                    <p className="text-xs text-botanical-muted italic line-clamp-2">
                      &quot;{crop.notes}&quot;
                    </p>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-4 mt-4 border-t border-botanical-line space-y-2.5">
                  {!crop.is_deleted ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Pencil className="w-3.5 h-3.5" />}
                          onClick={() => openEditCrop(crop)}
                        >
                          {t('editCropStage')}
                        </Button>
                        {crop.status !== 'Harvest' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-canopy" />}
                            onClick={() => openEditCrop(crop, true)}
                          >
                            {t('markHarvestReady')}
                          </Button>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        leftIcon={<Archive className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setCloseReason('Harvest completed');
                          setCloseTarget(crop);
                        }}
                      >
                        {t('closeCrop')}
                      </Button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-botanical-faint inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" aria-hidden="true" /> Archived Crop (Read-Only History)
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/crops/${crop.id}?tab=scanner`}>
                      <Button variant="secondary" size="sm" leftIcon={<ScanLine className="w-3.5 h-3.5" />}>
                        Scan
                      </Button>
                    </Link>

                    <Link href={`/crops/${crop.id}?tab=visits`}>
                      <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                        Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-botanical-line overflow-hidden shadow-xs">
            <PaginationBar
              page={page}
              pageSize={pageSize}
              total={filteredCrops.length}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
              pageSizeOptions={[6, 9, 18]}
            />
          </div>
        </div>
      )}

      {/* Register Crop Modal */}
      <Modal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        closeOnBackdrop={false}
        title="Register New Crop Field"
        description="Registered records automatically generate seasonal agronomy inspection visits."
      >
        <form onSubmit={handleRegisterCrop} className="space-y-4">
          {formError && (
            <Alert variant="error" onDismiss={() => setFormError(null)}>
              {formError}
            </Alert>
          )}

          <div className="p-3 rounded-xl bg-meadow/60 border border-canopy/25 text-xs text-forest flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-canopy shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Audit-Safe Tracking:</strong> Acreage and sowing date anchor your scheduled agronomy visits; you can update growth stage, harvest readiness date, and notes anytime.
            </span>
          </div>

          <Input
            label="Crop Display Name (Optional)"
            placeholder="e.g. North Plot Bt Cotton"
            maxLength={100}
            value={newCrop.crop_name || ''}
            onChange={(e) => setNewCrop({ ...newCrop, crop_name: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Crop Type"
              required
              value={newCrop.crop_type}
              onChange={(e) => setNewCrop({ ...newCrop, crop_type: e.target.value })}
            >
              <option value="Cotton">Cotton (Kapas)</option>
              <option value="Paddy">Paddy / Rice (Dhan)</option>
              <option value="Maize">Maize (Corn)</option>
              <option value="Groundnut">Groundnut (Peanut)</option>
              <option value="Wheat">Wheat</option>
              <option value="Sugarcane">Sugarcane</option>
              <option value="Pulses">Pulses / Dal</option>
              <option value="Soybean">Soybean</option>
              <option value="Chilli">Chilli / Pepper</option>
            </Select>

            <Input
              label="Cultivated Area (Acres)"
              type="number"
              step="0.1"
              min="0.1"
              max="10000"
              required
              value={newCrop.acres}
              onChange={(e) => setNewCrop({ ...newCrop, acres: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Sowing Date"
              type="date"
              required
              value={newCrop.sowing_date}
              onChange={(e) => setNewCrop({ ...newCrop, sowing_date: e.target.value })}
            />

            <Input
              label="Expected Harvest Date (Optional)"
              type="date"
              min={newCrop.sowing_date || undefined}
              value={newCrop.harvest_date || ''}
              onChange={(e) => setNewCrop({ ...newCrop, harvest_date: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Current Growth Stage"
              value={newCrop.status || 'Sowing'}
              onChange={(e) => setNewCrop({ ...newCrop, status: e.target.value as CropStage })}
            >
              <option value="Sowing">Sowing (0-20 days)</option>
              <option value="Growing">Growing / Vegetative</option>
              <option value="Maturity">Maturity / Flowering</option>
              <option value="Harvest">Ready for Harvest</option>
            </Select>

            <Input
              label="Field / Plot Location (Optional)"
              placeholder="e.g. Survey No. 42, East Field"
              value={newCrop.location || ''}
              onChange={(e) => setNewCrop({ ...newCrop, location: e.target.value })}
            />
          </div>

          <Textarea
            label="Field Notes & Soil Preparation (Optional)"
            placeholder="e.g. Drip irrigated, applied organic compost before sowing..."
            rows={2}
            value={newCrop.notes || ''}
            onChange={(e) => setNewCrop({ ...newCrop, notes: e.target.value })}
          />

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-botanical-line">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsRegisterOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              leftIcon={<PlusCircle className="w-4 h-4" />}
            >
              Register Crop
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Crop Stage & Harvest Readiness Modal */}
      {editCrop && (
        <Modal
          isOpen={!!editCrop}
          onClose={() => setEditCrop(null)}
          closeOnBackdrop={false}
          title={`Update ${editCrop.crop_name || editCrop.crop_type}`}
          description="Advance growth stage, set harvest readiness date, or add farmer field observations."
        >
          <form onSubmit={handleUpdateCrop} className="space-y-4">
            {editError && (
              <Alert variant="error" onDismiss={() => setEditError(null)}>
                {editError}
              </Alert>
            )}

            <Input
              label="Crop Display Name"
              value={editForm.crop_name || ''}
              onChange={(e) => setEditForm({ ...editForm, crop_name: e.target.value })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Growth Stage"
                value={editForm.status || 'Sowing'}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value as CropStage })}
              >
                <option value="Sowing">Sowing</option>
                <option value="Growing">Growing</option>
                <option value="Maturity">Maturity</option>
                <option value="Harvest">Harvest Ready</option>
              </Select>

              <Select
                label="Lifecycle Status"
                value={editForm.lifecycle_status || 'growing'}
                onChange={(e) =>
                  setEditForm({ ...editForm, lifecycle_status: e.target.value as CropStatus })
                }
              >
                <option value="growing">Growing</option>
                <option value="harvested">Harvested</option>
                <option value="sold">Sold</option>
                <option value="failed">Failed</option>
              </Select>
            </div>

            <Input
              label="Target / Actual Harvest Date"
              type="date"
              min={editCrop.sowing_date || undefined}
              value={editForm.harvest_date || ''}
              onChange={(e) => setEditForm({ ...editForm, harvest_date: e.target.value })}
            />

            <Textarea
              label="Farmer Observation / Comment"
              rows={2}
              value={editForm.farmer_comment || ''}
              onChange={(e) => setEditForm({ ...editForm, farmer_comment: e.target.value })}
              placeholder="e.g. Boll formation strong; ready for harvest next week"
            />

            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setEditCrop(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" isLoading={updatingCrop}>
                Save Crop Update
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Close / Archive Crop Modal */}
      {closeTarget && (
        <Modal
          isOpen={!!closeTarget}
          onClose={() => setCloseTarget(null)}
          closeOnBackdrop={false}
          title={`Close ${closeTarget.crop_name || closeTarget.crop_type}`}
          description="Closing archives this crop from your active fields while preserving all inspection visits and grain sales history."
        >
          <form onSubmit={handleCloseCrop} className="space-y-4">
            <Textarea
              label="Closure / Archive Reason"
              required
              minLength={3}
              rows={2}
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="e.g. Harvest completed and delivered"
            />

            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setCloseTarget(null)}>
                Keep Active
              </Button>
              <Button type="submit" variant="danger" size="md" isLoading={closingCrop}>
                Confirm Close Crop
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
