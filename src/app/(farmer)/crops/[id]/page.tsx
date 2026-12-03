'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useLocale, useToast } from '@/context';
import { cropService } from '@/services';
import { CropOut, VisitOut } from '@/types';
import {
  Card,
  Button,
  Badge,
  Textarea,
  Skeleton,
  Alert,
  Tabs,
} from '@/components/ui';
import { formatDate, parseApiError, safeArray } from '@/lib/utils';
import { getCropAssetPath } from '@/lib/cropAssets';
import {
  ArrowLeft,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ScanLine,
  Sprout,
  Upload,
} from 'lucide-react';

const ALLOWED_SCAN_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SCAN_BYTES = 5 * 1024 * 1024; // 5 MB

export default function CropDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const cropId = params?.id || '';
  const initialTab = searchParams?.get('tab') === 'scanner' ? 'scanner' : 'visits';

  const { locale } = useLocale();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'visits' | 'scanner'>(initialTab);
  const [crop, setCrop] = useState<CropOut | null>(null);
  const [inspections, setInspections] = useState<VisitOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Leaf Scanner form state
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanNotes, setScanNotes] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams?.get('tab');
    if (tabParam === 'scanner' || tabParam === 'visits') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    };
  }, [scanPreviewUrl]);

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
        setError('Crop record not found or you do not have access to it.');
      }
      setCrop(foundCrop);
      setInspections(safeArray(inspRes.data));
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Failed to load crop details.');
    } finally {
      setLoading(false);
    }
  }, [cropId]);

  useEffect(() => {
    loadCropAndInspections();
  }, [loadCropAndInspections]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setScanError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_SCAN_TYPES.has(file.type)) {
      setScanError('Please upload a JPEG, PNG, or WebP leaf/crop photo.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_SCAN_BYTES) {
      setScanError('Image size must be 5 MB or less.');
      e.target.value = '';
      return;
    }

    if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    setScanFile(file);
    setScanPreviewUrl(URL.createObjectURL(file));
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropId) return;
    setScanError(null);
    setScanSuccess(null);

    if (!scanFile) {
      setScanError('Please select or capture a crop leaf image before submitting.');
      return;
    }

    setScanning(true);
    try {
      const res = await cropService.scanCrop(cropId, scanFile, scanNotes);
      const msg = res.message || 'Crop inspection scan submitted for agronomy review.';
      setScanSuccess(msg);
      showToast({ title: 'Scan Submitted', message: msg, variant: 'success' });
      setScanFile(null);
      if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
      setScanPreviewUrl(null);
      setScanNotes('');
      await loadCropAndInspections();
      setActiveTab('visits');
    } catch (err: unknown) {
      setScanError(parseApiError(err));
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link href="/crops">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Back to My Crops
          </Button>
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={loadCropAndInspections}
          isLoading={loading}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          Refresh
        </Button>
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
                      {crop.crop_name || `${crop.crop_type} Field`}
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
                      {crop.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-botanical-muted mt-1">
                    {crop.crop_type} • <strong className="font-mono text-forest">{crop.acres} Acres</strong> •{' '}
                    Lifecycle: <span className="capitalize">{crop.lifecycle_status || 'growing'}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
                <div className="px-3.5 py-2.5 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">Sowing Date</span>
                  <span className="font-mono font-bold text-forest">{formatDate(crop.sowing_date, locale)}</span>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-canvas border border-botanical-line">
                  <span className="text-botanical-muted block">Target Harvest</span>
                  <span className="font-mono font-bold text-forest">
                    {crop.harvest_date ? formatDate(crop.harvest_date, locale) : 'TBD'}
                  </span>
                </div>
              </div>
            </div>

            {crop.stage_progress_percent !== undefined && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-forest">
                  <span>Growth Stage Progress</span>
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

          <Tabs
            tabs={[
              {
                id: 'visits',
                label: 'Agronomy Visits & Scans',
                icon: <ClipboardList className="w-4 h-4" />,
                badge: inspections.length,
              },
              {
                id: 'scanner',
                label: 'AI Leaf Disease Scanner',
                icon: <ScanLine className="w-4 h-4" />,
              },
            ]}
            activeTab={activeTab}
            onChange={(tab) => setActiveTab(tab as 'visits' | 'scanner')}
          />

          {activeTab === 'visits' && (
            <div className="space-y-4">
              {inspections.length === 0 ? (
                <Card className="p-10 text-center space-y-3">
                  <CalendarCheck className="w-11 h-11 text-canopy/40 mx-auto" />
                  <h3 className="font-bold text-forest">No inspections or scans recorded yet</h3>
                  <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                    Upload a leaf or crop photo in the AI Leaf Disease Scanner tab to request an agronomy check.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveTab('scanner')}
                    leftIcon={<ScanLine className="w-4 h-4" />}
                  >
                    Scan Crop Leaf
                  </Button>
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
                              Month {visit.visit_month || 1} Inspection
                            </div>
                            <div className="text-xs text-botanical-muted font-mono mt-0.5">
                              {visitDate ? formatDate(visitDate, locale) : 'Date pending'}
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
                            {visit.status}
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
                            <span className="font-bold text-forest block">Diagnosis:</span>
                            <span className="text-botanical-ink">{visit.diagnosis}</span>
                          </div>
                        )}

                        {visit.recommendation && (
                          <div className="p-3 rounded-xl bg-harvest-50 border border-amberwarm/30 text-xs">
                            <span className="font-bold text-forest block">Recommendation:</span>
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
          )}

          {activeTab === 'scanner' && (
            <Card className="p-6 max-w-2xl space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
                  <Camera className="w-5 h-5 text-canopy" />
                  Submit Leaf / Crop Health Scan
                </h2>
                <p className="text-xs text-botanical-muted">
                  Upload a clear photo of leaves or affected crop sections (JPEG, PNG, or WebP, max 5 MB) for agronomy review.
                </p>
              </div>

              {scanError && (
                <Alert variant="error" onDismiss={() => setScanError(null)}>
                  {scanError}
                </Alert>
              )}
              {scanSuccess && (
                <Alert variant="success" onDismiss={() => setScanSuccess(null)}>
                  {scanSuccess}
                </Alert>
              )}

              <form onSubmit={handleScanSubmit} className="space-y-4">
                <label className="block border-2 border-dashed border-botanical-line rounded-2xl p-6 text-center cursor-pointer hover:border-canopy/60 hover:bg-canvas/50 transition-colors">
                  {scanPreviewUrl ? (
                    <div className="space-y-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={scanPreviewUrl}
                        alt="Selected crop leaf preview"
                        className="max-h-64 mx-auto rounded-xl object-contain border border-botanical-line"
                      />
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-canopy">
                        <Upload className="w-3.5 h-3.5" />
                        Click to choose a different photo ({scanFile?.name})
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2 py-4">
                      <Camera className="w-10 h-10 text-canopy/60 mx-auto" />
                      <div className="text-sm font-bold text-forest">
                        Click to upload leaf or crop photo
                      </div>
                      <div className="text-xs text-botanical-muted">
                        Supports JPEG, PNG, WebP up to 5 MB
                      </div>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>

                <Textarea
                  label="Field Observations / Symptoms (Optional)"
                  placeholder="e.g. Yellowing along leaf edges observed on north side..."
                  rows={3}
                  value={scanNotes}
                  onChange={(e) => setScanNotes(e.target.value)}
                />

                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={scanning}
                    leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    Submit Scan for Review
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}
