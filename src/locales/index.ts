import enCommon from './en/common.json';
import enCrops from './en/crops.json';
import enDashboard from './en/dashboard.json';
import enGrainSales from './en/grainSales.json';
import enNotifications from './en/notifications.json';
import enProfile from './en/profile.json';
import enPublic from './en/public.json';
import enSeeds from './en/seeds.json';
import enTransactions from './en/transactions.json';
import enWarehouses from './en/warehouses.json';

import teCommon from './te/common.json';
import teCrops from './te/crops.json';
import teDashboard from './te/dashboard.json';
import teGrainSales from './te/grainSales.json';
import teNotifications from './te/notifications.json';
import teProfile from './te/profile.json';
import tePublic from './te/public.json';
import teSeeds from './te/seeds.json';
import teTransactions from './te/transactions.json';
import teWarehouses from './te/warehouses.json';

import hiCommon from './hi/common.json';
import hiCrops from './hi/crops.json';
import hiDashboard from './hi/dashboard.json';
import hiGrainSales from './hi/grainSales.json';
import hiNotifications from './hi/notifications.json';
import hiProfile from './hi/profile.json';
import hiPublic from './hi/public.json';
import hiSeeds from './hi/seeds.json';
import hiTransactions from './hi/transactions.json';
import hiWarehouses from './hi/warehouses.json';

export type LocaleCode = 'en' | 'te' | 'hi';

export const SUPPORTED_LOCALES: { code: LocaleCode; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'EN' },
  { code: 'te', label: 'తెలుగు', nativeLabel: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी', nativeLabel: 'हिन्दी' },
];

export const DICTIONARY: Record<LocaleCode, Record<string, string>> = {
  en: {
    ...enCommon,
    ...enDashboard,
    ...enSeeds,
    ...enGrainSales,
    ...enCrops,
    ...enWarehouses,
    ...enTransactions,
    ...enNotifications,
    ...enProfile,
    ...enPublic,
  },
  te: {
    ...teCommon,
    ...teDashboard,
    ...teSeeds,
    ...teGrainSales,
    ...teCrops,
    ...teWarehouses,
    ...teTransactions,
    ...teNotifications,
    ...teProfile,
    ...tePublic,
  },
  hi: {
    ...hiCommon,
    ...hiDashboard,
    ...hiSeeds,
    ...hiGrainSales,
    ...hiCrops,
    ...hiWarehouses,
    ...hiTransactions,
    ...hiNotifications,
    ...hiProfile,
    ...hiPublic,
  },
};

export function getIntlLocale(locale: LocaleCode): string {
  if (locale === 'te') return 'te-IN';
  if (locale === 'hi') return 'hi-IN';
  return 'en-IN';
}

export function interpolate(
  template: string,
  params?: Record<string, string | number | undefined | null>
): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    const val = params[k];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

export function translateKey(
  locale: LocaleCode,
  key: string,
  params?: Record<string, string | number | undefined | null>
): string {
  const raw = DICTIONARY[locale]?.[key] ?? DICTIONARY.en[key] ?? key;
  return interpolate(raw, params);
}

export function translateStatus(locale: LocaleCode, status?: string | null): string {
  if (!status) return '';
  const normalized = status.toLowerCase().trim().replace(/[\s-]+/g, '_');
  const key = `status_${normalized}`;
  const found = DICTIONARY[locale]?.[key] ?? DICTIONARY.en[key];
  if (found) return found;
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function translateCrop(locale: LocaleCode, crop?: string | null): string {
  if (!crop) return '';
  const trimmed = crop.trim();
  const exactKey = `crop_${trimmed}`;
  if (DICTIONARY[locale]?.[exactKey]) return DICTIONARY[locale][exactKey];
  const cap = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
  const capKey = `crop_${cap}`;
  if (DICTIONARY[locale]?.[capKey]) return DICTIONARY[locale][capKey];
  return trimmed;
}

export function translateGrade(locale: LocaleCode, grade?: string | null): string {
  if (!grade) return '';
  const trimmed = grade.trim().replace(/^grade\s+/i, '');
  return translateKey(locale, 'gradeLabel', { grade: trimmed });
}
