export type UserRole = 'farmer' | 'manager' | 'admin' | 'super_admin';
export type UserStatus = 'active' | 'inactive' | 'suspended' | 'pending' | 'rejected';
export type BankStatus = 'pending' | 'approved' | 'verified' | 'rejected' | 'none';
export type BankRequestStatus = 'pending' | 'approved' | 'rejected';
export type DocumentType = 'avatar' | 'aadhaar' | 'passbook' | 'land';

export interface FarmerUser {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  status: UserStatus;
  preferred_language?: 'en' | 'te' | 'hi';
}

export interface PendingBankRequestOut {
  request_id: string;
  account_holder_name?: string | null;
  bank_name?: string | null;
  masked_account_number?: string | null;
  ifsc_code?: string | null;
  branch_name?: string | null;
  upi_id?: string | null;
  status: BankRequestStatus | string;
  requested_at: string;
  admin_notes?: string | null;
}

export interface FarmerProfileOut {
  farmer_id: string;
  farmer_code?: string | null;
  name: string;
  phone: string;
  alternate_phone?: string | null;
  email: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  masked_aadhaar?: string | null;
  status: string;
  preferred_language?: 'en' | 'te' | 'hi';
  farm_name: string | null;
  address: string | null;
  village: string | null;
  mandal?: string | null;
  district: string | null;
  state: string | null;
  pincode?: string | null;
  crop_address: string | null;
  acres_of_land: number | null;
  soil_type: string | null;
  irrigation_type: string | null;
  primary_crop: string | null;
  secondary_crop: string | null;
  account_holder_name?: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  branch_name?: string | null;
  upi_id: string | null;
  bank_status: string;
  avatar_url: string | null;
  aadhaar_url: string | null;
  passbook_url: string | null;
  land_proof_url: string | null;
  pending_bank_request?: PendingBankRequestOut | null;
}

export interface FarmerProfileUpdate {
  name?: string | null;
  alternate_phone?: string | null;
  email?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  aadhaar_number?: string | null;
  farm_name?: string | null;
  address?: string | null;
  village?: string | null;
  mandal?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  crop_address?: string | null;
  acres_of_land?: number | null;
  soil_type?: string | null;
  irrigation_type?: string | null;
  primary_crop?: string | null;
  secondary_crop?: string | null;
  preferred_language?: 'en' | 'te' | 'hi' | null;
}

export interface FarmerLoginRequest {
  phone: string;
  password: string;
}

export interface FarmerLoginResponse {
  access_token?: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
  user: FarmerUser;
  farmer_profile: FarmerProfileOut | null;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user: FarmerUser | null;
  farmer_profile: FarmerProfileOut | null;
}

export interface FarmerTokenResponse {
  access_token?: string;
  refresh_token?: string;
  refreshed?: boolean;
  token_type?: string;
  expires_in?: number;
}

export interface RegisterRequest {
  name: string;
  phone: string;
  email?: string | null;
  password: string;
  otp?: string | null;
  role?: UserRole;
}

export interface OtpSendRequest {
  phone: string;
  purpose?: 'registration' | 'password_reset';
}

export interface OtpVerifyRequest {
  phone: string;
  purpose?: 'registration' | 'password_reset';
  code: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface ForgotPasswordStartRequest {
  phone: string;
}

export interface ForgotPasswordResetRequest {
  phone: string;
  code: string;
  new_password: string;
}

export interface BankChangeIn {
  account_holder_name?: string | null;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  branch_name?: string | null;
  upi_id?: string | null;
}

export interface BankChangeOut {
  request_id: string;
  status: BankRequestStatus | string;
}

export interface DocumentUploadOut {
  document_id: string;
  document_type: DocumentType;
  url: string | null;
  content_type: string;
  size_bytes: number;
}

export interface FarmerDocumentView {
  id: string;
  farmer_id: string;
  document_type: DocumentType | string;
  object_path: string;
  url: string | null;
  content_type: string;
  size_bytes: number;
  created_at: string;
}
