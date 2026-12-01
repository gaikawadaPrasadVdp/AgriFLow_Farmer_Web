import { apiClient } from './apiClient';
import {
  ApiResponse,
  FarmerLoginRequest,
  FarmerLoginResponse,
  FarmerTokenResponse,
  RegisterRequest,
  OtpSendRequest,
  OtpVerifyRequest,
  ChangePasswordRequest,
  ForgotPasswordStartRequest,
  ForgotPasswordResetRequest,
  MessageResponse,
  FarmerUser,
} from '@/types';

export const authService = {
  // Farmer Login
  login: async (credentials: FarmerLoginRequest): Promise<ApiResponse<FarmerLoginResponse>> => {
    // Primary farmer login endpoint
    try {
      const response = await apiClient.post<ApiResponse<FarmerLoginResponse>>(
        '/farmer/auth/login',
        credentials
      );
      return response.data;
    } catch (err: any) {
      // If 404 on farmer-specific route, fallback to general auth/login
      if (err.response?.status === 404) {
        const fallback = await apiClient.post<ApiResponse<any>>('/auth/login', credentials);
        return fallback.data;
      }
      throw err;
    }
  },

  // Farmer Logout
  logout: async (refreshToken?: string): Promise<ApiResponse<MessageResponse>> => {
    try {
      const response = await apiClient.post<ApiResponse<MessageResponse>>(
        '/farmer/auth/logout',
        refreshToken ? { refresh_token: refreshToken } : null
      );
      return response.data;
    } catch (err: any) {
      // Fallback
      const fallback = await apiClient.post<ApiResponse<MessageResponse>>('/auth/logout');
      return fallback.data;
    }
  },

  // Refresh Token
  refreshToken: async (refreshToken: string): Promise<ApiResponse<FarmerTokenResponse>> => {
    const response = await apiClient.post<ApiResponse<FarmerTokenResponse>>(
      '/farmer/auth/refresh',
      { refresh_token: refreshToken }
    );
    return response.data;
  },

  // Send Registration or Password Reset OTP
  sendOtp: async (data: OtpSendRequest): Promise<ApiResponse<{ message: string; otp_id?: string }>> => {
    const response = await apiClient.post<ApiResponse<any>>('/auth/send-otp', {
      phone: data.phone,
      purpose: data.purpose || 'registration',
    });
    return response.data;
  },

  // Verify OTP
  verifyOtp: async (data: OtpVerifyRequest): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>('/auth/verify-otp', {
      phone: data.phone,
      code: data.code,
      purpose: data.purpose || 'registration',
    });
    return response.data;
  },

  // Farmer Registration
  register: async (data: RegisterRequest): Promise<ApiResponse<FarmerUser>> => {
    const payload = {
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      password: data.password,
      otp: data.otp || null,
      role: 'farmer',
    };
    const response = await apiClient.post<ApiResponse<FarmerUser>>('/auth/register', payload);
    return response.data;
  },

  // Change Password
  changePassword: async (data: ChangePasswordRequest): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>(
      '/auth/change-password',
      data
    );
    return response.data;
  },

  // Forgot Password: Send OTP
  forgotPasswordSendOtp: async (data: ForgotPasswordStartRequest): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      '/auth/forgot-password/send-otp',
      data
    );
    return response.data;
  },

  // Forgot Password: Reset
  forgotPasswordReset: async (data: ForgotPasswordResetRequest): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>(
      '/auth/forgot-password/reset',
      data
    );
    return response.data;
  },

  // Get current user profile info
  getMe: async (): Promise<ApiResponse<FarmerUser>> => {
    const response = await apiClient.get<ApiResponse<FarmerUser>>('/users/me');
    return response.data;
  },
};
