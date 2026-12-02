import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPhone,
  normalizeIndianPhone,
  parseApiError,
  safeArray,
} from '@/lib/utils';

describe('utils', () => {
  it('formats INR currency cleanly for integer and decimal values', () => {
    expect(formatCurrency(null)).toBe('₹0.00');
    expect(formatCurrency(1250)).toContain('1,250');
    expect(formatCurrency(72.5)).toContain('72.50');
  });

  it('normalizes and formats Indian phone numbers', () => {
    expect(normalizeIndianPhone('+91 98765-43210')).toBe('9876543210');
    expect(normalizeIndianPhone('09876543210')).toBe('9876543210');
    expect(formatPhone('9876543210')).toBe('+91 98765 43210');
    expect(formatPhone(undefined)).toBe('');
  });

  it('handles safeArray and dates safely', () => {
    expect(safeArray(null)).toEqual([]);
    expect(safeArray([1, 2])).toEqual([1, 2]);
    expect(safeArray({ data: ['a', 'b'] })).toEqual(['a', 'b']);
    expect(formatDate(undefined)).toBe('—');
    expect(formatNumber(10000)).toBe('10,000');
  });

  it('extracts structured API error messages', () => {
    expect(
      parseApiError({ response: { data: { error: { message: 'Token expired' } } } })
    ).toBe('Token expired');
    expect(parseApiError({ response: { data: { detail: 'Validation error' } } })).toBe(
      'Validation error'
    );
    expect(parseApiError(null)).toMatch(/unexpected error/i);
  });
});
