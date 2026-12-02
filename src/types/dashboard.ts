import { CropStage } from './crop';
import { MarketRateOut } from './grainSale';

export interface WeatherOut {
  temperature_c: number;
  feels_like_c: number;
  condition: string;
  advisory: string;
  humidity_percent: number;
  wind_kmh: number;
}

export interface DashboardCrop {
  id: string;
  crop_name?: string | null;
  crop_type: string;
  acres: number;
  stage: CropStage | string;
  stage_progress_percent: number;
  health_status: string;
}

export interface DashboardOrder {
  id: string;
  reference: string;
  type: string;
  title: string;
  date: string;
  status: string;
  amount: number;
}

export interface DashboardOut {
  farmer_id: string;
  farmer_code?: string | null;
  farmer_name: string;
  farm_name?: string | null;
  active_crops_count: number;
  total_acres: number;
  pending_bookings: number;
  recent_earnings: number;
  unread_notifications: number;
  weather?: WeatherOut | null;
  crops: DashboardCrop[];
  mandi_prices: MarketRateOut[];
  recent_orders: DashboardOrder[];
}
