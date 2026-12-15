'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth, useLocale, useToast } from '@/context';
import { cropService, farmerService } from '@/services';
import {
  FarmerProfileUpdate,
  BankChangeIn,
  DocumentType,
  PendingBankRequestOut,
  FarmerDocumentView,
  CropOut,
} from '@/types';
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
import { formatDateTime, normalizeIndianPhone, parseApiError, safeArray } from '@/lib/utils';
import { validateTotalLandUpdate } from '@/lib/landValidation';
import {
  validateAgriculturalCropMessage,
  validateFullNameMessage,
  validateIndianMobileMessage,
  validateOptionalFullAddressMessage,
  validateOptionalLocationMessage,
  validateUploadFile,
} from '@/lib/validations';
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
  Upload,
} from 'lucide-react';

const SOIL_TYPE_OPTIONS = [
  'Black Cotton Soil',
  'Red Soil',
  'Alluvial Soil',
  'Laterite Soil',
  'Sandy Loam',
];
const IRRIGATION_TYPE_OPTIONS = [
  'Drip Irrigation',
  'Sprinkler',
  'Rainfed',
  'Canal',
  'Borewell',
];

function normalizeDropdownOption(
  raw: string | null | undefined,
  options: string[]
): string | null | undefined {
  const val = raw?.trim();
  if (!val) return val;
  const lower = val.toLowerCase();
  const exact = options.find((opt) => opt.toLowerCase() === lower);
  if (exact) return exact;
  const prefixMatch = options.find(
    (opt) => opt.toLowerCase().startsWith(lower) || lower.startsWith(opt.toLowerCase().split(' ')[0])
  );
  return prefixMatch || val;
}
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/;

export default function FarmerProfilePage() {
  const { profile, refreshProfile, updateLocalProfile } = useAuth();
  const { showToast } = useToast();
  const { t, tStatus, tCrop, locale } = useLocale();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState<{ label: string; url: string; contentType?: string } | null>(null);
  const [crops, setCrops] = useState<CropOut[]>([]);

  // Pending Upload Confirmation Preview Modal (matches account_screen.dart confirmation dialog)
  const [pendingUpload, setPendingUpload] = useState<{
    file: File;
    docType: DocumentType;
    previewUrl: string | null;
  } | null>(null);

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
    account_holder_name: '',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    branch_name: '',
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
    cropService
      .getCrops()
      .then((res) => setCrops(safeArray(res.data)))
      .catch(() => {});
  }, [loadBankRequests]);

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        alternate_phone: profile.alternate_phone,
        email: profile.email,
        gender: profile.gender,
        date_of_birth: profile.date_of_birth,
        aadhaar_number: '',
        farm_name: profile.farm_name,
        address: profile.address,
        village: profile.village,
        mandal: profile.mandal,
        district: profile.district,
        state: profile.state,
        pincode: profile.pincode,
        crop_address: profile.crop_address,
        acres_of_land: profile.acres_of_land,
        soil_type: normalizeDropdownOption(profile.soil_type, SOIL_TYPE_OPTIONS),
        irrigation_type: normalizeDropdownOption(profile.irrigation_type, IRRIGATION_TYPE_OPTIONS),
        primary_crop: profile.primary_crop,
        secondary_crop: profile.secondary_crop,
      });
    }
  }, [profile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updatingProfile) return;
    setEditError(null);
    setError(null);

    const nameErr = validateFullNameMessage(formData.name || '', 'Full name');
    if (nameErr) {
      setEditError(nameErr);
      return;
    }
    const trimmedName = (formData.name || '').trim();

    if (formData.alternate_phone?.trim()) {
      const altErr = validateIndianMobileMessage(formData.alternate_phone);
      if (altErr) {
        setEditError(`Alternate mobile: ${altErr}`);
        return;
      }
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setEditError('Please enter a valid email address.');
      return;
    }
    const cleanAadhaar = (formData.aadhaar_number || '').replace(/\D/g, '');
    if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
      setEditError('Aadhaar number must be exactly 12 digits.');
      return;
    }
    const cleanPincode = (formData.pincode || '').trim();
    if (cleanPincode && !/^\d{6}$/.test(cleanPincode)) {
      setEditError('Pincode must be a 6-digit postal code.');
      return;
    }
    const villageErr = validateOptionalLocationMessage(formData.village || '', 'Village');
    const mandalErr = validateOptionalLocationMessage(formData.mandal || '', 'Mandal');
    const districtErr = validateOptionalLocationMessage(formData.district || '', 'District');
    const addrErr = validateOptionalFullAddressMessage(formData.address || '');
    const primaryErr = validateAgriculturalCropMessage(formData.primary_crop || '', 'Primary crop');
    const secondaryErr = validateAgriculturalCropMessage(formData.secondary_crop || '', 'Secondary crop');
    if (villageErr || mandalErr || districtErr || addrErr || primaryErr || secondaryErr) {
      setEditError(villageErr || mandalErr || districtErr || addrErr || primaryErr || secondaryErr);
      return;
    }
    if (
      formData.primary_crop?.trim() &&
      formData.secondary_crop?.trim() &&
      formData.primary_crop.trim().toLowerCase() === formData.secondary_crop.trim().toLowerCase()
    ) {
      setEditError('Secondary crop should be different from your primary crop.');
      return;
    }

    const acresVal =
      formData.acres_of_land !== null && formData.acres_of_land !== undefined && String(formData.acres_of_land) !== ''
        ? Number(formData.acres_of_land)
        : undefined;
    if (acresVal !== undefined) {
      const landErr = validateTotalLandUpdate(acresVal, crops, locale);
      if (landErr) {
        setEditError(landErr);
        return;
      }
    }

    setUpdatingProfile(true);
    try {
      const nextEmail = formData.email?.trim() || null;
      const prevEmail = profile?.email?.trim() || null;
      const payload: FarmerProfileUpdate = {
        ...formData,
        name: trimmedName,
        alternate_phone: formData.alternate_phone?.trim()
          ? normalizeIndianPhone(formData.alternate_phone)
          : undefined,
        acres_of_land: acresVal,
        pincode: cleanPincode || undefined,
      };
      if (cleanAadhaar) {
        payload.aadhaar_number = cleanAadhaar;
      } else {
        delete payload.aadhaar_number;
      }
      if (!formData.date_of_birth) {
        delete payload.date_of_birth;
      }
      if (nextEmail === prevEmail) {
        delete payload.email;
      } else {
        payload.email = nextEmail;
      }

      const res = await farmerService.updateProfile(payload);
      if (res.data) {
        updateLocalProfile(res.data);
        const msg = t('profileUpdatedSuccess');
        setSuccessMsg(msg);
        showToast({ title: t('profileUpdatedSuccess'), message: msg, variant: 'success' });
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
    if (bankSubmitting) return;
    setBankError(null);
    setError(null);

    const holderName = bankData.account_holder_name?.trim() || undefined;
    const bankName = bankData.bank_name.trim();
    const acct = bankData.account_number.trim();
    const ifsc = bankData.ifsc_code.trim().toUpperCase();
    const branchName = bankData.branch_name?.trim() || undefined;
    const upi = bankData.upi_id?.trim() || undefined;

    const bankNameErr = validateFullNameMessage(bankName, 'Bank name');
    if (bankNameErr && !/[A-Za-z]/.test(bankName)) {
      setBankError('Enter a valid bank name (minimum 2 characters with letters).');
      return;
    }
    if (bankName.length < 2 || bankName.length > 80) {
      setBankError('Bank name must be between 2 and 80 characters.');
      return;
    }
    if (acct.includes('*')) {
      setBankError('Please enter your full unmasked account number.');
      return;
    }
    if (!/^\d{9,18}$/.test(acct)) {
      setBankError('Account number must be 9 to 18 digits.');
      return;
    }
    if (!confirmAccountNumber.trim() || confirmAccountNumber.trim() !== acct) {
      setBankError('Please re-enter and match your bank account number.');
      return;
    }
    if (!IFSC_REGEX.test(ifsc)) {
      setBankError('IFSC code must match format like SBIN0001234.');
      return;
    }
    if (upi && (upi.length > 80 || !UPI_REGEX.test(upi))) {
      setBankError('Invalid UPI ID format (e.g., name@bank).');
      return;
    }

    setBankSubmitting(true);
    try {
      const res = await farmerService.requestBankChange({
        account_holder_name: holderName,
        bank_name: bankName,
        account_number: acct,
        ifsc_code: ifsc,
        branch_name: branchName,
        upi_id: upi,
      });
      if (res.data) {
        const msg = 'Bank account update request submitted for admin approval!';
        setSuccessMsg(msg);
        showToast({ title: 'Bank Request Submitted', message: msg, variant: 'success' });
        setIsBankOpen(false);
        setBankData({
          account_holder_name: '',
          bank_name: '',
          account_number: '',
          ifsc_code: '',
          branch_name: '',
          upi_id: '',
        });
        setConfirmAccountNumber('');
        await Promise.all([refreshProfile(), loadBankRequests()]);
      }
    } catch (err: unknown) {
      setBankError(parseApiError(err));
    } finally {
      setBankSubmitting(false);
    }
  };

  const handleUploadDoc = (e: React.ChangeEvent<HTMLInputElement>, docType: DocumentType) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    e.target.value = '';
    setError(null);

    const validationErr = validateUploadFile(file, docType === 'avatar' ? 'avatar' : 'document');
    if (validationErr) {
      // Ensure message explicitly mentions JPEG, PNG, or PDF for KYC docs so user & tests get clear guidance
      setError(
        docType === 'avatar'
          ? validationErr
          : validationErr.replace('PDF, JPEG, PNG, or WebP', 'JPEG, PNG, or PDF (or WebP)')
      );
      return;
    }

    const previewUrl =
      file.type.startsWith('image/') && typeof URL !== 'undefined'
        ? URL.createObjectURL(file)
        : null;
    setPendingUpload({ file, docType, previewUrl });
  };

  const confirmDocumentUpload = async () => {
    if (!pendingUpload) return;
    const { file, docType, previewUrl } = pendingUpload;
    setUploadingDoc(docType);
    setError(null);
    try {
      const res = await farmerService.uploadDocument(file, docType);
      if (res.data) {
        const msg = `Uploaded ${docType} document successfully!`;
        setSuccessMsg(msg);
        showToast({ title: 'Document Uploaded', message: msg, variant: 'success' });
        setPendingUpload(null);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        await Promise.all([refreshProfile(), loadDocuments()]);
      }
    } catch (err: unknown) {
      setError(parseApiError(err));
      setPendingUpload(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    } finally {
      setUploadingDoc(null);
    }
  };

  const hasPendingBankRequest =
    profile?.pending_bank_request?.status?.toLowerCase() === 'pending';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <UserCheck className="w-7 h-7 text-canopy" />
            {t('profileKycTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('profileSubtitle')}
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
            {t('refresh')}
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
            {locale === 'en' ? 'Edit Profile' : t('editProfileDetails')}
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
            <div className="flex items-center justify-between border-b border-botanical-line pb-4">
              <div className="flex items-center gap-3">
                <div className="relative">
                  {profile?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatar_url}
                      alt={profile.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-botanical-line"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-meadow text-forest font-bold flex items-center justify-center text-lg">
                      {profile?.name ? profile.name.charAt(0).toUpperCase() : 'F'}
                    </div>
                  )}
                  <label
                    className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-forest text-white flex items-center justify-center cursor-pointer hover:bg-canopy transition-colors shadow focus-within:ring-2 focus-within:ring-canopy focus-within:ring-offset-2"
                    title="Upload profile photo (max 2 MB)"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <input
                      type="file"
                      aria-label="Upload profile photo"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => handleUploadDoc(e, 'avatar')}
                    />
                  </label>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-forest">{profile?.name || 'Farmer Name'}</h3>
                  <p className="text-xs text-botanical-muted">
                    Phone: {profile?.phone || '—'}
                    {profile?.alternate_phone && ` • Alt: ${profile.alternate_phone}`}
                    {profile?.email && ` • ${profile.email}`}
                  </p>
                  {profile?.farmer_code && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-meadow text-forest font-mono text-[11px] font-bold">
                      {profile.farmer_code}
                    </span>
                  )}
                </div>
              </div>
              <Badge variant={profile?.status === 'active' ? 'success' : 'warning'} size="sm">
                {profile?.status || 'active'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">Farm / Holding Name:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {profile?.farm_name || 'Not specified'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">Village, Mandal &amp; District:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {profile?.village ? `${profile.village}, ` : ''}
                  {profile?.mandal ? `${profile.mandal}, ` : ''}
                  {profile?.district || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">State &amp; Pincode:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {profile?.state || '—'}
                  {profile?.pincode ? ` - ${profile.pincode}` : ''}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">Personal &amp; KYC ID:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {[
                    profile?.gender,
                    profile?.date_of_birth,
                    profile?.masked_aadhaar ? `Aadhaar: ${profile.masked_aadhaar}` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ') || 'Not added yet'}
                </span>
              </div>
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">Residential Address:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block truncate">
                  {profile?.address || '—'}
                </span>
              </div>
            </div>
          </Card>

          {/* Card 2: Agricultural Details */}
          <Card className="p-6 space-y-6">
            <div className="flex items-center gap-2.5 border-b border-botanical-line pb-4">
              <Trees className="w-5 h-5 text-canopy" />
              <h3 className="font-display text-base font-bold text-forest">{t('agriDetailsTab')}</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">{t('landAreaLabel')}:</span>
                <span className="font-mono font-bold text-base text-forest mt-0.5 block">
                  {profile?.acres_of_land ?? 0} {t('acres')}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">{t('soilTypeLabel')}:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {profile?.soil_type || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">{t('irrigationTypeLabel')}:</span>
                <span className="font-bold text-sm text-forest mt-0.5 block">
                  {profile?.irrigation_type || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">{t('primaryCropLabel')}:</span>
                <span className="font-bold text-sm text-canopy-deep mt-0.5 block">
                  {profile?.primary_crop ? tCrop(profile.primary_crop) : '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block font-medium">{t('secondaryCropLabel')}:</span>
                <span className="font-bold text-sm text-harvest-700 mt-0.5 block">
                  {profile?.secondary_crop ? tCrop(profile.secondary_crop) : '—'}
                </span>
              </div>
            </div>
          </Card>

          {/* Card 3: Bank Change Requests History */}
          <Card className="overflow-hidden">
            <div className="p-6 border-b border-botanical-line flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-canopy" />
                <h3 className="font-display text-base font-bold text-forest">Bank Change Request History</h3>
              </div>
              <Badge variant="neutral" size="sm">{bankReqTotal} total</Badge>
            </div>

            {bankReqLoading && bankRequests.length === 0 ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : bankRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-botanical-muted">
                No bank change requests submitted yet.
              </div>
            ) : (
              <div>
                <div className="divide-y divide-botanical-line">
                  {bankRequests.map((req) => (
                    <div key={req.request_id} className="p-4 px-6 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="font-bold text-forest">
                          {req.bank_name || 'Bank'} • {req.masked_account_number || '••••'}
                          {req.account_holder_name ? ` (${req.account_holder_name})` : ''}
                        </div>
                        <div className="text-botanical-muted mt-0.5">
                          IFSC: {req.ifsc_code || '—'}
                          {req.branch_name ? ` • ${req.branch_name}` : ''} • Requested {formatDateTime(req.requested_at)}
                        </div>
                        {req.admin_notes && (
                          <div className="text-botanical-ink mt-1 italic">Review Note: {req.admin_notes}</div>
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
            <div className="flex items-center justify-between border-b border-botanical-line pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-canopy" />
                <h3 className="font-display font-bold text-forest text-sm">{t('bankDetailsTitle')}</h3>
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
                {tStatus(profile?.bank_status || 'pending')}
              </Badge>
            </div>

            {profile?.pending_bank_request && (
              <div
                className={`p-3 rounded-xl border text-[11px] space-y-0.5 ${
                  profile.pending_bank_request.status === 'rejected'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amberwarm/40 text-amber-900'
                }`}
              >
                <div className="font-bold">
                  {profile.pending_bank_request.status === 'rejected'
                    ? 'Bank Update Request Rejected'
                    : t('pendingBankRequestNotice')}{' '}
                  ({tStatus(profile.pending_bank_request.status)})
                </div>
                <div>
                  {profile.pending_bank_request.bank_name} ({profile.pending_bank_request.masked_account_number})
                </div>
                {profile.pending_bank_request.admin_notes && (
                  <div className="opacity-90">{profile.pending_bank_request.admin_notes}</div>
                )}
              </div>
            )}

            {!profile?.bank_name && !profile?.bank_account_number ? (
              <div className="p-4 rounded-xl bg-canvas border border-botanical-line text-center space-y-1">
                <div className="text-xs font-bold text-forest">{t('noBankLinkedTitle')}</div>
                <p className="text-[11px] text-botanical-muted">{t('noBankLinkedDesc')}</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {profile?.account_holder_name && (
                  <div>
                    <span className="text-botanical-muted block">{t('accountHolderLabel')}:</span>
                    <span className="font-bold text-forest">{profile.account_holder_name}</span>
                  </div>
                )}
                <div>
                  <span className="text-botanical-muted block">{t('bankNameLabel')}:</span>
                  <span className="font-bold text-forest">{profile?.bank_name || '—'}</span>
                </div>
                <div>
                  <span className="text-botanical-muted block">{t('accountNumberLabel')}:</span>
                  <span className="font-mono font-bold text-forest">
                    {profile?.bank_account_number || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-botanical-muted block">IFSC Code{profile?.branch_name ? ' & Branch' : ''}:</span>
                  <span className="font-mono font-bold text-forest">
                    {profile?.bank_ifsc || '—'}
                    {profile?.branch_name ? ` (${profile.branch_name})` : ''}
                  </span>
                </div>
                {profile?.upi_id && (
                  <div>
                    <span className="text-botanical-muted block">UPI ID:</span>
                    <span className="font-mono text-forest">{profile.upi_id}</span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={hasPendingBankRequest}
                onClick={() => {
                  setBankError(null);
                  setIsBankOpen(true);
                }}
              >
                {hasPendingBankRequest
                  ? 'Bank Change Verification Pending'
                  : t('requestBankChange')}
              </Button>
            </div>
          </Card>

          {/* Card 4: KYC Documents */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-botanical-line pb-3">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-canopy" aria-hidden="true" />
                <h3 className="font-bold text-forest text-sm">KYC Documents Upload</h3>
              </div>
              <Tooltip content="Upload Aadhaar, Bank Passbook, and Land Ownership proof for payout compliance.">
                <Badge variant="neutral" size="sm">
                  {[profile?.aadhaar_url, profile?.passbook_url, profile?.land_proof_url].filter(Boolean).length}/3
                </Badge>
              </Tooltip>
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  { type: 'aadhaar' as DocumentType, label: 'Aadhaar Card', url: profile?.aadhaar_url },
                  { type: 'passbook' as DocumentType, label: 'Bank Passbook', url: profile?.passbook_url },
                  { type: 'land' as DocumentType, label: 'Land Ownership (Pattadar)', url: profile?.land_proof_url },
                ]
              ).map((item) => (
                <div key={item.type} className="p-3 rounded-xl bg-canvas/60 border border-botanical-line flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-forest block">{item.label}</span>
                    <span className="text-[11px] text-botanical-muted">
                      {item.url ? 'Document on file' : 'Not uploaded'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.url && (
                      <button
                        type="button"
                        onClick={() => setDocPreview({ label: item.label, url: item.url! })}
                        className="p-1.5 rounded-lg text-canopy-deep hover:bg-meadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
                        title={`Preview ${item.label}`}
                        aria-label={`Preview ${item.label}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <label className="cursor-pointer focus-within:ring-2 focus-within:ring-canopy rounded-lg">
                      <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white border border-botanical-line text-xs font-semibold text-forest hover:bg-meadow/50">
                        {uploadingDoc === item.type ? 'Uploading…' : 'Upload'}
                      </span>
                      <input
                        type="file"
                        aria-label={`Upload ${item.label}`}
                        accept="image/jpeg,image/png,.pdf"
                        className="sr-only"
                        disabled={uploadingDoc === item.type}
                        onChange={(e) => handleUploadDoc(e, item.type)}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {/* Uploaded Document Audit Trail */}
            <div className="pt-3 border-t border-botanical-line space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-botanical-muted">
                Uploaded File History ({documents.length})
              </div>
              {docsLoading ? (
                <Skeleton className="h-12 w-full" />
              ) : documents.length === 0 ? (
                <p className="text-[11px] text-botanical-faint">No KYC document records uploaded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {documents.map((d) => (
                    <div key={d.id} className="p-2.5 rounded-xl bg-canvas border border-botanical-line flex items-center justify-between text-[11px]">
                      <div>
                        <span className="font-bold text-forest uppercase">{d.document_type}</span>
                        <span className="block text-botanical-muted">
                          {Math.max(1, Math.round(d.size_bytes / 1024))} KB • {formatDateTime(d.created_at)}
                        </span>
                      </div>
                      {d.url && (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-canopy-deep font-semibold hover:underline flex items-center gap-1"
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
        closeOnBackdrop={false}
        title="Edit Farmer Profile"
        description="Update your personal and agricultural holding details."
      >
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          {editError && (
            <Alert variant="error" onDismiss={() => setEditError(null)}>
              {editError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Full Name"
              required
              minLength={2}
              value={formData.name || ''}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <Input
              label="Alternate Mobile (Optional)"
              placeholder="e.g. 9876543211"
              value={formData.alternate_phone || ''}
              onChange={(e) => setFormData({ ...formData, alternate_phone: e.target.value })}
            />
            <Input
              label="Email Address"
              type="email"
              value={formData.email || ''}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Gender"
              value={formData.gender || ''}
              onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
            >
              <option value="">Select</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </Select>
            <Input
              label="Date of Birth"
              type="date"
              value={formData.date_of_birth || ''}
              onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
            />
            <Input
              label="Aadhaar Number (Encrypted)"
              placeholder={profile?.masked_aadhaar || '12-digit Aadhaar (optional)'}
              maxLength={12}
              value={formData.aadhaar_number || ''}
              onChange={(e) => setFormData({ ...formData, aadhaar_number: e.target.value.replace(/\D/g, '') })}
              helperText="Stored encrypted; only last 4 digits displayed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Farm / Holding Name"
              value={formData.farm_name || ''}
              onChange={(e) => setFormData({ ...formData, farm_name: e.target.value })}
            />
            <Input
              label="Crop / Land Location"
              placeholder="Survey No. / Plot Block"
              value={formData.crop_address || ''}
              onChange={(e) => setFormData({ ...formData, crop_address: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Village"
              value={formData.village || ''}
              onChange={(e) => setFormData({ ...formData, village: e.target.value })}
            />
            <Input
              label="Mandal / Block"
              value={formData.mandal || ''}
              onChange={(e) => setFormData({ ...formData, mandal: e.target.value })}
            />
            <Input
              label="District"
              value={formData.district || ''}
              onChange={(e) => setFormData({ ...formData, district: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="State"
              value={formData.state || ''}
              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
            />
            <Input
              label="Pincode"
              placeholder="6-digit PIN"
              maxLength={6}
              value={formData.pincode || ''}
              onChange={(e) => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '') })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Total Land (Acres)"
              type="number"
              step="0.1"
              min="0.1"
              max="10000"
              value={formData.acres_of_land ?? ''}
              onChange={(e) => setFormData({ ...formData, acres_of_land: Number(e.target.value) })}
            />
            <Select
              label="Soil Type"
              value={formData.soil_type || ''}
              onChange={(e) => setFormData({ ...formData, soil_type: e.target.value })}
            >
              <option value="">Select Soil Type</option>
              {SOIL_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              {formData.soil_type && !SOIL_TYPE_OPTIONS.includes(formData.soil_type) && (
                <option value={formData.soil_type}>{formData.soil_type}</option>
              )}
            </Select>
            <Select
              label="Irrigation Type"
              value={formData.irrigation_type || ''}
              onChange={(e) => setFormData({ ...formData, irrigation_type: e.target.value })}
            >
              <option value="">Select Irrigation</option>
              {IRRIGATION_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              {formData.irrigation_type && !IRRIGATION_TYPE_OPTIONS.includes(formData.irrigation_type) && (
                <option value={formData.irrigation_type}>{formData.irrigation_type}</option>
              )}
            </Select>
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

          <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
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
        closeOnBackdrop={false}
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
            label="Account Holder Name (Optional)"
            placeholder="As per bank passbook"
            value={bankData.account_holder_name || ''}
            onChange={(e) => setBankData({ ...bankData, account_holder_name: e.target.value })}
          />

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
            type="password"
            placeholder="Enter 9-18 digit account number"
            required
            pattern="\d{9,18}"
            value={bankData.account_number}
            onChange={(e) => setBankData({ ...bankData, account_number: e.target.value.replace(/\D/g, '') })}
          />

          <Input
            label="Confirm Account Number"
            type="password"
            placeholder="Re-enter account number to verify"
            required
            pattern="\d{9,18}"
            value={confirmAccountNumber}
            error={
              confirmAccountNumber && confirmAccountNumber !== bankData.account_number
                ? 'Account numbers do not match.'
                : undefined
            }
            onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ''))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="IFSC Code"
              placeholder="e.g. SBIN0001234"
              required
              maxLength={11}
              value={bankData.ifsc_code}
              onChange={(e) => setBankData({ ...bankData, ifsc_code: e.target.value.toUpperCase() })}
            />
            <Input
              label="Branch Name (Optional)"
              placeholder="e.g. Kurnool Main"
              value={bankData.branch_name || ''}
              onChange={(e) => setBankData({ ...bankData, branch_name: e.target.value })}
            />
          </div>

          <Input
            label="UPI ID (Optional)"
            placeholder="e.g. farmer@upi"
            value={bankData.upi_id || ''}
            onChange={(e) => setBankData({ ...bankData, upi_id: e.target.value })}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-botanical-line">
            <Button type="button" variant="outline" size="md" onClick={() => setIsBankOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" isLoading={bankSubmitting}>
              Submit Bank Update Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pending Upload Confirmation Preview Modal (matches account_screen.dart) */}
      <Modal
        isOpen={Boolean(pendingUpload)}
        onClose={() => {
          if (pendingUpload?.previewUrl) URL.revokeObjectURL(pendingUpload.previewUrl);
          setPendingUpload(null);
        }}
        title={pendingUpload?.docType === 'avatar' ? 'Confirm Profile Photo' : 'Confirm Document Upload'}
        description={
          pendingUpload
            ? `${pendingUpload.file.name} (${Math.max(1, Math.round(pendingUpload.file.size / 1024))} KB)`
            : undefined
        }
        maxWidth="sm"
      >
        {pendingUpload && (
          <div className="space-y-4">
            {pendingUpload.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={pendingUpload.previewUrl}
                alt="Upload preview"
                className="w-full max-h-60 object-contain rounded-xl bg-canvas border border-botanical-line"
              />
            ) : (
              <div className="p-6 rounded-2xl bg-canvas border border-botanical-line text-center space-y-2">
                <FileCheck className="w-10 h-10 text-canopy mx-auto" />
                <div className="text-xs font-bold text-forest">{pendingUpload.file.name}</div>
                <div className="text-[11px] text-botanical-muted uppercase">
                  {pendingUpload.docType} Document Ready
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-botanical-line">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (pendingUpload.previewUrl) URL.revokeObjectURL(pendingUpload.previewUrl);
                  setPendingUpload(null);
                }}
              >
                {t('cancel')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={Boolean(uploadingDoc)}
                onClick={confirmDocumentUpload}
                leftIcon={<Upload className="w-3.5 h-3.5" />}
              >
                Confirm Upload
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* KYC Document Preview Modal */}
      {docPreview && (
        <Modal
          isOpen={!!docPreview}
          onClose={() => setDocPreview(null)}
          title={docPreview.label}
          description="Signed private document preview"
          maxWidth="2xl"
        >
          <div className="space-y-4">
            {docPreview.url.toLowerCase().includes('.pdf') ? (
              <iframe
                src={docPreview.url}
                title={docPreview.label}
                className="w-full h-[60vh] rounded-xl border border-botanical-line bg-canvas"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={docPreview.url}
                alt={docPreview.label}
                className="w-full max-h-[60vh] object-contain rounded-xl bg-canvas border border-botanical-line"
              />
            )}
            <div className="flex justify-end gap-2">
              <a href={docPreview.url} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" leftIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                  Open in New Tab
                </Button>
              </a>
              <Button variant="primary" size="sm" onClick={() => setDocPreview(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
