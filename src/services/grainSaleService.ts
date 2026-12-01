import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  MessageResponse,
  MarketRateOut,
  GrainOfferIn,
  GrainOfferOut,
} from '@/types';

export interface OfferListParams {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const grainSaleService = {
  // Get live market mandi rates for farmers
  getMarketRates: async (): Promise<ApiResponse<MarketRateOut[]>> => {
    const response = await apiClient.get<ApiResponse<MarketRateOut[]>>('/farmer/market-rates');
    return response.data;
  },

  // Submit a grain selling offer
  submitOffer: async (data: GrainOfferIn): Promise<ApiResponse<GrainOfferOut>> => {
    const response = await apiClient.post<ApiResponse<GrainOfferOut>>(
      '/farmer/grain-sales/offers',
      data
    );
    return response.data;
  },

  // List farmer's submitted grain offers
  getOffers: async (params: OfferListParams = {}): Promise<PaginatedResponse<GrainOfferOut>> => {
    const { page = 1, pageSize = 10, status, search, sortBy, sortOrder } = params;
    const response = await apiClient.get<PaginatedResponse<GrainOfferOut>>(
      '/farmer/grain-sales/offers',
      {
        params: {
          page,
          page_size: pageSize,
          ...(status && status !== 'all' ? { status } : {}),
          ...(search && search.trim() ? { search: search.trim() } : {}),
          ...(sortBy ? { sort_by: sortBy, sort_order: sortOrder || 'desc' } : {}),
        },
      }
    );
    return response.data;
  },

  // Get single offer detail
  getOffer: async (saleId: string): Promise<ApiResponse<GrainOfferOut>> => {
    const response = await apiClient.get<ApiResponse<GrainOfferOut>>(
      `/farmer/grain-sales/offers/${saleId}`
    );
    return response.data;
  },

  // Withdraw a pending grain sale offer
  cancelOffer: async (saleId: string): Promise<MessageResponse> => {
    const response = await apiClient.delete<MessageResponse>(
      `/farmer/grain-sales/offers/${saleId}`
    );
    return response.data;
  },
};
