export type CropStage = 'Sowing' | 'Growing' | 'Maturity' | 'Harvest';
export type CropStatus = 'growing' | 'harvested' | 'failed' | 'sold';

export interface CropOut {
  id: string;
  farmer_id: string;
  crop_name?: string | null;
  crop_type: string;
  acres: number;
  sowing_date: string;
  harvest_date?: string | null;
  status: CropStage | string;
  lifecycle_status?: CropStatus | string;
  notes?: string | null;
  farmer_comment?: string | null;
  stage_progress_percent?: number;
  location?: string | null;
  created_at: string;
  deleted_at?: string | null;
  is_deleted?: boolean;
}

export interface CropCreateIn {
  crop_name?: string | null;
  crop_type: string;
  acres: number | string;
  sowing_date: string;
  harvest_date?: string | null;
  status?: CropStage;
  notes?: string | null;
  location?: string | null;
}

export interface CropUpdateIn {
  crop_name?: string | null;
  crop_type?: string | null;
  acres?: number | string | null;
  sowing_date?: string | null;
  harvest_date?: string | null;
  status?: CropStage | null;
  lifecycle_status?: CropStatus | null;
  notes?: string | null;
  farmer_comment?: string | null;
}

export interface VisitOut {
  id: string;
  crop_id: string;
  visit_month: number;
  visit_date?: string | null;
  scheduled_date?: string | null;
  status: string;
  notes?: string | null;
  report?: string | null;
  diagnosis?: string | null;
  recommendation?: string | null;
  image_url?: string | null;
}

export interface CropCreatedOut {
  crop: CropOut;
  visits: VisitOut[];
}

export interface ScanOut {
  inspection: VisitOut;
  image_url?: string | null;
}
