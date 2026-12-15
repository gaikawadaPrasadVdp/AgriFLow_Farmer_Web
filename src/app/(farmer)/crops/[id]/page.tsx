'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale } from '@/context';
import { cropService } from '@/services';
import { CropOut, VisitOut } from '@/types';
import {
  Card,
  Button,
  Badge,
  Skeleton,
  Alert,
} from '@/components/ui';
import { formatDate, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath } from '@/lib/cropAssets';
import {
  ArrowLeft,
  CalendarCheck,
  ClipboardList,
  RefreshCw,
  Sprout,
  Warehouse,
} from 'lucide-react';

export default function CropDetailPage() {
  const params = useParams<{ id: string }>();
  const cropId = params?.id || '';

  const { locale, t, tCrop, tStatus } = useLocale();

  const [crop, setCrop] = useState<CropOut | null>(null);
  const [inspections, setInspections] = useState<VisitOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCropAndInspections = useCallback(async () => {
    if (!cropId) return;
    setLoading(true);
    setError(null);
    try {
      const [foundCrop, inspRes] = await Promise.all([
        cropService.getCropById(cropId),
        cropService.getInspections(cropId).catch(() => ({ data: [] as VisitOut[] })),
      ]);
      if (!foundCrop) {
        setError(t('cropNotFound'));
      }
      setCrop(foundCrop);
      setInspections(safeArray(inspRes.data));
    } catch (err: unknown) {
      setError(parseApiError(err) || t('cropLoadError'));
    } finally {
      setLoading(false);
    }
  }, [cropId, t]);

  useEffect(() => {
    loadCropAndInspections();
  }, [loadCropAndInspections]);

  const isHarvested =
    crop?.status === 'Harvest' || crop?.lifecycle_status === 'harvested';

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link href="/crops">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            {t('backToMyCrops')}
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          {crop && isHarvested && !crop.is_deleted && (
            <Link href={`/grain-sales?book_crop_id=${encodeURIComponent(crop.id)}`}>
              <Button variant="harvest" size="sm" leftIcon={<Warehouse className="w-4 h-4" />}>
                Book Harvest Slot
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={loadCropAndInspections}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t('refresh')}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading && !crop ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </Card>
      ) : crop ? (
        <>
          {/* Crop Summary Card */}
          <Card className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCropAssetPath(crop.crop_type)}
                  alt={crop.crop_type}
                  className="w-16 h-16 rounded-2xl object-cover border border-botanical-line shrink-0 bg-canvas"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-display text-2xl font-bold text-forest truncate">
                      {crop.crop_name || `${tCrop(crop.crop_type)} Field`}
                    </h1>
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
                  <p className="text-xs text-botanical-muted mt-1">
                    {tCrop(crop.crop_type)} • <strong className="font-mono text-forest">{crop.acres} {t('acres')}</strong> •{' '}
                    {t('lifecycleLabel')}: <span className="capitalize">{tStatus(crop.lifecycle_status || 'growing')}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
                <div className="px-3.5 py-2.5 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">{t('sowingDateLabel')}</span>
                  <span className="font-mono font-bold text-forest">{formatDate(crop.sowing_date, locale)}</span>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">{t('targetHarvestLabel')}</span>
                  <span className="font-mono font-bold text-forest">
                    {crop.harvest_date ? formatDate(crop.harvest_date, locale) : t('tbdLabel')}
                  </span>
                </div>
              </div>
            </div>

            {crop.stage_progress_percent !== undefined && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-forest">
                  <span>{t('growthProgressLabel')}</span>
                  <span className="font-mono">{crop.stage_progress_percent}%</span>
                </div>
                <div className="w-full h-2 bg-canvas rounded-full overflow-hidden border border-botanical-line">
                  <div
                    className="h-full bg-canopy rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, crop.stage_progress_percent))}%` }}
                  />
                </div>
              </div>
            )}

            {crop.notes && (
              <p className="text-xs text-botanical-muted bg-canvas/70 p-3 rounded-xl border border-botanical-line italic">
                &quot;{crop.notes}&quot;
              </p>
            )}
          </Card>

          {/* Agronomy Visits History */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-canopy" />
                {t('farmVisits')}
                <Badge variant="neutral" size="sm">{inspections.length}</Badge>
              </h2>
            </div>

            {inspections.length === 0 ? (
              <Card className="p-10 text-center space-y-3">
                <CalendarCheck className="w-11 h-11 text-canopy/40 mx-auto" />
                <h3 className="font-bold text-forest">{t('noVisitsYet')}</h3>
                <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                  Agronomist inspection visits and field recommendations for this crop will appear here automatically.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inspections.map((visit) => {
                  const visitDate = visit.visit_date || visit.scheduled_date;
                  return (
                    <Card key={visit.id} className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-forest flex items-center gap-2">
                            <Sprout className="w-4 h-4 text-canopy" />
                            {t('monthInspectionTitle', { month: visit.visit_month || 1 })}
                          </div>
                          <div className="text-xs text-botanical-muted font-mono mt-0.5">
                            {visitDate ? formatDate(visitDate, locale) : t('datePendingLabel')}
                          </div>
                        </div>
                        <Badge
                          variant={
                            visit.status === 'completed' || visit.status === 'reviewed'
                              ? 'success'
                              : visit.status === 'cancelled'
                              ? 'error'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {tStatus(visit.status)}
                        </Badge>
                      </div>

                      {visit.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={visit.image_url}
                          alt="Crop inspection"
                          className="w-full h-44 object-cover rounded-xl border border-botanical-line"
                        />
                      )}

                      {visit.diagnosis && (
                        <div className="p-3 rounded-xl bg-meadow/50 border border-canopy/20 text-xs">
                          <span className="font-bold text-forest block">{t('diagnosisLabel')}</span>
                          <span className="text-botanical-ink">{visit.diagnosis}</span>
                        </div>
                      )}

                      {visit.recommendation && (
                        <div className="p-3 rounded-xl bg-harvest-50 border border-amberwarm/30 text-xs">
                          <span className="font-bold text-forest block">{t('recommendationLabel')}</span>
                          <span className="text-botanical-ink">{visit.recommendation}</span>
                        </div>
                      )}

                      {(visit.report || visit.notes) && (
                        <p className="text-xs text-botanical-muted">
                          {visit.report || visit.notes}
                        </p>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
