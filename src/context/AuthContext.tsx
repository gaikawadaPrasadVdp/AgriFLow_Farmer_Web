'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  FarmerUser,
  FarmerProfileOut,
  FarmerLoginRequest,
} from '@/types';
import {
  authService,
  farmerService,
  clearStoredAuth,
  getCsrfToken,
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

  // Initialize session: check for active session via backend only when session cookie indicator is present
  const initAuth = useCallback(async () => {
    setIsLoading(true);
    try {
      if (typeof document !== 'undefined' && !getCsrfToken()) {
        setUser(null);
        setProfile(null);
        return;
      }
      // Verify if user is authenticated via backend (HttpOnly cookie handles it)
      try {
        const res = await farmerService.getProfile();
        if (res.data) {
          const farmerUser: FarmerUser = {
            id: res.data.farmer_id,
            name: res.data.name,
            phone: res.data.phone,
            email: res.data.email,
            role: 'farmer',
            status: (res.data.status as any) || 'active',
          };
          setUser(farmerUser);
          setProfile(res.data);
          return;
        }
      } catch (err: any) {
        // If 401, session is invalid; clear any stale state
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

      // Verify farmer role
      if (!data.user || data.user.role !== 'farmer') {
        throw new Error(
          'Access Denied: This portal is exclusively for registered Farmers.'
        );
      }

      // Set user and profile in context (no localStorage)
      const farmerUser: FarmerUser = data.user || {
        id: data.farmer_profile?.farmer_id || '',
        name: data.farmer_profile?.name || 'Farmer',
        phone: credentials.phone,
        email: data.farmer_profile?.email || null,
        role: 'farmer',
        status: 'active',
      };

      setUser(farmerUser);
      setProfile(data.farmer_profile || null);

      // Navigate after login
      router.push('/dashboard');
    } catch (err) {
      console.error('Login error:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Logout handler
  const logout = async () => {
    try {
      // Call logout endpoint; server should clear HttpOnly cookie
      await authService.logout(); // no refresh token needed if cookie based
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
    // No localStorage persistence; state is kept in memory
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: !!user,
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