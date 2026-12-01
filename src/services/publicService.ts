import { apiClient } from './apiClient';
import {
  ApiResponse,
  MarketRatePublic,
  SeedPublic,
  PublicStatsResponse,
} from '@/types';

export interface PublicEnquiryIn {
  name: string;
  phone: string;
  message?: string;
}

export const publicService = {
  // Get live platform statistics
  getStats: async (): Promise<ApiResponse<PublicStatsResponse>> => {
    const response = await apiClient.get<ApiResponse<PublicStatsResponse>>('/public/stats');
    return response.data;
  },

  // Get live mandi market rates
  getMarketRates: async (): Promise<ApiResponse<MarketRatePublic[]>> => {
    const response = await apiClient.get<ApiResponse<MarketRatePublic[]>>('/public/market-rates');
    return response.data;
  },

  // Get public seed catalog
  getSeeds: async (): Promise<ApiResponse<SeedPublic[]>> => {
    const response = await apiClient.get<ApiResponse<SeedPublic[]>>('/public/seeds');
    return response.data;
  },

  // Submit public contact enquiry
  submitEnquiry: async (payload: PublicEnquiryIn): Promise<ApiResponse<{ message: string }>> => {
    const response = await apiClient.post<ApiResponse<{ message: string }>>(
      '/public/enquiries',
      payload
    );
    return response.data;
  },
};
