import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  SeedPublic,
  SeedPurchaseIn,
  SeedPurchaseReceipt,
  SeedPurchaseOut,
} from '@/types';

export const seedService = {
  // List available seeds
  getSeeds: async (): Promise<ApiResponse<SeedPublic[]>> => {
    const response = await apiClient.get<ApiResponse<SeedPublic[]>>('/farmer/seeds');
    return response.data;
  },

  // Get single seed details
  getSeed: async (seedId: string): Promise<ApiResponse<SeedPublic>> => {
    const response = await apiClient.get<ApiResponse<SeedPublic>>(`/farmer/seeds/${seedId}`);
    return response.data;
  },

  // Purchase certified seed with Idempotency-Key protection
  purchaseSeed: async (
    data: SeedPurchaseIn,
    idempotencyKey?: string
  ): Promise<ApiResponse<SeedPurchaseReceipt>> => {
    const key =
      idempotencyKey ||
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const response = await apiClient.post<ApiResponse<SeedPurchaseReceipt>>(
      '/farmer/seeds/purchase',
      data,
      {
        headers: {
          'Idempotency-Key': key,
        },
      }
    );
    return response.data;
  },

  // Get farmer's seed purchase history
  getPurchases: async (
    page: number = 1,
    pageSize: number = 10,
    sortBy?: string,
    sortOrder?: 'asc' | 'desc'
  ): Promise<PaginatedResponse<SeedPurchaseOut>> => {
    const response = await apiClient.get<PaginatedResponse<SeedPurchaseOut>>(
      '/farmer/seeds/purchases',
      {
        params: {
          page,
          page_size: pageSize,
          ...(sortBy ? { sort_by: sortBy, sort_order: sortOrder || 'desc' } : {}),
        },
      }
    );
    return response.data;
  },
};
