import { GrainGrade } from './seed';

export type GrainOfferStatus =
  | 'pending'
  | 'received'
  | 'approved'
  | 'rejected'
  | 'paid'
  | 'cancelled'
  | string;

export interface MarketRateOut {
  id?: string;
  crop_type: string;
  grade: GrainGrade | string;
  variety?: string | null;
  price_per_kg: number | string;
  price_per_qtl?: number | string;
  change_percentage?: number;
  effective_date: string;
}

export interface MarketRatePublic extends MarketRateOut {}

export interface MarketRateHistoryPoint {
  id: string;
  crop_type: string;
  grade: GrainGrade | string;
  variety?: string | null;
  price_per_kg: number | string;
  price_per_qtl: number | string;
  effective_date: string;
}

export interface YieldEstimateOut {
  crop_type: string;
  grade: GrainGrade | string;
  acres: number;
  avg_yield_kg_per_acre: number;
  expected_yield_kg: number;
  market_rate_per_kg?: number | null;
  estimated_revenue?: number | null;
}

export interface GrainOfferIn {
  crop_type: string;
  grade?: GrainGrade;
  quantity_kg: number | string;
  price_per_kg?: number | string | null;
  notes?: string | null;
  crop_id?: string | null;
}

export interface GrainOfferOut {
  id: string;
  crop_type: string;
  grade: GrainGrade | string;
  quantity_kg: number;
  offered_price_per_kg?: number | null;
  price_per_kg?: number | null;
  good_material_kg: number;
  wastage_kg: number;
  total_amount: number;
  status: GrainOfferStatus;
  notes?: string | null;
  created_at: string;
}
