'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cropService,
  farmerService,
  grainSaleService,
  publicService,
  seedService,
  warehouseService,
} from '@/services';

export const FARMER_QUERY_KEYS = {
  dashboard: ['farmer', 'dashboard'] as const,
  profile: ['farmer', 'profile'] as const,
  crops: (includeClosed: boolean) => ['farmer', 'crops', { includeClosed }] as const,
  seeds: ['farmer', 'seeds'] as const,
  marketRates: ['farmer', 'market-rates'] as const,
  marketRateHistory: (cropType?: string, grade?: string) =>
    ['market-rates-history', { cropType: cropType || 'all', grade: grade || 'all' }] as const,
  warehouses: ['farmer', 'warehouses'] as const,
};

export function useInvalidateFarmerData() {
  const qc = useQueryClient();
  return {
    invalidateDashboard: () => qc.invalidateQueries({ queryKey: FARMER_QUERY_KEYS.dashboard }),
    invalidateProfile: () => qc.invalidateQueries({ queryKey: FARMER_QUERY_KEYS.profile }),
    invalidateCrops: () => qc.invalidateQueries({ queryKey: ['farmer', 'crops'] }),
    invalidateSeeds: () => qc.invalidateQueries({ queryKey: FARMER_QUERY_KEYS.seeds }),
    invalidateWarehouses: () => qc.invalidateQueries({ queryKey: FARMER_QUERY_KEYS.warehouses }),
  };
}

export function useDashboardQuery() {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.dashboard,
    queryFn: async () => (await farmerService.getDashboard()).data ?? null,
    staleTime: 10_000,
  });
}

export function useProfileQuery(enabled = true) {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.profile,
    queryFn: async () => (await farmerService.getProfile()).data ?? null,
    enabled,
    staleTime: 30_000,
  });
}

export function useCropsQuery(includeClosed: boolean) {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.crops(includeClosed),
    queryFn: async () => (await cropService.getCrops(includeClosed)).data ?? [],
    staleTime: 15_000,
  });
}

export function useSeedsQuery() {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.seeds,
    queryFn: async () => (await seedService.getSeeds()).data ?? [],
    staleTime: 30_000,
  });
}

export function useMarketRatesQuery() {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.marketRates,
    queryFn: async () => (await grainSaleService.getMarketRates()).data ?? [],
    staleTime: 30_000,
  });
}

export function useMarketRateHistoryQuery(
  cropType?: string,
  grade?: string,
  isPublic: boolean = false
) {
  return useQuery({
    queryKey: [isPublic ? 'public' : 'farmer', ...FARMER_QUERY_KEYS.marketRateHistory(cropType, grade)],
    queryFn: async () => {
      try {
        const res = isPublic
          ? await publicService.getMarketRateHistory({ cropType, grade, days: 90 })
          : await grainSaleService.getMarketRateHistory({ cropType, grade, days: 90 });
        return res.data ?? [];
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404) return [];
        throw err;
      }
    },
    staleTime: 60_000,
  });
}

export function useWarehousesQuery() {
  return useQuery({
    queryKey: FARMER_QUERY_KEYS.warehouses,
    queryFn: async () => (await warehouseService.getWarehouses()).data ?? [],
    staleTime: 30_000,
  });
}
