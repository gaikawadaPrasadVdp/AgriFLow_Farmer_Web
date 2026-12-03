export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'delivered'
  | 'inspected'
  | 'completed'
  | 'cancelled'
  | string;

export interface WarehouseBrief {
  id: string;
  name: string;
  address?: string | null;
  location?: string | null;
  contact_number?: string | null;
}

export interface WarehouseOut {
  id: string;
  name: string;
  address: string;
  location?: string | null;
  contact_number?: string | null;
  capacity: number;
  available_capacity: number;
  total_capacity_kg?: number | null;
  current_load_kg?: number | null;
  status?: string | null;
}

export interface WarehousePublic extends WarehouseOut {}

export interface SlotOut {
  id: string;
  warehouse_id: string;
  slot_date: string;
  slot_time?: string | null;
  start_time: string;
  end_time: string;
  total_capacity_kg: number;
  available_weight_kg: number;
  available_weight_qtl: number;
  max_bookings: number;
  available_bookings: number;
  status: string;
}

export interface WarehouseSlotPublic extends SlotOut {}

export interface BookSlotIn {
  warehouse_id: string;
  warehouse_slot_id?: string | null;
  crop_id?: string | null;
  grain_type: string;
  quantity_kg: number | string;
  booking_date: string;
  delivery_address: string;
  grain_sale_id?: string | null;
  vehicle_number?: string | null;
  notes?: string | null;
}

export interface BookSlotOut {
  booking_id: string;
  status: BookingStatus;
}

export interface BookingOut {
  id: string;
  crop_id?: string | null;
  grain_type: string;
  quantity_kg: number;
  booking_date: string;
  delivery_address: string;
  vehicle_number?: string | null;
  status: BookingStatus;
  notes?: string | null;
  warehouse_slot_id?: string | null;
  slot_time?: string | null;
  created_at: string;
  warehouse?: WarehouseBrief | null;
}
