import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  DashboardOut,
  FarmerProfileOut,
  FarmerProfileUpdate,
  BankChangeIn,
  BankChangeOut,
  PendingBankRequestOut,
  DocumentUploadOut,
  FarmerDocumentView,
  DocumentType,
} from '@/types';

export const farmerService = {
  // Get farmer dashboard data
  getDashboard: async (): Promise<ApiResponse<DashboardOut>> => {
    const response = await apiClient.get<ApiResponse<DashboardOut>>('/farmer/dashboard');
    return response.data;
  },

  // Get farmer profile
  getProfile: async (): Promise<ApiResponse<FarmerProfileOut>> => {
    const response = await apiClient.get<ApiResponse<FarmerProfileOut>>('/farmer/profile');
    return response.data;
  },

  // Update farmer profile
  updateProfile: async (data: FarmerProfileUpdate): Promise<ApiResponse<FarmerProfileOut>> => {
    const response = await apiClient.patch<ApiResponse<FarmerProfileOut>>('/farmer/profile', data);
    return response.data;
  },

  // Request Personal Info Change (Admin approval flow matching Farmer App)
  requestPersonalChange: async (data: {
    name?: string;
    district?: string;
    address?: string;
  }): Promise<ApiResponse<Record<string, unknown>>> => {
    const response = await apiClient.post<ApiResponse<Record<string, unknown>>>(
      '/farmer/profile/personal-request',
      data
    );
    return response.data;
  },

  // Request Bank Change
  requestBankChange: async (data: BankChangeIn): Promise<ApiResponse<BankChangeOut>> => {
    const response = await apiClient.post<ApiResponse<BankChangeOut>>(
      '/farmer/profile/bank-request',
      data
    );
    return response.data;
  },

  // List Bank Change Requests History
  getBankRequests: async (
    page: number = 1,
    pageSize: number = 10,
    status?: string
  ): Promise<PaginatedResponse<PendingBankRequestOut>> => {
    const response = await apiClient.get<PaginatedResponse<PendingBankRequestOut>>(
      '/farmer/profile/bank-requests',
      {
        params: {
          page,
          page_size: pageSize,
          ...(status && status !== 'all' ? { status } : {}),
        },
      }
    );
    return response.data;
  },

  // Upload KYC Document or Avatar (backend expects form field "doc_type")
  uploadDocument: async (
    file: File,
    docType: DocumentType
  ): Promise<ApiResponse<DocumentUploadOut>> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('doc_type', docType);

    const response = await apiClient.post<ApiResponse<DocumentUploadOut>>(
      '/farmer/documents/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  // List Farmer KYC Documents
  getDocuments: async (): Promise<ApiResponse<FarmerDocumentView[]>> => {
    const response = await apiClient.get<ApiResponse<FarmerDocumentView[]>>('/farmer/documents');
    return response.data;
  },
};
