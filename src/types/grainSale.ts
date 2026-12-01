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
