'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useToast } from '@/context';
import { cropService, farmerService } from '@/services';
import { useInvalidateFarmerData } from '@/hooks/useFarmerQueries';
import { CropOut, CropCreateIn, CropStage, CropStatus, CropUpdateIn, VisitOut } from '@/types';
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
} from '@/components/ui';
import { formatDate, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath } from '@/lib/cropAssets';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import {
  calculateAvailableAcres,
  calculateCultivatedAcres,
  calculateHarvestedAcres,
  formatAcres,
  validateCropAcreage,
  validateTotalLandUpdate,
} from '@/lib/landValidation';
import {
  validateCustomCropNameMessage,
  validateOptionalLocationMessage,
  validateSowingDateMessage,
} from '@/lib/validations';
import {
  Trees,
  PlusCircle,
  ArrowRight,
  RefreshCw,
  Search,
  Lock,
  Pencil,
  Archive,
  CheckCircle2,
  Calendar,
  MapPin,
  Warehouse,
} from 'lucide-react';

const CROP_STAGE_ORDER: CropStage[] = ['Sowing', 'Growing', 'Maturity', 'Harvest'];

function getStageIndex(stage?: string | null): number {
  const s = (stage || '').toLowerCase();
  if (s.includes('harvest')) return 3;
  if (s.includes('matur')) return 2;
  if (s.includes('grow')) return 1;
  return 0;
}

export default function CropsPage() {
  const { profile, refreshProfile } = useAuth();
  const { t, tCrop, tStatus, locale } = useLocale();
  const { showToast } = useToast();
  const { invalidateDashboard, invalidateCrops } = useInvalidateFarmerData();
  const [crops, setCrops] = useState<CropOut[]>([]);
  const [visits, setVisits] = useState<VisitOut[]>([]);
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

  // Edit Landholding Modal State (matches crops_screen.dart _EditLandSheet)
  const [isEditLandOpen, setIsEditLandOpen] = useState(false);
  const [landInput, setLandInput] = useState('');
  const [landError, setLandError] = useState<string | null>(null);
  const [savingLand, setSavingLand] = useState(false);

  // Register Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [customCropType, setCustomCropType] = useState('');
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
  const [updatingStageCropId, setUpdatingStageCropId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const isHarvestLocked = (crop: CropOut): boolean =>
    crop.status === 'Harvest' || crop.lifecycle_status === 'harvested';

  const handleStageStepClick = async (crop: CropOut, targetStage: CropStage) => {
    if (crop.is_deleted || updatingStageCropId === crop.id) return;
    if (crop.status === targetStage) return;

    if (isHarvestLocked(crop) && targetStage !== 'Harvest') {
      showToast({
        title: 'Stage Locked',
        message: 'Harvested crops cannot move back to Sowing, Growing, or Maturity.',
        variant: 'warning',
      });
      return;
    }

    setUpdatingStageCropId(crop.id);
    try {
      const today = new Date().toISOString().split('T')[0];
      const payload: CropUpdateIn = {
        status: targetStage,
        ...(targetStage === 'Harvest'
          ? {
              lifecycle_status: 'harvested',
              harvest_date: crop.harvest_date || today,
            }
          : {}),
      };
      const res = await cropService.updateCrop(crop.id, payload);
      if (res.data) {
        const msg = `${res.data.crop_name || res.data.crop_type} moved to ${res.data.status}.`;
        setSuccessMsg(msg);
        showToast({ title: 'Growth Stage Updated', message: msg, variant: 'success' });
        await fetchCrops();
        invalidateDashboard();
        invalidateCrops();
      }
    } catch (err: unknown) {
      showToast({ title: 'Update Failed', message: parseApiError(err), variant: 'error' });
    } finally {
      setUpdatingStageCropId(null);
    }
  };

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
    if (isHarvestLocked(editCrop) && editForm.status && editForm.status !== 'Harvest') {
      setEditError('Harvested crops cannot move back to Sowing, Growing, or Maturity.');
      return;
    }
    setEditError(null);
    setUpdatingCrop(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const movingToHarvest = editForm.status === 'Harvest';
      const payload: CropUpdateIn = {
        crop_name: editForm.crop_name?.trim() || null,
        status: editForm.status,
        lifecycle_status: movingToHarvest ? 'harvested' : editForm.lifecycle_status,
        harvest_date: editForm.harvest_date || (movingToHarvest ? today : null),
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
      const [cropsRes, visitsRes] = await Promise.allSettled([
        cropService.getCrops(includeClosed),
        cropService.getVisits(),
      ]);
      if (cropsRes.status === 'fulfilled' && cropsRes.value.data) {
        setCrops(safeArray(cropsRes.value.data));
      } else if (cropsRes.status === 'rejected') {
        throw cropsRes.reason;
      }
      if (visitsRes.status === 'fulfilled' && visitsRes.value.data) {
        setVisits(safeArray(visitsRes.value.data));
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

  const visitsByCropId = useMemo(() => {
    const map = new Map<string, VisitOut[]>();
    visits.forEach((v) => {
      const list = map.get(v.crop_id) || [];
      list.push(v);
      map.set(v.crop_id, list);
    });
    return map;
  }, [visits]);

  const farmRegisteredAcres = Number(profile?.acres_of_land || 0);
  const cultivatedAcres = useMemo(() => calculateCultivatedAcres(crops), [crops]);
  const harvestedAcres = useMemo(() => calculateHarvestedAcres(crops), [crops]);
  const availableAcres = useMemo(
    () => calculateAvailableAcres(farmRegisteredAcres, crops),
    [farmRegisteredAcres, crops]
  );
  const utilizationPct =
    farmRegisteredAcres > 0 ? Math.min(100, Math.round((cultivatedAcres / farmRegisteredAcres) * 100)) : 0;

  const openEditLandModal = () => {
    setLandError(null);
    setLandInput(farmRegisteredAcres > 0 ? formatAcres(farmRegisteredAcres) : '');
    setIsEditLandOpen(true);
  };

  const handleSaveTotalLand = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateTotalLandUpdate(landInput, crops, locale);
    if (validationErr) {
      setLandError(validationErr);
      return;
    }
    setLandError(null);
    setSavingLand(true);
    try {
      await farmerService.updateProfile({ acres_of_land: Number(landInput) });
      await refreshProfile();
      invalidateDashboard();
      showToast({
        title: t('editLandholdingTitle'),
        message: 'Landholding acreage updated.',
        variant: 'success',
      });
      setIsEditLandOpen(false);
    } catch (err: unknown) {
      setLandError(parseApiError(err));
    } finally {
      setSavingLand(false);
    }
  };

  const handleRegisterCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setError(null);

    let resolvedCropType = newCrop.crop_type.trim();
    if (resolvedCropType === 'Other') {
      const customErr = validateCustomCropNameMessage(customCropType);
      if (customErr) {
        setFormError(customErr);
        return;
      }
      resolvedCropType = customCropType.trim();
    } else if (resolvedCropType.length < 2) {
      setFormError('Crop type must be at least 2 characters.');
      return;
    }

    const acreageErr = validateCropAcreage(newCrop.acres, farmRegisteredAcres, crops, locale);
    if (acreageErr) {
      setFormError(acreageErr);
      return;
    }

    const sowingErr = validateSowingDateMessage(newCrop.sowing_date);
    if (sowingErr) {
      setFormError(sowingErr);
      return;
    }

    if (newCrop.harvest_date && newCrop.harvest_date < newCrop.sowing_date) {
      setFormError('Expected harvest date cannot be earlier than the sowing date.');
      return;
    }

    const locErr = validateOptionalLocationMessage(newCrop.location || '', 'Plot location');
    if (locErr) {
      setFormError(locErr);
      return;
    }

    const numericAcres = Number(newCrop.acres);
    setSubmitting(true);
    try {
      const payload: CropCreateIn = {
        crop_name: newCrop.crop_name?.trim() || undefined,
        crop_type: resolvedCropType,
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
        if (Array.isArray(res.data.visits) && res.data.visits.length > 0) {
          setVisits((prev) => [...res.data.visits, ...prev]);
        }
        const visitCount = res.data.visits?.length || 0;
        const msg = `Crop "${res.data.crop.crop_name || res.data.crop.crop_type}" registered (${visitCount} agronomy visits scheduled).`;
        setSuccessMsg(msg);
        showToast({ title: 'Crop Registered', message: msg, variant: 'success' });
        setIsRegisterOpen(false);
        setCustomCropType('');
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
        invalidateDashboard();
        invalidateCrops();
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
            {locale === 'en' ? 'Register Crop' : t('addCrop')}
          </Button>
        </div>
      </div>

      {/* Registered Landholding Banner (matches crops_screen.dart dark forest banner + Edit Land) */}
      <div className="rounded-3xl bg-gradient-to-br from-forest to-forest-soft text-white p-5 sm:p-6 shadow-md border border-canopy/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-extrabold text-canopy-light uppercase tracking-wider">
              {t('registeredLandholding')}
            </div>
            <p className="text-xs text-meadow/80">
              <strong className="font-mono text-white">{formatAcres(cultivatedAcres)} {t('acres')}</strong> active across{' '}
              <strong className="font-mono text-white">{crops.filter((c) => !c.is_deleted).length}</strong> fields
              {farmRegisteredAcres > 0 ? ` • ${formatAcres(availableAcres)} ${t('acres')} free` : ''}
            </p>
          </div>
          <Button
            variant="harvest"
            size="sm"
            onClick={openEditLandModal}
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
          >
            {t('editLand')}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3">
            <span className="text-[11px] text-meadow/75 block">{t('totalLandLabel')}</span>
            <span className="font-mono text-lg font-bold text-white">
              {farmRegisteredAcres > 0 ? `${formatAcres(farmRegisteredAcres)} Ac` : 'Not Set'}
            </span>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3">
            <span className="text-[11px] text-meadow/75 block">{t('cultivatedLandLabel')}</span>
            <span className="font-mono text-lg font-bold text-amberwarm">
              {formatAcres(cultivatedAcres)} Ac
            </span>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3">
            <span className="text-[11px] text-meadow/75 block">{t('availableLandLabel')}</span>
            <span className="font-mono text-lg font-bold text-canopy-light">
              {farmRegisteredAcres > 0 ? `${formatAcres(availableAcres)} Ac` : '—'}
            </span>
          </div>
        </div>

        {farmRegisteredAcres > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-meadow/80">
              <span>{t('utilization') !== 'utilization' ? t('utilization') : 'Land Utilization'}</span>
              <span className="font-mono">{utilizationPct}%</span>
            </div>
            <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-amberwarm rounded-full transition-all"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>
        )}

        {harvestedAcres > 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-canopy/30 border border-canopy-light/30 text-xs text-meadow">
            <CheckCircle2 className="w-3.5 h-3.5 text-canopy-light shrink-0" />
            <span>
              <strong>{formatAcres(harvestedAcres)} Ac</strong> harvested/completed — free for new crop cycles
            </span>
          </div>
        )}
      </div>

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
            {pagedCrops.map((crop) => {
              const stageIdx = getStageIndex(crop.status);
              const cropVisits = visitsByCropId.get(crop.id) || [];
              return (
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
                          {crop.crop_name || `${tCrop(crop.crop_type)} Field`}
                        </h3>
                        <p className="text-xs font-bold text-canopy uppercase tracking-wide">
                          {tCrop(crop.crop_type)} • {tStatus(crop.lifecycle_status || 'growing')}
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
                      {tStatus(crop.status)}
                    </Badge>
                  </div>

                  {/* Interactive 4-Stage Visual Growth Stepper (matches crops_screen.dart) */}
                  <div className="py-2 px-2 rounded-xl bg-canvas border border-botanical-line">
                    <div className="grid grid-cols-4 gap-1 items-center">
                      {CROP_STAGE_ORDER.map((stg, idx) => {
                        const completed = idx <= stageIdx;
                        const isCurrent = idx === stageIdx;
                        const lockedStep = isHarvestLocked(crop) && stg !== 'Harvest';
                        const isClickable = !crop.is_deleted && stg !== crop.status && updatingStageCropId !== crop.id;
                        return (
                          <button
                            key={stg}
                            type="button"
                            disabled={!isClickable && stg === crop.status || crop.is_deleted || updatingStageCropId === crop.id}
                            onClick={() => handleStageStepClick(crop, stg)}
                            title={
                              lockedStep
                                ? 'Harvested crops cannot revert to earlier stages'
                                : isCurrent
                                ? `Current stage: ${stg}`
                                : `Set stage to ${stg}`
                            }
                            className={`flex flex-col items-center text-center gap-1 rounded-lg py-0.5 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy ${
                              lockedStep ? 'opacity-65 cursor-not-allowed' : isClickable ? 'cursor-pointer hover:opacity-90' : ''
                            }`}
                          >
                            <div className="flex items-center w-full">
                              <div className={`h-0.5 flex-1 ${idx === 0 ? 'bg-transparent' : completed ? 'bg-canopy' : 'bg-botanical-line'}`} />
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                  isCurrent
                                    ? 'bg-forest text-white ring-4 ring-canopy/25'
                                    : completed
                                    ? 'bg-canopy text-white'
                                    : 'bg-white border-2 border-botanical-line'
                                }`}
                              >
                                {lockedStep ? (
                                  <Lock className="w-2.5 h-2.5 text-white" aria-hidden="true" />
                                ) : (
                                  completed && <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                )}
                              </div>
                              <div className={`h-0.5 flex-1 ${idx === 3 ? 'bg-transparent' : idx < stageIdx ? 'bg-canopy' : 'bg-botanical-line'}`} />
                            </div>
                            <span className={`text-[10px] font-bold leading-tight ${isCurrent ? 'text-forest' : completed ? 'text-canopy-deep' : 'text-botanical-faint'}`}>
                              {stg}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 py-3 border-y border-botanical-line text-xs text-botanical-muted">
                    <div className="flex items-center justify-between">
                      <span>Cultivated Area</span>
                      <span className="font-mono font-bold text-forest">{crop.acres} Acres</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Sowing Date</span>
                      <span className="font-mono font-semibold text-forest">{formatDate(crop.sowing_date, locale)}</span>
                    </div>
                    {crop.harvest_date && (
                      <div className="flex items-center justify-between">
                        <span>Target Harvest</span>
                        <span className="font-mono font-semibold text-forest">{formatDate(crop.harvest_date, locale)}</span>
                      </div>
                    )}
                    {crop.location && (
                      <div className="flex items-center justify-between gap-2">
                        <span>Location</span>
                        <span className="font-semibold text-forest truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-canopy shrink-0" />
                          {crop.location}
                        </span>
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

                  {/* Inline Scheduled Farm Visits Preview (matches crops_screen.dart) */}
                  {cropVisits.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-meadow/50 border border-canopy/20 space-y-1.5">
                      <div className="text-[11px] font-bold text-forest flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-canopy" />
                        {t('farmVisits')} ({cropVisits.length})
                      </div>
                      {cropVisits.slice(0, 2).map((v) => (
                        <div key={v.id} className="flex items-center justify-between text-[11px] text-botanical-ink">
                          <span className="truncate">
                            Month {v.visit_month}: {formatDate(v.visit_date || v.scheduled_date, locale)}
                          </span>
                          <Badge variant={v.status === 'completed' ? 'success' : 'neutral'} size="sm">
                            {tStatus(v.status)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}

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

                  <div className="flex items-center justify-between gap-2">
                    {isHarvestLocked(crop) && !crop.is_deleted ? (
                      <Link href={`/grain-sales?book_crop_id=${encodeURIComponent(crop.id)}`}>
                        <Button variant="harvest" size="sm" leftIcon={<Warehouse className="w-3.5 h-3.5" />}>
                          Book Harvest Slot
                        </Button>
                      </Link>
                    ) : (
                      <span />
                    )}

                    <Link href={`/crops/${crop.id}?tab=visits`}>
                      <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                        Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
              );
            })}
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

          {/* Land Summary inside Add Crop Modal (matches crops_screen.dart) */}
          <div className="p-3.5 rounded-2xl bg-canvas border border-botanical-line space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-forest">
              <span>{t('registeredLandholding')}</span>
              {farmRegisteredAcres > 0 && availableAcres <= 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterOpen(false);
                    openEditLandModal();
                  }}
                  className="text-canopy underline"
                >
                  {t('editLand')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-white border border-botanical-line">
                <span className="text-[10px] text-botanical-muted block">{t('totalLandLabel')}</span>
                <span className="font-mono font-bold text-forest">{formatAcres(farmRegisteredAcres)} Ac</span>
              </div>
              <div className="p-2 rounded-xl bg-white border border-botanical-line">
                <span className="text-[10px] text-botanical-muted block">{t('cultivatedLandLabel')}</span>
                <span className="font-mono font-bold text-harvest-700">{formatAcres(cultivatedAcres)} Ac</span>
              </div>
              <div className="p-2 rounded-xl bg-white border border-botanical-line">
                <span className="text-[10px] text-botanical-muted block">{t('availableLandLabel')}</span>
                <span className={`font-mono font-bold ${availableAcres > 0 ? 'text-canopy-deep' : 'text-clay-alert'}`}>
                  {farmRegisteredAcres > 0 ? `${formatAcres(availableAcres)} Ac` : 'Open'}
                </span>
              </div>
            </div>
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
              <option value="Pulses">Pulses / Dal</option>
              <option value="Sugarcane">Sugarcane</option>
              <option value="Soybean">Soybean</option>
              <option value="Chilli">Chilli / Pepper</option>
              <option value="Turmeric">Turmeric</option>
              <option value="Other">Other</option>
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

          {newCrop.crop_type === 'Other' && (
            <Input
              label={t('customCropNameLabel')}
              placeholder="e.g. Sunflower, Sesame..."
              required
              maxLength={60}
              value={customCropType}
              onChange={(e) => setCustomCropType(e.target.value)}
            />
          )}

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
                onChange={(e) => {
                  const next = e.target.value as CropStage;
                  setEditForm({
                    ...editForm,
                    status: next,
                    ...(next === 'Harvest' ? { lifecycle_status: 'harvested' } : {}),
                  });
                }}
              >
                <option value="Sowing" disabled={isHarvestLocked(editCrop)}>Sowing</option>
                <option value="Growing" disabled={isHarvestLocked(editCrop)}>Growing</option>
                <option value="Maturity" disabled={isHarvestLocked(editCrop)}>Maturity</option>
                <option value="Harvest">Harvest Ready</option>
              </Select>

              <Select
                label="Lifecycle Status"
                value={editForm.lifecycle_status || 'growing'}
                onChange={(e) =>
                  setEditForm({ ...editForm, lifecycle_status: e.target.value as CropStatus })
                }
              >
                <option value="growing" disabled={isHarvestLocked(editCrop)}>Growing</option>
                <option value="harvested">Harvested</option>
                <option value="sold">Sold</option>
                <option value="failed">Failed</option>
              </Select>
            </div>
            {isHarvestLocked(editCrop) && (
              <p className="text-[11px] text-amber-700 font-semibold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Harvested crops are locked from reverting to Sowing, Growing, or Maturity.
              </p>
            )}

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
      {/* Update Total Landholding Modal (matches crops_screen.dart _EditLandSheet) */}
      <Modal
        isOpen={isEditLandOpen}
        onClose={() => setIsEditLandOpen(false)}
        title={t('editLandholdingTitle')}
        description={`Currently planted active crops require at least ${formatAcres(cultivatedAcres)} acres.`}
        maxWidth="sm"
      >
        <form onSubmit={handleSaveTotalLand} className="space-y-4">
          {landError && (
            <Alert variant="error" onDismiss={() => setLandError(null)}>
              {landError}
            </Alert>
          )}
          <div className="p-3 rounded-xl bg-canvas border border-botanical-line text-xs flex justify-between">
            <span className="text-botanical-muted">Active Cultivated Land</span>
            <strong className="font-mono text-forest">{formatAcres(cultivatedAcres)} Acres</strong>
          </div>
          <Input
            label={t('landAreaLabel')}
            type="number"
            step="0.1"
            min="0.1"
            max="10000"
            required
            value={landInput}
            onChange={(e) => setLandInput(e.target.value)}
            placeholder="e.g. 5.5"
          />
          <div className="flex justify-end gap-2.5 pt-2 border-t border-botanical-line">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditLandOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingLand}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
