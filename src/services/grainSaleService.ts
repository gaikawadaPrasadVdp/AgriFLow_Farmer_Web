import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  MessageResponse,
  MarketRateOut,
  MarketRateHistoryPoint,
  YieldEstimateOut,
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
          ...(sortBy ? { sort: sortBy, order: sortOrder || 'desc' } : {}),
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

  // Historical mandi price series for trend chart
  getMarketRateHistory: async (params?: {
    cropType?: string;
    grade?: string;
    days?: number;
  }): Promise<ApiResponse<MarketRateHistoryPoint[]>> => {
    const response = await apiClient.get<ApiResponse<MarketRateHistoryPoint[]>>(
      '/farmer/market-rates/history',
      {
        params: {
          ...(params?.cropType ? { crop_type: params.cropType } : {}),
          ...(params?.grade ? { grade: params.grade } : {}),
          ...(params?.days ? { days: params.days } : {}),
        },
      }
    );
    return response.data;
  },

  // Expected yield & revenue estimation (Tech Spec §4.3)
  estimateYield: async (params: {
    cropType: string;
    acres: number;
    grade?: string;
  }): Promise<ApiResponse<YieldEstimateOut>> => {
    const response = await apiClient.get<ApiResponse<YieldEstimateOut>>(
      '/farmer/grain-sales/yield-estimate',
      {
        params: {
          crop_type: params.cropType,
          acres: params.acres,
          grade: params.grade || 'A',
        },
      }
    );
    return response.data;
  },
};
