'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DICTIONARY,
  getIntlLocale,
  translateCrop,
  translateGrade,
  translateKey,
  translateStatus,
  type LocaleCode,
} from '@/locales';

export type { LocaleCode };
export { DICTIONARY };

export const LOCALE_STORAGE_KEY = 'agriflow_farmer_locale';

interface LocaleContextType {
  locale: LocaleCode;
  intlLocale: string;
  setLocale: (lang: LocaleCode, options?: { persistRemote?: boolean }) => void;
  t: (key: string, params?: Record<string, string | number | undefined | null>) => string;
  tStatus: (status?: string | null) => string;
  tCrop: (crop?: string | null) => string;
  tGrade: (grade?: string | null) => string;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

function isValidLocale(val: unknown): val is LocaleCode {
  return val === 'en' || val === 'te' || val === 'hi';
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>('en');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(saved)) {
      setLocaleState(saved);
      document.documentElement.lang = saved;
    } else {
      document.documentElement.lang = 'en';
    }

    const handleProfileLocale = (event: Event) => {
      const custom = event as CustomEvent<{ locale?: unknown }>;
      const next = custom.detail?.locale;
      if (isValidLocale(next)) {
        setLocaleState(next);
        localStorage.setItem(LOCALE_STORAGE_KEY, next);
        document.documentElement.lang = next;
      }
    };

    window.addEventListener('agriflow:profile-locale-loaded', handleProfileLocale);
    return () => {
      window.removeEventListener('agriflow:profile-locale-loaded', handleProfileLocale);
    };
  }, []);

  const setLocale = useCallback((lang: LocaleCode, options?: { persistRemote?: boolean }) => {
    setLocaleState(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, lang);
      document.documentElement.lang = lang;
      window.dispatchEvent(
        new CustomEvent('agriflow:locale-changed', {
          detail: {
            locale: lang,
            persistRemote: options?.persistRemote !== false,
          },
        })
      );
    }
  }, []);

  const intlLocale = useMemo(() => getIntlLocale(locale), [locale]);

  const t = useCallback(
    (key: string, params?: Record<string, string | number | undefined | null>) =>
      translateKey(locale, key, params),
    [locale]
  );

  const tStatus = useCallback((status?: string | null) => translateStatus(locale, status), [locale]);
  const tCrop = useCallback((crop?: string | null) => translateCrop(locale, crop), [locale]);
  const tGrade = useCallback((grade?: string | null) => translateGrade(locale, grade), [locale]);

  const value = useMemo(
    () => ({
      locale,
      intlLocale,
      setLocale,
      t,
      tStatus,
      tCrop,
      tGrade,
    }),
    [locale, intlLocale, setLocale, t, tStatus, tCrop, tGrade]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}
