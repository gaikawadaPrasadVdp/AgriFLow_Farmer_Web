import { apiClient } from './apiClient';
import {
  ApiResponse,
  PaginatedResponse,
  NotificationOut,
  UnreadCountOut,
  MessageResponse,
} from '@/types';

export const notificationService = {
  // List notifications
  getNotifications: async (
    page: number = 1,
    pageSize: number = 20
  ): Promise<PaginatedResponse<NotificationOut>> => {
    const response = await apiClient.get<PaginatedResponse<NotificationOut>>(
      '/farmer/notifications',
      {
        params: { page, page_size: pageSize },
      }
    );
    return response.data;
  },

  // Get unread notifications count
  getUnreadCount: async (): Promise<ApiResponse<UnreadCountOut>> => {
    const response = await apiClient.get<ApiResponse<UnreadCountOut>>(
      '/farmer/notifications/unread-count'
    );
    return response.data;
  },

  // Mark single notification as read
  markAsRead: async (notificationId: string): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.patch<ApiResponse<MessageResponse>>(
      `/farmer/notifications/${notificationId}/read`
    );
    return response.data;
  },

  // Mark all notifications as read
  markAllAsRead: async (): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>(
      '/farmer/notifications/read-all'
    );
    return response.data;
  },

  // Register device FCM token
  registerFcmToken: async (fcmToken: string): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>(
      '/farmer/notifications/fcm-token',
      { fcm_token: fcmToken }
    );
    return response.data;
  },
};
