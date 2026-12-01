'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { cropService } from '@/services';
import { CropOut, VisitOut, ScanOut, CropStage } from '@/types';
import { Card, Button, Badge, Skeleton, Alert, Tabs, Textarea } from '@/components/ui';
import { formatDate, parseApiError } from '@/lib/utils';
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

  const [crop, setCrop] = useState<CropOut | null>(null);
  const [inspections, setInspections] = useState<VisitOut[]>([]);
  const [visits, setVisits] = useState<VisitOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'scanner' | 'inspections' | 'visits'>('scanner');

  // Scan State
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanNotes, setScanNotes] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanOut | null>(null);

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
    setError(null);
    try {
      const res = await cropService.scanCrop(cropId, scanFile, scanNotes);
      if (res.data) {
        setScanResult(res.data);
        setSuccessMsg('Leaf scan submitted for crop health analysis!');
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
              Back to Crops
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {crop?.crop_name || `${crop?.crop_type || 'Crop'} Field`}
            </h1>
            <p className="text-xs text-slate-500">
              Crop ID: {cropId.slice(0, 8)}... • Sri Siva Sai Seeds Crop Health Monitoring
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCropData}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveTab('scanner')}
            leftIcon={<ScanLine className="w-4 h-4" />}
            className="font-bold shadow-md shadow-brand-600/20"
          >
            Crop Health Scanner
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {loading ? (
        <Card className="p-8 space-y-6">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </Card>
      ) : crop ? (
        <div className="space-y-6">
          {/* Growth Stage Tracker Card */}
          <Card className="p-6 sm:p-8 bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-brand-400">
                  Lifecycle Progress ({crop.stage_progress_percent ?? 0}%)
                </span>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  Current Stage: {crop.status}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={crop.is_deleted ? 'neutral' : 'success'} size="md">
                  {crop.is_deleted ? 'Closed Record' : `${crop.lifecycle_status || 'growing'}`}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 bg-slate-700/70 px-2.5 py-1 rounded-full">
                  <Lock className="w-3 h-3" /> Permanent Record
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
                          ? 'bg-brand-500 text-white ring-4 ring-brand-500/30 shadow-lg'
                          : isPassed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {isPassed ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" /> : i + 1}
                    </div>
                    <div className="text-[11px] sm:text-xs font-bold tracking-tight text-slate-200">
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
              <span className="text-xs text-slate-400 block">Cultivated Land</span>
              <span className="text-lg font-bold text-slate-900">{crop.acres} Acres</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-slate-400 block">Sowing Date</span>
              <span className="text-lg font-bold text-slate-900">{formatDate(crop.sowing_date)}</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-slate-400 block">Expected Harvest</span>
              <span className="text-lg font-bold text-slate-900">{formatDate(crop.harvest_date)}</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-slate-400 block">Field Notes</span>
              <span className="text-sm font-medium text-slate-800 truncate block">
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

                  <div className="border-2 border-dashed border-slate-300 rounded-3xl p-8 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors">
                    {scanPreview ? (
                      <div className="space-y-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={scanPreview}
                          alt="Crop Scan Preview"
                          className="max-h-64 mx-auto rounded-2xl object-cover border border-slate-200 shadow-sm"
                        />
                        <div className="max-w-md mx-auto text-left">
                          <Textarea
                            label="Symptoms / Farmer Notes (Optional)"
                            placeholder="Describe yellowing, spots, or pest activity..."
                            rows={2}
                            value={scanNotes}
                            onChange={(e) => setScanNotes(e.target.value)}
                          />
                        </div>
                        <div className="flex justify-center gap-3">
                          <label className="cursor-pointer">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100">
                              <Camera className="w-4 h-4" /> Choose Another
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              className="hidden"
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
                            Upload Crop Scan
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer block space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center mx-auto">
                          <Camera className="w-7 h-7" />
                        </div>
                        <div>
                          <span className="text-sm font-bold text-slate-800">
                            Click to choose a leaf photo
                          </span>
                          <p className="text-xs text-slate-400 mt-0.5">JPEG or PNG up to 10MB</p>
                        </div>
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          className="hidden"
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
                        className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              Month {insp.visit_month} Inspection
                            </span>
                            <Badge variant={insp.status === 'completed' ? 'success' : 'warning'} size="sm">
                              {insp.status}
                            </Badge>
                          </div>
                          <span className="text-xs text-slate-500">
                            {formatDate(insp.visit_date || insp.scheduled_date)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 block">Diagnosis:</span>
                            <span className="font-semibold text-slate-800">{insp.diagnosis || '—'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Report Summary:</span>
                            <span className="font-semibold text-slate-800">{insp.report || insp.notes || '—'}</span>
                          </div>
                        </div>

                        {insp.recommendation && (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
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
          <Trees className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-slate-600 font-semibold">Crop record not found.</p>
          <Link href="/crops">
            <Button variant="primary" size="sm">Return to My Crops</Button>
          </Link>
        </Card>
      )}
    </div>
  );
}
