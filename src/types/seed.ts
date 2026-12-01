import { WarehouseBrief } from './warehouse';

export type GrainGrade = 'A' | 'B' | 'C';
export type PaymentStatus = 'pending' | 'paid' | 'failed';

export interface SeedPublic {
  id: string;
  name: string;
  crop_type?: string | null;
  variety?: string | null;
  description?: string | null;
  price_per_kg: number | string;
  price_grade_a?: number | string | null;
  price_grade_b?: number | string | null;
  price_grade_c?: number | string | null;
  max_order_quantity_kg?: number | string | null;
  old_price?: number | string | null;
  stock_kg: number | string;
  image_url?: string | null;
  warehouse_id?: string | null;
  warehouse_ids?: string[];
  warehouses?: WarehouseBrief[];
  is_active?: boolean;
}

export interface SeedPurchaseIn {
  seed_id: string;
  quantity_kg: number | string;
  grade?: GrainGrade;
  warehouse_id?: string | null;
  pickup_date?: string | null;
  payment_method?: string;
}

export interface SeedPurchaseReceipt {
  order_id: string;
  invoice_number: string;
  seed_name: string;
  quantity_kg: number;
  grade?: string | null;
  warehouse_id?: string | null;
  warehouse_name?: string | null;
  pickup_date?: string | null;
  price_per_kg: number;
  total_amount: number;
  payment_status: PaymentStatus | string;
  payment_status_label: string;
}

export interface SeedPurchaseOut {
  id: string;
  invoice_number?: string | null;
  quantity_kg: number;
  price_per_kg: number;
  total_amount: number;
  grade?: string | null;
  payment_status: PaymentStatus | string;
  pickup_date?: string | null;
  warehouse_id?: string | null;
  created_at: string;
  seed?: SeedPublic | null;
}
