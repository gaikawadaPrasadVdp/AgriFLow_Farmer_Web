import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  MessageResponse,
  WarehousePublic,
  WarehouseSlotPublic,
  BookSlotIn,
  BookSlotOut,
  BookingOut,
} from '@/types';

export const warehouseService = {
  // List partner warehouses
  getWarehouses: async (): Promise<ApiResponse<WarehousePublic[]>> => {
    const response = await apiClient.get<ApiResponse<WarehousePublic[]>>('/farmer/warehouses');
    return response.data;
  },

  // Get single warehouse
  getWarehouse: async (warehouseId: string): Promise<ApiResponse<WarehousePublic>> => {
    const response = await apiClient.get<ApiResponse<WarehousePublic>>(
      `/farmer/warehouses/${warehouseId}`
    );
    return response.data;
  },

  // List warehouse available slots
  getSlots: async (warehouseId: string): Promise<ApiResponse<WarehouseSlotPublic[]>> => {
    const response = await apiClient.get<ApiResponse<WarehouseSlotPublic[]>>(
      `/farmer/warehouses/${warehouseId}/slots`
    );
    return response.data;
  },

  // Book a warehouse slot
  bookSlot: async (data: BookSlotIn): Promise<ApiResponse<BookSlotOut>> => {
    const response = await apiClient.post<ApiResponse<BookSlotOut>>(
      '/farmer/grain-sales/book-slot',
      data
    );
    return response.data;
  },

  // Get farmer's slot bookings
  getBookings: async (
    page: number = 1,
    pageSize: number = 10,
    status?: string
  ): Promise<PaginatedResponse<BookingOut>> => {
    const response = await apiClient.get<PaginatedResponse<BookingOut>>(
      '/farmer/grain-sales/bookings',
      {
        params: {
          page,
          page_size: pageSize,
          ...(status && status !== 'all' ? { status } : {}),
        },
      }
    );
    return response.data;
  },

  // Cancel a pending/confirmed slot booking
  cancelBooking: async (bookingId: string): Promise<MessageResponse> => {
    const response = await apiClient.delete<MessageResponse>(
      `/farmer/grain-sales/bookings/${bookingId}`
    );
    return response.data;
  },
};
