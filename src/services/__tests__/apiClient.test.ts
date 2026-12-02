import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient, clearStoredAuth, getCsrfToken } from '../apiClient';

describe('farmer_web apiClient HttpOnly cookie & CSRF config', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = 'agriflow_csrf_token=farmer-csrf-xyz; path=/';
  });

  it('enables withCredentials for HttpOnly cookies', () => {
    expect(apiClient.defaults.withCredentials).toBe(true);
  });

  it('reads CSRF token from cookie and clears legacy auth storage', () => {
    expect(getCsrfToken()).toBe('farmer-csrf-xyz');
    localStorage.setItem('agriflow_access_token', 'stale');
    localStorage.setItem('agriflow_refresh_token', 'stale-rt');
    clearStoredAuth();
    expect(localStorage.getItem('agriflow_access_token')).toBeNull();
    expect(localStorage.getItem('agriflow_refresh_token')).toBeNull();
  });
});
