'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useLocale, useToast } from '@/context';
import { cropService } from '@/services';
import { CropOut, VisitOut, ScanOut, CropStage } from '@/types';
import { Card, Button, Badge, Skeleton, Alert, Tabs, Textarea, Modal, Input, Select } from '@/components/ui';
import { formatDate, parseApiError } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import {
  Trees,
  ScanLine,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Camera,
  Activity,
  User,
  ShieldCheck,
  Lock,
  RefreshCw,
  Pencil,
  Archive,
} from 'lucide-react';

const ALLOWED_SCAN_TYPES = new Set(['image/jpeg', 'image/png']);
const MAX_SCAN_BYTES = 10 * 1024 * 1024;

export default function CropDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const cropId = resolvedParams.id;

  const { showToast } = useToast();
  const { t, tStatus, tCrop, locale } = useLocale();
  const [crop, setCrop] = useState<CropOut | null>(null);
  const [inspections, setInspections] = useState<VisitOut[]>([]);
  const [visits, setVisits] = useState<VisitOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && !crop, 300);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'scanner' | 'inspections' | 'visits'>('scanner');
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Scan State
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanNotes, setScanNotes] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStageText, setScanStageText] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanOut | null>(null);

  // Edit / Close State
  const [editOpen, setEditOpen] = useState(false);
  const [editStage, setEditStage] = useState<CropStage>('Sowing');
  const [editHarvestDate, setEditHarvestDate] = useState('');
  const [editComment, setEditComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeReason, setCloseReason] = useState('Harvest completed');
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'scanner' || tab === 'inspections' || tab === 'visits') {
        setActiveTab(tab);
      }
    }
  }, []);

  const fetchCropData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cropMatch, inspRes, visitRes] = await Promise.allSettled([
        cropService.getCropById(cropId),
        cropService.getInspections(cropId),
        cropService.getVisits(cropId),
      ]);

      if (cropMatch.status === 'fulfilled') {
        setCrop(cropMatch.value);
      }
      if (inspRes.status === 'fulfilled' && inspRes.value.data) {
        setInspections(inspRes.value.data);
      }
      if (visitRes.status === 'fulfilled' && visitRes.value.data) {
        setVisits(visitRes.value.data);
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to load crop details.');
    } finally {
      setLoading(false);
    }
  }, [cropId]);

  useEffect(() => {
    fetchCropData();
  }, [fetchCropData]);

  useEffect(() => {
    return () => {
      if (scanPreview) URL.revokeObjectURL(scanPreview);
    };
  }, [scanPreview]);

  const handleScanFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!ALLOWED_SCAN_TYPES.has(file.type)) {
        setError('Please upload a JPG or PNG leaf image.');
        return;
      }
      if (file.size > MAX_SCAN_BYTES) {
        setError('Leaf scan image must be under 10 MB.');
        return;
      }
      setScanFile(file);
      setScanPreview(URL.createObjectURL(file));
      setScanResult(null);
    }
  };

  const handleRunScan = async () => {
    if (!scanFile) return;
    setIsScanning(true);
    setScanStageText('Uploading leaf photo…');
    setError(null);
    const stageTimer = window.setTimeout(() => {
      setScanStageText('Submitting to agronomist review queue…');
    }, 900);
    try {
      const res = await cropService.scanCrop(cropId, scanFile, scanNotes);
      if (res.data) {
        setScanResult(res.data);
        const msg = 'Leaf scan submitted for crop health analysis!';
        setSuccessMsg(msg);
        showToast({ title: 'Scan Uploaded', message: msg, variant: 'success' });
        setScanNotes('');
        // Refresh inspection logs to reflect the submitted scan visit
        const [inspRes, visitRes] = await Promise.allSettled([
          cropService.getInspections(cropId),
          cropService.getVisits(cropId),
        ]);
        if (inspRes.status === 'fulfilled' && inspRes.value.data) setInspections(inspRes.value.data);
        if (visitRes.status === 'fulfilled' && visitRes.value.data) setVisits(visitRes.value.data);
      }
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      window.clearTimeout(stageTimer);
      setScanStageText(null);
      setIsScanning(false);
    }
  };

  const stages: CropStage[] = ['Sowing', 'Growing', 'Maturity', 'Harvest'];
  const currentStageIdx = stages.indexOf(crop?.status as CropStage);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/crops">
            <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              {t('backToCrops')}
            </Button>
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
              {crop?.crop_name || tCrop(crop?.crop_type) || t('cropDetailsTitle')}
            </h1>
            <p className="text-xs text-botanical-muted">
              <span className="font-mono">{cropId.slice(0, 8)}</span> • {t('brandName')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCropData}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t('refresh')}
          </Button>
          {crop && !crop.is_deleted && (
            <>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Pencil className="w-4 h-4" />}
                onClick={() => {
                  setEditStage((crop.status as CropStage) || 'Sowing');
                  setEditHarvestDate(crop.harvest_date || '');
                  setEditComment(crop.farmer_comment || '');
                  setEditOpen(true);
                }}
              >
                {t('editCropStage')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50"
                leftIcon={<Archive className="w-4 h-4" />}
                onClick={() => setCloseOpen(true)}
              >
                {t('closeCrop')}
              </Button>
            </>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveTab('scanner')}
            leftIcon={<ScanLine className="w-4 h-4" />}
            className="font-bold"
          >
            Crop Health Scanner
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {showSkeleton ? (
        <Card className="p-8 space-y-6">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </Card>
      ) : crop ? (
        <div className="space-y-6">
          {/* Growth Stage Tracker Card */}
          <Card className="p-6 sm:p-8 bg-gradient-to-br from-[#1B4D3E] via-[#15302A] to-[#12382D] text-white shadow-xl border-canopy/30">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-canopy-light">
                  Lifecycle Progress ({crop.stage_progress_percent ?? 0}%)
                </span>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  Current Stage: {crop.status}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={crop.is_deleted ? 'neutral' : 'success'} size="md">
                  {crop.is_deleted ? 'Closed Record' : `${crop.lifecycle_status || 'growing'}`}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] text-meadow bg-forest-soft px-2.5 py-1 rounded-full border border-canopy/30">
                  <Lock className="w-3 h-3" aria-hidden="true" /> Permanent Record
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-4 relative pt-2">
              {stages.map((stg, i) => {
                const isPassed = currentStageIdx >= 0 && i <= currentStageIdx;
                const isCurrent = i === currentStageIdx;
                return (
                  <div key={stg} className="text-center space-y-2">
                    <div
                      className={`w-8 h-8 sm:w-10 sm:h-10 mx-auto rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all ${
                        isCurrent
                          ? 'bg-amberwarm text-forest ring-4 ring-amberwarm/30 shadow-lg'
                          : isPassed
                          ? 'bg-canopy text-white'
                          : 'bg-forest-soft text-meadow/60'
                      }`}
                    >
                      {isPassed ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" /> : i + 1}
                    </div>
                    <div className="text-[11px] sm:text-xs font-bold tracking-tight text-meadow">
                      {stg}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Quick Details Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="p-4">
              <span className="text-xs text-botanical-muted block">Cultivated Land</span>
              <span className="font-mono text-lg font-bold tabular-nums text-forest">{crop.acres} Acres</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-botanical-muted block">Sowing Date</span>
              <span className="font-mono text-lg font-bold text-forest">{formatDate(crop.sowing_date)}</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-botanical-muted block">Expected Harvest</span>
              <span className="font-mono text-lg font-bold text-forest">{formatDate(crop.harvest_date)}</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-botanical-muted block">Field Notes</span>
              <span className="text-sm font-medium text-botanical-ink truncate block">
                {crop.notes || crop.farmer_comment || 'No notes'}
              </span>
            </Card>
          </div>

          {/* Deep Tabs */}
          <Card className="p-6">
            <Tabs
              tabs={[
                { id: 'scanner', label: 'Crop Health Photo Scan', icon: <ScanLine className="w-4 h-4" /> },
                {
                  id: 'inspections',
                  label: 'Inspection Logs',
                  icon: <Activity className="w-4 h-4" />,
                  badge: inspections.length,
                },
                {
                  id: 'visits',
                  label: 'Agronomist Visits',
                  icon: <User className="w-4 h-4" />,
                  badge: visits.length,
                },
              ]}
              activeTab={activeTab}
              onChange={(t) => setActiveTab(t as typeof activeTab)}
            />

            {/* TAB 1: Scanner */}
            {activeTab === 'scanner' && (
              <div className="pt-6 space-y-6 animate-fadeIn">
                <div className="max-w-2xl mx-auto space-y-6">
                  <div className="text-center space-y-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      Submit Plant Photo for Agronomist Diagnosis
                    </h3>
                    <p className="text-xs text-slate-500">
                      Upload a clear JPEG or PNG close-up photo of the leaf or stem for rapid review by field specialists.
                    </p>
                  </div>

                  <div className="border-2 border-dashed border-botanical-line rounded-3xl p-8 text-center bg-canvas/50 hover:bg-canvas transition-colors">
                    {scanPreview ? (
                      <div className="space-y-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={scanPreview}
                          alt="Crop Scan Preview"
                          className="max-h-64 mx-auto rounded-2xl object-cover border border-botanical-line shadow-sm"
                        />
                        <div className="max-w-md mx-auto text-left">
                          <Textarea
                            label="Symptoms / Farmer Notes (Optional)"
                            placeholder="Describe yellowing, spots, or pest activity…"
                            rows={2}
                            value={scanNotes}
                            onChange={(e) => setScanNotes(e.target.value)}
                          />
                        </div>
                        {scanStageText && (
                          <p className="text-xs font-semibold text-canopy-deep animate-pulse" aria-live="polite">
                            {scanStageText}
                          </p>
                        )}
                        <div className="flex justify-center gap-3">
                          <label className="cursor-pointer focus-within:ring-2 focus-within:ring-canopy rounded-xl">
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-botanical-line bg-white text-xs font-semibold text-forest hover:bg-meadow/50">
                              <Camera className="w-4 h-4" aria-hidden="true" /> Choose Another
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              className="sr-only"
                              onChange={handleScanFileChange}
                            />
                          </label>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={handleRunScan}
                            isLoading={isScanning}
                            disabled={!!crop.is_deleted}
                            leftIcon={<Sparkles className="w-4 h-4" />}
                          >
                            {isScanning ? 'Submitting…' : 'Upload Crop Scan'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer block space-y-3 focus-within:ring-2 focus-within:ring-canopy rounded-2xl p-2">
                        <div className="w-14 h-14 rounded-2xl bg-meadow text-canopy-deep flex items-center justify-center mx-auto">
                          <Camera className="w-7 h-7" aria-hidden="true" />
                        </div>
                        <div>
                          <span className="text-sm font-bold text-forest">
                            Click to choose a leaf photo
                          </span>
                          <p className="text-xs text-botanical-muted mt-0.5">JPEG or PNG up to 10 MB</p>
                        </div>
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          className="sr-only"
                          onChange={handleScanFileChange}
                        />
                      </label>
                    )}
                  </div>

                  {scanResult?.inspection && (
                    <Card className="p-6 bg-gradient-to-br from-emerald-50 to-teal-50/50 border-emerald-200 space-y-4 animate-scaleUp">
                      <div className="flex items-center justify-between border-b border-emerald-200/80 pb-3">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-emerald-600" />
                          <h4 className="font-bold text-emerald-950">Scan Submitted & Recorded</h4>
                        </div>
                        <Badge variant="info" size="sm">
                          {scanResult.inspection.status}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="p-3 rounded-xl bg-white/80 border border-emerald-100">
                          <span className="text-slate-400 block font-medium">Initial Diagnosis:</span>
                          <span className="font-bold text-sm text-slate-900">
                            {scanResult.inspection.diagnosis || 'Pending specialist review'}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/80 border border-emerald-100">
                          <span className="text-slate-400 block font-medium">Recommendation:</span>
                          <span className="font-semibold text-sm text-emerald-800">
                            {scanResult.inspection.recommendation || 'Our agronomist will update recommendations shortly.'}
                          </span>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Inspections */}
            {activeTab === 'inspections' && (
              <div className="pt-6 space-y-4 animate-fadeIn">
                {inspections.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <Activity className="w-10 h-10 text-slate-300 mx-auto" />
                    <h4 className="font-bold text-slate-800 text-sm">No Inspection Logs Yet</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Field inspections and crop photo scans appear here with diagnoses and recommendations.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {inspections.map((insp) => (
                      <div
                        key={insp.id}
                        className="p-5 rounded-2xl bg-canvas/60 border border-botanical-line space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-forest">
                              {insp.image_url ? 'Leaf Photo Scan' : `Month ${insp.visit_month} Inspection`}
                            </span>
                            <Badge variant={insp.status === 'completed' ? 'success' : 'warning'} size="sm">
                              {insp.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <span className="text-xs font-mono text-botanical-muted">
                            {formatDate(insp.visit_date || insp.scheduled_date)}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4">
                          {insp.image_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewImageUrl(insp.image_url || null)}
                              className="shrink-0 rounded-xl overflow-hidden border border-botanical-line hover:ring-2 hover:ring-canopy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
                              aria-label="Preview uploaded crop scan image"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={insp.image_url}
                                alt="Submitted crop scan"
                                className="w-24 h-24 object-cover"
                              />
                            </button>
                          )}
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-botanical-muted block">Diagnosis:</span>
                              <span className="font-semibold text-forest">{insp.diagnosis || 'Pending specialist review'}</span>
                            </div>
                            <div>
                              <span className="text-botanical-muted block">Report Summary:</span>
                              <span className="font-semibold text-forest">{insp.report || insp.notes || '—'}</span>
                            </div>
                          </div>
                        </div>

                        {insp.recommendation && (
                          <div className="p-3 rounded-xl bg-white border border-botanical-line text-xs text-botanical-ink">
                            <strong>Advisory:</strong> {insp.recommendation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Farm Visits */}
            {activeTab === 'visits' && (
              <div className="pt-6 space-y-4 animate-fadeIn">
                {visits.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <User className="w-10 h-10 text-slate-300 mx-auto" />
                    <h4 className="font-bold text-slate-800 text-sm">No Scheduled Visits</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Field staff visits generated upon crop registration will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visits.map((v) => (
                      <div
                        key={v.id}
                        className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-slate-900">
                            Month {v.visit_month} Field Visit
                          </div>
                          <div className="text-xs text-slate-500">
                            Scheduled: {formatDate(v.scheduled_date)}
                            {v.visit_date && ` • Visit Date: ${formatDate(v.visit_date)}`}
                          </div>
                          {v.recommendation && (
                            <p className="text-xs text-brand-700 font-medium">{v.recommendation}</p>
                          )}
                        </div>
                        <Badge
                          variant={v.status === 'completed' ? 'success' : 'warning'}
                          size="sm"
                        >
                          {v.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <Card className="p-12 text-center space-y-3">
          <Trees className="w-10 h-10 text-botanical-faint mx-auto" />
          <p className="text-forest font-semibold">Crop record not found.</p>
          <Link href="/crops">
            <Button variant="primary" size="sm">Return to My Crops</Button>
          </Link>
        </Card>
      )}

      {previewImageUrl && (
        <Modal
          isOpen={!!previewImageUrl}
          onClose={() => setPreviewImageUrl(null)}
          title="Submitted Crop Scan Photo"
          maxWidth="2xl"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImageUrl}
            alt="Full size crop scan"
            className="w-full max-h-[65vh] object-contain rounded-xl bg-canvas"
          />
        </Modal>
      )}

      {editOpen && crop && (
        <Modal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          closeOnBackdrop={false}
          title="Update Crop Stage & Harvest Date"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingEdit(true);
              setError(null);
              try {
                const res = await cropService.updateCrop(crop.id, {
                  status: editStage,
                  harvest_date: editHarvestDate || null,
                  farmer_comment: editComment.trim() || null,
                });
                if (res.data) {
                  setCrop(res.data);
                  const msg = 'Crop lifecycle and harvest details updated.';
                  setSuccessMsg(msg);
                  showToast({ title: 'Crop Updated', message: msg, variant: 'success' });
                  setEditOpen(false);
                }
              } catch (err: unknown) {
                setError(parseApiError(err));
              } finally {
                setSavingEdit(false);
              }
            }}
            className="space-y-4"
          >
            <Select
              label="Growth Stage"
              value={editStage}
              onChange={(e) => setEditStage(e.target.value as CropStage)}
            >
              <option value="Sowing">Sowing</option>
              <option value="Growing">Growing</option>
              <option value="Maturity">Maturity</option>
              <option value="Harvest">Harvest Ready</option>
            </Select>
            <Input
              label="Expected / Actual Harvest Date"
              type="date"
              min={crop.sowing_date || undefined}
              value={editHarvestDate}
              onChange={(e) => setEditHarvestDate(e.target.value)}
            />
            <Textarea
              label="Farmer Observation / Comment"
              rows={2}
              value={editComment}
              onChange={(e) => setEditComment(e.target.value)}
            />
            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" isLoading={savingEdit}>
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {closeOpen && crop && (
        <Modal
          isOpen={closeOpen}
          onClose={() => setCloseOpen(false)}
          closeOnBackdrop={false}
          title="Close & Archive Crop Record"
          description="Archived crops are moved out of active fields while preserving all agronomy visits and scans."
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setClosing(true);
              setError(null);
              try {
                await cropService.deleteCrop(crop.id, closeReason);
                const msg = 'Crop archived safely.';
                setSuccessMsg(msg);
                showToast({ title: 'Crop Closed', message: msg, variant: 'info' });
                setCloseOpen(false);
                await fetchCropData();
              } catch (err: unknown) {
                setError(parseApiError(err));
              } finally {
                setClosing(false);
              }
            }}
            className="space-y-4"
          >
            <Textarea
              label="Closure Reason"
              required
              minLength={3}
              rows={2}
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
            />
            <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
              <Button type="button" variant="outline" size="md" onClick={() => setCloseOpen(false)}>
                Keep Active
              </Button>
              <Button type="submit" variant="danger" size="md" isLoading={closing}>
                Confirm Archive
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
