'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  FarmerUser,
  FarmerProfileOut,
  FarmerLoginRequest,
} from '@/types';
import {
  authService,
  farmerService,
  clearStoredAuth,
} from '@/services';

interface AuthContextType {
  user: FarmerUser | null;
  profile: FarmerProfileOut | null;
  isAuthenticated: boolean;
  isFarmer: boolean;
  isLoading: boolean;
  login: (credentials: FarmerLoginRequest) => Promise<FarmerUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<FarmerProfileOut | null>;
  updateLocalProfile: (profile: Partial<FarmerProfileOut>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function dispatchProfileLocale(preferredLanguage?: string | null) {
  if (
    typeof window !== 'undefined' &&
    (preferredLanguage === 'en' ||
      preferredLanguage === 'te' ||
      preferredLanguage === 'hi')
  ) {
    window.dispatchEvent(
      new CustomEvent('agriflow:profile-locale-loaded', {
        detail: { locale: preferredLanguage },
      })
    );
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<FarmerUser | null>(null);
  const [profile, setProfile] = useState<FarmerProfileOut | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize session via BFF /auth/session (HttpOnly cookie-backed; issues CSRF cookie if absent)
  const initAuth = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await authService.getSession();
      const sessionData = res.data;
      if (sessionData?.authenticated && sessionData.user) {
        setUser(sessionData.user);
        setProfile(sessionData.farmer_profile ?? null);
        dispatchProfileLocale(
          sessionData.farmer_profile?.preferred_language ||
            sessionData.user.preferred_language
        );
        return;
      }

      clearStoredAuth();
      setUser(null);
      setProfile(null);
    } catch {
      clearStoredAuth();
      setUser(null);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Unified login handler: authenticates via HttpOnly BFF session, authorizes farmers to portal
  const login = async (credentials: FarmerLoginRequest): Promise<FarmerUser> => {
    setIsLoading(true);
    try {
      const res = await authService.unifiedLogin(credentials);
      const data = res.data;

      if (!data?.user) {
        throw new Error('Authentication failed: user details were not returned.');
      }

      queryClient.clear();
      setUser(data.user);
      setProfile(data.farmer_profile ?? null);
      dispatchProfileLocale(
        data.farmer_profile?.preferred_language || data.user.preferred_language
      );

      if (data.user.role === 'farmer') {
        router.push('/dashboard');
      }

      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  // Logout handler
  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session state even if network revoke fails
    } finally {
      clearStoredAuth();
      queryClient.clear();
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
        if (
          typeof window !== 'undefined' &&
          (res.data.preferred_language === 'en' ||
            res.data.preferred_language === 'te' ||
            res.data.preferred_language === 'hi')
        ) {
          window.dispatchEvent(
            new CustomEvent('agriflow:profile-locale-loaded', {
              detail: { locale: res.data.preferred_language },
            })
          );
        }
        return res.data;
      }
    } catch (e) {
      console.error('Refresh profile error:', e);
    }
    return null;
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;
    const handleLocaleChange = (event: Event) => {
      const custom = event as CustomEvent<{
        locale?: 'en' | 'te' | 'hi';
        persistRemote?: boolean;
      }>;
      const nextLocale = custom.detail?.locale;
      if (
        !custom.detail?.persistRemote ||
        (nextLocale !== 'en' && nextLocale !== 'te' && nextLocale !== 'hi')
      ) {
        return;
      }
      if (profile?.preferred_language === nextLocale) return;
      farmerService
        .updateProfile({ preferred_language: nextLocale })
        .then(() => {
          setProfile((prev) => (prev ? { ...prev, preferred_language: nextLocale } : prev));
          setUser((prev) => (prev ? { ...prev, preferred_language: nextLocale } : prev));
        })
        .catch(() => {
          // Non-blocking: local preference already saved in localStorage
        });
    };
    window.addEventListener('agriflow:locale-changed', handleLocaleChange);
    return () => {
      window.removeEventListener('agriflow:locale-changed', handleLocaleChange);
    };
  }, [user, profile?.preferred_language]);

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
        isFarmer: user?.role === 'farmer',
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