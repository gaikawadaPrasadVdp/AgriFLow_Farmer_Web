import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function toIntlLocale(locale?: string): string {
  if (locale === 'te' || locale === 'te-IN') return 'te-IN';
  if (locale === 'hi' || locale === 'hi-IN') return 'hi-IN';
  return 'en-IN';
}

export function formatCurrency(amount: number | string | null | undefined, locale?: string): string {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return '₹0.00';
  }
  const numeric = Number(amount);
  return new Intl.NumberFormat(toIntlLocale(locale), {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
  }).format(numeric);
}

export function formatDate(dateString: string | null | undefined, locale?: string): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat(toIntlLocale(locale), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateString;
  }
}

export function formatDateTime(dateString: string | null | undefined, locale?: string): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat(toIntlLocale(locale), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateString;
  }
}

export function formatNumber(num: number | string | null | undefined, locale?: string): string {
  if (num === null || num === undefined || isNaN(Number(num))) return '0';
  return new Intl.NumberFormat(toIntlLocale(locale)).format(Number(num));
}

/**
 * Normalize Indian mobile inputs (spaces, hyphens, +91, 0 prefix) to a clean digit string
 * (Postel's Law: accept reasonable variations before validation).
 */
export function normalizeIndianPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const cleaned = normalizeIndianPhone(phone);
  if (cleaned.length === 10) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  return phone;
}

export function safeArray<T = any>(val: any): T[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (val.data && Array.isArray(val.data)) return val.data;
  return [];
}

export function parseApiError(error: any): string {
  if (!error) return 'An unexpected error occurred. Please try again.';
  
  if (error.response?.data) {
    const data = error.response.data;
    if (data.error?.message && typeof data.error.message === 'string') {
      return data.error.message;
    }
    if (data.message && typeof data.message === 'string') {
      return data.message;
    }
    if (data.detail) {
      if (typeof data.detail === 'string') {
        return data.detail;
      }
      if (Array.isArray(data.detail)) {
        return data.detail
          .map((item: any) => {
            const field = item.loc ? item.loc[item.loc.length - 1] : '';
            return `${field ? field + ': ' : ''}${item.msg}`;
          })
          .join(', ');
      }
    }
  }

  if (error.message) {
    if (error.message.includes('Network Error')) {
      return 'Unable to reach the server. Please check your internet connection.';
    }
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}
