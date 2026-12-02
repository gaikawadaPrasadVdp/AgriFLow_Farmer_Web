import { apiClient } from './apiClient';
import {
  ApiResponse,
  CropOut,
  CropCreatedOut,
  CropCreateIn,
  CropUpdateIn,
  MessageResponse,
  VisitOut,
  ScanOut,
} from '@/types';

export const cropService = {
  // List farmer crops (with optional closed/history records)
  getCrops: async (includeClosed: boolean = false): Promise<ApiResponse<CropOut[]>> => {
    const response = await apiClient.get<ApiResponse<CropOut[]>>('/farmer/crops', {
      params: includeClosed ? { include_closed: true } : undefined,
    });
    return response.data;
  },

  // Resolve a single crop from farmer's list (backend does not expose GET /farmer/crops/{id})
  getCropById: async (cropId: string): Promise<CropOut | null> => {
    const res = await cropService.getCrops(true);
    const match = (res.data || []).find((c) => c.id === cropId);
    return match || null;
  },

  // Register new crop (returns { crop, visits })
  createCrop: async (data: CropCreateIn): Promise<ApiResponse<CropCreatedOut>> => {
    const response = await apiClient.post<ApiResponse<CropCreatedOut>>('/farmer/crops', data);
    return response.data;
  },

  // List scheduled/completed visits
  getVisits: async (cropId?: string): Promise<ApiResponse<VisitOut[]>> => {
    const response = await apiClient.get<ApiResponse<VisitOut[]>>('/farmer/crops/visits', {
      params: cropId ? { crop_id: cropId } : undefined,
    });
    return response.data;
  },

  // List crop inspections / visits for a crop
  getInspections: async (cropId: string): Promise<ApiResponse<VisitOut[]>> => {
    const response = await apiClient.get<ApiResponse<VisitOut[]>>(
      `/farmer/crops/${cropId}/inspections`
    );
    return response.data;
  },

  // Scan crop health using JPEG or PNG image
  scanCrop: async (cropId: string, file: File, notes?: string): Promise<ApiResponse<ScanOut>> => {
    const formData = new FormData();
    formData.append('image', file);
    if (notes && notes.trim()) {
      formData.append('notes', notes.trim());
    }

    const response = await apiClient.post<ApiResponse<ScanOut>>(
      `/farmer/crops/${cropId}/scan`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  // Update crop lifecycle stage, harvest readiness, or notes
  updateCrop: async (
    cropId: string,
    data: CropUpdateIn
  ): Promise<ApiResponse<CropOut>> => {
    const response = await apiClient.patch<ApiResponse<CropOut>>(
      `/farmer/crops/${cropId}`,
      data
    );
    return response.data;
  },

  // Close / soft-archive crop record (preserves visits & grain history)
  deleteCrop: async (
    cropId: string,
    reason?: string
  ): Promise<MessageResponse> => {
    const response = await apiClient.delete<MessageResponse>(
      `/farmer/crops/${cropId}`,
      {
        data: reason && reason.trim() ? { reason: reason.trim() } : undefined,
      }
    );
    return response.data;
  },
};
