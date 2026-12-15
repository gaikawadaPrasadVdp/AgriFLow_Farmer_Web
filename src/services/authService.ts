import { apiClient } from './apiClient';
import {
  ApiResponse,
  AuthSessionResponse,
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
  // Unified Login (authenticates farmer, manager, or super_admin via HttpOnly BFF session)
  unifiedLogin: async (credentials: FarmerLoginRequest): Promise<ApiResponse<FarmerLoginResponse>> => {
    const response = await apiClient.post<ApiResponse<FarmerLoginResponse>>(
      '/auth/login',
      credentials
    );
    return response.data;
  },

  // Strict Farmer-Only Login
  login: async (credentials: FarmerLoginRequest): Promise<ApiResponse<FarmerLoginResponse>> => {
    const response = await apiClient.post<ApiResponse<FarmerLoginResponse>>(
      '/farmer/auth/login',
      credentials
    );
    return response.data;
  },

  // Current HttpOnly BFF Session Check (also ensures CSRF cookie is initialized)
  getSession: async (): Promise<ApiResponse<AuthSessionResponse>> => {
    const response = await apiClient.get<ApiResponse<AuthSessionResponse>>('/auth/session');
    return response.data;
  },

  // Logout (clears HttpOnly cookie session for any role)
  logout: async (): Promise<ApiResponse<MessageResponse>> => {
    const response = await apiClient.post<ApiResponse<MessageResponse>>('/auth/logout');
    return response.data;
  },

  // Refresh Token (HttpOnly cookie-backed)
  refreshToken: async (): Promise<ApiResponse<FarmerTokenResponse>> => {
    const response = await apiClient.post<ApiResponse<FarmerTokenResponse>>(
      '/auth/refresh',
      {}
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
