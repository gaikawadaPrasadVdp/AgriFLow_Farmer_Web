'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context';
import { farmerService } from '@/services';
import {
  FarmerProfileUpdate,
  BankChangeIn,
  DocumentType,
  PendingBankRequestOut,
  FarmerDocumentView,
} from '@/types';
import {
  Card,
  Button,
  Input,
  Textarea,
  Badge,
  Modal,
  Skeleton,
  Alert,
  PaginationBar,
} from '@/components/ui';
import { formatDateTime, parseApiError, safeArray } from '@/lib/utils';
import {
  UserCheck,
  CreditCard,
  FileCheck,
  Edit,
  Trees,
  RefreshCw,
  Clock,
  ExternalLink,
  Camera,
} from 'lucide-react';

const ALLOWED_DOC_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export default function FarmerProfilePage() {
  const { profile, refreshProfile, updateLocalProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit Profile Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [formData, setFormData] = useState<FarmerProfileUpdate>({});

  // Bank Change Modal State
  const [isBankOpen, setIsBankOpen] = useState(false);
  const [bankSubmitting, setBankSubmitting] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [bankData, setBankData] = useState<BankChangeIn>({
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    upi_id: '',
  });

  // Document Uploading & History
  const [uploadingDoc, setUploadingDoc] = useState<DocumentType | null>(null);
  const [documents, setDocuments] = useState<FarmerDocumentView[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);

  // Bank Requests History
  const [bankRequests, setBankRequests] = useState<PendingBankRequestOut[]>([]);
  const [bankReqLoading, setBankReqLoading] = useState(false);
  const [bankReqPage, setBankReqPage] = useState(1);
  const [bankReqPageSize, setBankReqPageSize] = useState(5);
  const [bankReqTotal, setBankReqTotal] = useState(0);
  const [bankReqTotalPages, setBankReqTotalPages] = useState(1);

  const loadDocuments = useCallback(async () => {
    setDocsLoading(true);
    try {
      const res = await farmerService.getDocuments();
      if (res.data) {
        setDocuments(safeArray(res.data));
      }
    } catch {
      // ignore initial fail if alert already shown elsewhere
    } finally {
      setDocsLoading(false);
    }
  }, []);

  const loadBankRequests = useCallback(async () => {
    setBankReqLoading(true);
    try {
      const res = await farmerService.getBankRequests(bankReqPage, bankReqPageSize);
      setBankRequests(safeArray(res.data));
      setBankReqTotal(res.pagination?.total || 0);
      setBankReqTotalPages(res.pagination?.total_pages || 1);
    } catch {
      // ignore initial fail
    } finally {
      setBankReqLoading(false);
    }
  }, [bankReqPage, bankReqPageSize]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    loadBankRequests();
  }, [loadBankRequests]);

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        email: profile.email,
        farm_name: profile.farm_name,
        address: profile.address,
        village: profile.village,
        district: profile.district,
        state: profile.state,
        crop_address: profile.crop_address,
        acres_of_land: profile.acres_of_land,
        soil_type: profile.soil_type,
        irrigation_type: profile.irrigation_type,
        primary_crop: profile.primary_crop,
        secondary_crop: profile.secondary_crop,
      });
    }
  }, [profile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    setError(null);

    const trimmedName = (formData.name || '').trim();
    if (trimmedName.length < 2) {
      setEditError('Full name must be at least 2 characters.');
      return;
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setEditError('Please enter a valid email address.');
      return;
    }
    const acresVal =
      formData.acres_of_land !== null && formData.acres_of_land !== undefined
        ? Number(formData.acres_of_land)
        : undefined;
    if (acresVal !== undefined && (!Number.isFinite(acresVal) || acresVal < 0 || acresVal > 100000)) {
      setEditError('Total land acres must be between 0 and 100,000.');
      return;
    }

    setUpdatingProfile(true);
    try {
      const nextEmail = formData.email?.trim() || null;
      const prevEmail = profile?.email?.trim() || null;
      const payload: FarmerProfileUpdate = {
        ...formData,
        name: trimmedName,
        acres_of_land: acresVal,
      };
      if (nextEmail === prevEmail) {
        delete payload.email;
      } else {
        payload.email = nextEmail;
      }

      const res = await farmerService.updateProfile(payload);
      if (res.data) {
        updateLocalProfile(res.data);
        setSuccessMsg('Farmer profile updated successfully!');
        setIsEditOpen(false);
      }
    } catch (err: unknown) {
      setEditError(parseApiError(err));
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleBankRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankError(null);
    setError(null);

    const bankName = bankData.bank_name.trim();
    const acct = bankData.account_number.trim();
    const ifsc = bankData.ifsc_code.trim().toUpperCase();
    const upi = bankData.upi_id?.trim() || undefined;

    if (bankName.length < 2) {
      setBankError('Bank name must be at least 2 characters.');
      return;
    }
    if (!/^\d{9,18}$/.test(acct)) {
      setBankError('Account number must be 9 to 18 digits.');
      return;
    }
    if (confirmAccountNumber && confirmAccountNumber.trim() !== acct) {
      setBankError('Account numbers do not match.');
      return;
    }
    if (!IFSC_REGEX.test(ifsc)) {
      setBankError('IFSC code must match format like SBIN0001234.');
      return;
    }

    setBankSubmitting(true);
    try {
      const res = await farmerService.requestBankChange({
        bank_name: bankName,
        account_number: acct,
        ifsc_code: ifsc,
        upi_id: upi,
      });
      if (res.data) {
        setSuccessMsg('Bank account update request submitted for admin approval!');
        setIsBankOpen(false);
        setBankData({ bank_name: '', account_number: '', ifsc_code: '', upi_id: '' });
        await Promise.all([refreshProfile(), loadBankRequests()]);
      }
    } catch (err: unknown) {
      setBankError(parseApiError(err));
    } finally {
      setBankSubmitting(false);
    }
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>, docType: DocumentType) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    e.target.value = '';
    setError(null);

    const allowed = docType === 'avatar' ? ALLOWED_AVATAR_TYPES : ALLOWED_DOC_TYPES;
    if (!allowed.has(file.type)) {
      setError(
        docType === 'avatar'
          ? 'Profile photo must be a JPEG or PNG image.'
          : 'KYC document must be a JPEG, PNG, or PDF file.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Uploaded file size cannot exceed 10 MB.');
      return;
    }

    setUploadingDoc(docType);
    try {
      const res = await farmerService.uploadDocument(file, docType);
      if (res.data) {
        setSuccessMsg(`Uploaded ${docType} document successfully!`);
        await Promise.all([refreshProfile(), loadDocuments()]);
      }
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setUploadingDoc(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <UserCheck className="w-7 h-7 text-brand-600" />
            Farmer Profile & KYC Information
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage personal details, land records, settlement bank requests, and uploaded KYC documents.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refreshProfile();
              loadDocuments();
              loadBankRequests();
            }}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditError(null);
              setIsEditOpen(true);
            }}
            leftIcon={<Edit className="w-4 h-4" />}
          >
            Edit Profile
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Personal, Land & Histories */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Personal Profile */}
          <Card className="p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="relative">
                  {profile?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatar_url}
                      alt={profile.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 font-bold flex items-center justify-center text-lg">
                      {profile?.name ? profile.name.charAt(0).toUpperCase() : 'F'}
                    </div>
                  )}
                  <label
                    className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center cursor-pointer hover:bg-brand-600 transition-colors shadow"
                    title="Upload profile photo"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="hidden"
                      onChange={(e) => handleUploadDoc(e, 'avatar')}
                    />
                  </label>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{profile?.name || 'Farmer Name'}</h3>
                  <p className="text-xs text-slate-500">
                    Phone: {profile?.phone || '—'} {profile?.email && `• ${profile.email}`}
                  </p>
                </div>
              </div>
              <Badge variant={profile?.status === 'active' ? 'success' : 'warning'} size="sm">
                {profile?.status || 'active'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Farm / Holding Name:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block">
                  {profile?.farm_name || 'Not specified'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Village & District:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block">
                  {profile?.village ? `${profile.village}, ` : ''}
                  {profile?.district || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">State / Region:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block">
                  {profile?.state || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Residential Address:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block truncate">
                  {profile?.address || '—'}
                </span>
              </div>
            </div>
          </Card>

          {/* Card 2: Agricultural Details */}
          <Card className="p-6 space-y-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Trees className="w-5 h-5 text-brand-600" />
              <h3 className="text-base font-bold text-slate-900">Agricultural Land & Crops</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Total Land Size:</span>
                <span className="font-black text-base text-slate-900 mt-0.5 block">
                  {profile?.acres_of_land ?? 0} Acres
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Soil Type:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block">
                  {profile?.soil_type || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Irrigation Source:</span>
                <span className="font-bold text-sm text-slate-900 mt-0.5 block">
                  {profile?.irrigation_type || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Primary Crop:</span>
                <span className="font-bold text-sm text-brand-700 mt-0.5 block">
                  {profile?.primary_crop || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-slate-400 block font-medium">Secondary Crop:</span>
                <span className="font-bold text-sm text-harvest-700 mt-0.5 block">
                  {profile?.secondary_crop || '—'}
                </span>
              </div>
            </div>
          </Card>

          {/* Card 3: Bank Change Requests History */}
          <Card className="overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-brand-600" />
                <h3 className="text-base font-bold text-slate-900">Bank Change Request History</h3>
              </div>
              <Badge variant="neutral" size="sm">{bankReqTotal} total</Badge>
            </div>

            {bankReqLoading && bankRequests.length === 0 ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : bankRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No bank change requests submitted yet.
              </div>
            ) : (
              <div>
                <div className="divide-y divide-slate-100">
                  {bankRequests.map((req) => (
                    <div key={req.request_id} className="p-4 px-6 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="font-bold text-slate-900">
                          {req.bank_name || 'Bank'} • {req.masked_account_number || '••••'}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          IFSC: {req.ifsc_code || '—'} • Requested {formatDateTime(req.requested_at)}
                        </div>
                        {req.admin_notes && (
                          <div className="text-slate-600 mt-1 italic">Review Note: {req.admin_notes}</div>
                        )}
                      </div>
                      <Badge
                        variant={
                          req.status === 'approved'
                            ? 'success'
                            : req.status === 'rejected'
                            ? 'error'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {req.status}
                      </Badge>
                    </div>
                  ))}
                </div>
                <PaginationBar
                  page={bankReqPage}
                  pageSize={bankReqPageSize}
                  total={bankReqTotal}
                  totalPages={bankReqTotalPages}
                  onPageChange={setBankReqPage}
                  onPageSizeChange={(sz) => {
                    setBankReqPageSize(sz);
                    setBankReqPage(1);
                  }}
                  pageSizeOptions={[5, 10, 20]}
                  isFetching={bankReqLoading}
                />
              </div>
            )}
          </Card>
        </div>

        {/* Right Column (4 cols): Bank Account & Documents */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card 3: Bank Details */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">Settlement Bank Account</h3>
              </div>
              <Badge
                variant={
                  profile?.bank_status === 'approved' || profile?.bank_status === 'verified'
                    ? 'success'
                    : profile?.bank_status === 'rejected'
                    ? 'error'
                    : 'warning'
                }
                size="sm"
              >
                {profile?.bank_status || 'pending'}
              </Badge>
            </div>

            {profile?.pending_bank_request && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-0.5">
                <div className="font-bold capitalize">
                  Latest Bank Request: {profile.pending_bank_request.status}
                </div>
                <div>
                  {profile.pending_bank_request.bank_name} ({profile.pending_bank_request.masked_account_number})
                </div>
                {profile.pending_bank_request.admin_notes && (
                  <div className="text-amber-800">Note: {profile.pending_bank_request.admin_notes}</div>
                )}
              </div>
            )}

            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-slate-400 block">Bank Name:</span>
                <span className="font-bold text-slate-900">{profile?.bank_name || 'Not added yet'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Account Number:</span>
                <span className="font-mono font-bold text-slate-900">
                  {profile?.bank_account_number || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">IFSC Code:</span>
                <span className="font-mono font-bold text-slate-900">{profile?.bank_ifsc || '—'}</span>
              </div>
              {profile?.upi_id && (
                <div>
                  <span className="text-slate-400 block">UPI ID:</span>
                  <span className="font-mono text-slate-800">{profile.upi_id}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  setBankError(null);
                  setIsBankOpen(true);
                }}
              >
                Request Bank Account Change
              </Button>
            </div>
          </Card>

          {/* Card 4: KYC Documents */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-sm">KYC Documents Upload</h3>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  { type: 'aadhaar' as DocumentType, label: 'Aadhaar Card', url: profile?.aadhaar_url },
                  { type: 'passbook' as DocumentType, label: 'Bank Passbook', url: profile?.passbook_url },
                  { type: 'land' as DocumentType, label: 'Land Ownership (Pattadar)', url: profile?.land_proof_url },
                ]
              ).map((item) => (
                <div key={item.type} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block">{item.label}</span>
                    <span className="text-[11px] text-slate-500">
                      {item.url ? 'Document on file' : 'Not uploaded'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-brand-700 hover:bg-brand-50"
                        title={`View ${item.label}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <label className="cursor-pointer">
                      <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        {uploadingDoc === item.type ? 'Uploading...' : 'Upload'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,.pdf"
                        className="hidden"
                        disabled={uploadingDoc === item.type}
                        onChange={(e) => handleUploadDoc(e, item.type)}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {/* Uploaded Document Audit Trail */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Uploaded File History ({documents.length})
              </div>
              {docsLoading ? (
                <Skeleton className="h-12 w-full" />
              ) : documents.length === 0 ? (
                <p className="text-[11px] text-slate-400">No KYC document records uploaded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {documents.map((d) => (
                    <div key={d.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-[11px]">
                      <div>
                        <span className="font-bold text-slate-800 uppercase">{d.document_type}</span>
                        <span className="block text-slate-400">
                          {Math.max(1, Math.round(d.size_bytes / 1024))} KB • {formatDateTime(d.created_at)}
                        </span>
                      </div>
                      {d.url && (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-700 font-semibold hover:underline flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Farmer Profile"
        description="Update your personal and agricultural holding details."
      >
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          {editError && (
            <Alert variant="error" onDismiss={() => setEditError(null)}>
              {editError}
            </Alert>
          )}

          <Input
            label="Full Name"
            required
            minLength={2}
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email Address"
              type="email"
              value={formData.email || ''}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <Input
              label="Farm / Holding Name"
              value={formData.farm_name || ''}
              onChange={(e) => setFormData({ ...formData, farm_name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Village"
              value={formData.village || ''}
              onChange={(e) => setFormData({ ...formData, village: e.target.value })}
            />
            <Input
              label="District"
              value={formData.district || ''}
              onChange={(e) => setFormData({ ...formData, district: e.target.value })}
            />
            <Input
              label="State"
              value={formData.state || ''}
              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Total Land (Acres)"
              type="number"
              step="0.1"
              min="0"
              max="100000"
              value={formData.acres_of_land ?? ''}
              onChange={(e) => setFormData({ ...formData, acres_of_land: Number(e.target.value) })}
            />
            <Input
              label="Soil Type"
              placeholder="e.g. Black Cotton Soil"
              value={formData.soil_type || ''}
              onChange={(e) => setFormData({ ...formData, soil_type: e.target.value })}
            />
            <Input
              label="Irrigation Type"
              placeholder="e.g. Drip / Borewell"
              value={formData.irrigation_type || ''}
              onChange={(e) => setFormData({ ...formData, irrigation_type: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Primary Crop"
              placeholder="e.g. Cotton"
              value={formData.primary_crop || ''}
              onChange={(e) => setFormData({ ...formData, primary_crop: e.target.value })}
            />
            <Input
              label="Secondary Crop"
              placeholder="e.g. Maize"
              value={formData.secondary_crop || ''}
              onChange={(e) => setFormData({ ...formData, secondary_crop: e.target.value })}
            />
          </div>

          <Textarea
            label="Residential Address"
            rows={2}
            value={formData.address || ''}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" size="md" onClick={() => setIsEditOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" isLoading={updatingProfile}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bank Request Modal */}
      <Modal
        isOpen={isBankOpen}
        onClose={() => setIsBankOpen(false)}
        title="Request Bank Account Update"
        description="Provide verified account information for direct grain sale electronic payouts."
      >
        <form onSubmit={handleBankRequest} className="space-y-4">
          {bankError && (
            <Alert variant="error" onDismiss={() => setBankError(null)}>
              {bankError}
            </Alert>
          )}

          <Input
            label="Bank Name"
            placeholder="e.g. State Bank of India"
            required
            minLength={2}
            value={bankData.bank_name}
            onChange={(e) => setBankData({ ...bankData, bank_name: e.target.value })}
          />

          <Input
            label="Account Number"
            placeholder="Enter 9-18 digit account number"
            required
            pattern="\d{9,18}"
            value={bankData.account_number}
            onChange={(e) => setBankData({ ...bankData, account_number: e.target.value.replace(/\D/g, '') })}
          />

          <Input
            label="Confirm Account Number"
            placeholder="Re-enter account number to verify"
            pattern="\d{9,18}"
            value={confirmAccountNumber}
            onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ''))}
          />

          <Input
            label="IFSC Code"
            placeholder="e.g. SBIN0001234"
            required
            maxLength={11}
            value={bankData.ifsc_code}
            onChange={(e) => setBankData({ ...bankData, ifsc_code: e.target.value.toUpperCase() })}
          />

          <Input
            label="UPI ID (Optional)"
            placeholder="e.g. farmer@upi"
            value={bankData.upi_id || ''}
            onChange={(e) => setBankData({ ...bankData, upi_id: e.target.value })}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" size="md" onClick={() => setIsBankOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" isLoading={bankSubmitting}>
              Submit Bank Update Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
