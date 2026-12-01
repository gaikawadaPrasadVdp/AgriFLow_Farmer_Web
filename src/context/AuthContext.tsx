'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  FarmerUser,
  FarmerProfileOut,
  FarmerLoginRequest,
  FarmerLoginResponse,
} from '@/types';
import {
  authService,
  farmerService,
  getStoredToken,
  getStoredRefreshToken,
  setStoredTokens,
  clearStoredAuth,
  TOKEN_KEY,
  USER_KEY,
  PROFILE_KEY,
} from '@/services';

interface AuthContextType {
  user: FarmerUser | null;
  profile: FarmerProfileOut | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: FarmerLoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<FarmerProfileOut | null>;
  updateLocalProfile: (profile: Partial<FarmerProfileOut>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<FarmerUser | null>(null);
  const [profile, setProfile] = useState<FarmerProfileOut | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize session from localStorage and verify farmer credentials
  const initAuth = useCallback(async () => {
    try {
      const token = getStoredToken();
      if (!token) {
        setIsLoading(false);
        return;
      }

      // Restore cached user and profile if present
      const cachedUser = localStorage.getItem(USER_KEY);
      const cachedProfile = localStorage.getItem(PROFILE_KEY);

      if (cachedUser) {
        try {
          const parsedUser = JSON.parse(cachedUser);
          if (parsedUser.role && parsedUser.role !== 'farmer') {
            clearStoredAuth();
            setUser(null);
            setProfile(null);
            setIsLoading(false);
            return;
          }
          setUser(parsedUser);
        } catch {}
      }

      if (cachedProfile) {
        try {
          setProfile(JSON.parse(cachedProfile));
        } catch {}
      }

      // Fetch fresh profile from backend
      try {
        const res = await farmerService.getProfile();
        if (res.data) {
          setProfile(res.data);
          const reconstructedUser: FarmerUser = {
            id: res.data.farmer_id,
            name: res.data.name,
            phone: res.data.phone,
            email: res.data.email,
            role: 'farmer',
            status: (res.data.status as any) || 'active',
          };
          setUser((currentUser) => {
            if (!currentUser) {
              localStorage.setItem(USER_KEY, JSON.stringify(reconstructedUser));
              return reconstructedUser;
            }
            return currentUser;
          });
        }
      } catch (err: any) {
        // If 401, apiClient will handle refresh or token was invalid
        if (err.response?.status === 401) {
          clearStoredAuth();
          setUser(null);
          setProfile(null);
        }
      }
    } catch (e) {
      console.error('Auth initialization error:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Login handler
  const login = async (credentials: FarmerLoginRequest) => {
    setIsLoading(true);
    try {
      const res = await authService.login(credentials);
      const data = res.data;

      if (!data.access_token) {
        throw new Error('No access token returned by server.');
      }

      // Verify Farmer role
      if (data.user && data.user.role && data.user.role !== 'farmer') {
        throw new Error(
          'Access Denied: This portal is exclusively for registered Farmers. Admin and Manager access is restricted.'
        );
      }

      setStoredTokens(data.access_token, data.refresh_token);

      const farmerUser: FarmerUser = data.user || {
        id: data.farmer_profile?.farmer_id || '',
        name: data.farmer_profile?.name || 'Farmer',
        phone: credentials.phone,
        email: data.farmer_profile?.email || null,
        role: 'farmer',
        status: 'active',
      };

      setUser(farmerUser);
      localStorage.setItem(USER_KEY, JSON.stringify(farmerUser));

      if (data.farmer_profile) {
        setProfile(data.farmer_profile);
        localStorage.setItem(PROFILE_KEY, JSON.stringify(data.farmer_profile));
      } else {
        // Fetch profile
        try {
          const profRes = await farmerService.getProfile();
          if (profRes.data) {
            setProfile(profRes.data);
            localStorage.setItem(PROFILE_KEY, JSON.stringify(profRes.data));
          }
        } catch {}
      }

      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  // Logout handler
  const logout = async () => {
    try {
      const refreshToken = getStoredRefreshToken();
      await authService.logout(refreshToken || undefined);
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      clearStoredAuth();
      setUser(null);
      setProfile(null);
      router.push('/login');
    }
  };

  // Refresh profile from API
  const refreshProfile = async (): Promise<FarmerProfileOut | null> => {
    try {
      const res = await farmerService.getProfile();
      if (res.data) {
        setProfile(res.data);
        localStorage.setItem(PROFILE_KEY, JSON.stringify(res.data));
        return res.data;
      }
    } catch (e) {
      console.error('Refresh profile error:', e);
    }
    return null;
  };

  const updateLocalProfile = (partial: Partial<FarmerProfileOut>) => {
    if (!profile) return;
    const updated = { ...profile, ...partial };
    setProfile(updated);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: !!user && !!getStoredToken(),
        isLoading,
        login,
        logout,
        refreshProfile,
        updateLocalProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
