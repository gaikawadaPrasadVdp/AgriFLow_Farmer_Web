import { describe, expect, it } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookies,
  CSRF_COOKIE_NAME,
  decryptSession,
  encryptSession,
  ensureCsrfCookie,
  HTTP_SESSION_COOKIE_NAME,
  HTTPS_SESSION_COOKIE_NAME,
  isHttpsRequest,
  readSessionFromRequest,
  verifyOriginAndCsrf,
  writeSessionCookie,
} from '../serverSession';

describe('serverSession BFF cookie & CSRF security', () => {
  it('encrypts and decrypts session payloads and rejects tampered tokens', () => {
    const original = {
      accessToken: 'jwt.access.token',
      refreshToken: 'refresh-token-123',
      role: 'farmer',
      userId: 'farmer-1',
      updatedAt: 1700000000000,
    };

    const sealed = encryptSession(original);
    expect(sealed).not.toContain('jwt.access.token');
    expect(sealed).not.toContain('refresh-token-123');
    expect(decryptSession(sealed)).toEqual(original);

    const parts = sealed.split('.');
    const tampered = `${parts[0]}.${parts[1]}.AAAA${parts[2].slice(4)}`;
    expect(decryptSession(tampered)).toBeNull();
  });

  it('writes HttpOnly SameSite=Lax cookies and uses __Host- prefix on HTTPS', () => {
    const httpReq = new NextRequest('http://127.0.0.1:3000/api/v1/auth/login');
    expect(isHttpsRequest(httpReq)).toBe(false);

    const httpRes = NextResponse.json({ ok: true });
    writeSessionCookie(httpRes, httpReq, {
      accessToken: 'at-http',
      refreshToken: 'rt-http',
      role: 'farmer',
      userId: 'u-1',
      updatedAt: 1,
    });
    const httpCookie = httpRes.cookies.get(HTTP_SESSION_COOKIE_NAME);
    expect(httpCookie?.httpOnly).toBe(true);
    expect(httpCookie?.sameSite).toBe('lax');
    expect(httpCookie?.secure).toBe(false);

    const httpsReq = new NextRequest('https://portal.example.com/api/v1/auth/login', {
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(isHttpsRequest(httpsReq)).toBe(true);

    const httpsRes = NextResponse.json({ ok: true });
    writeSessionCookie(httpsRes, httpsReq, {
      accessToken: 'at-https',
      refreshToken: 'rt-https',
      role: 'super_admin',
      userId: 'u-admin',
      updatedAt: 2,
    });
    const httpsCookie = httpsRes.cookies.get(HTTPS_SESSION_COOKIE_NAME);
    expect(httpsCookie?.httpOnly).toBe(true);
    expect(httpsCookie?.secure).toBe(true);
    expect(httpsCookie?.sameSite).toBe('lax');

    const cleared = NextResponse.json({ ok: true });
    clearSessionCookies(cleared, httpsReq);
    expect(cleared.cookies.get(HTTPS_SESSION_COOKIE_NAME)?.maxAge).toBe(0);
    expect(cleared.cookies.get(HTTP_SESSION_COOKIE_NAME)?.maxAge).toBe(0);
  });

  it('reads encrypted session cookie from incoming NextRequest', () => {
    const sealed = encryptSession({
      accessToken: 'at-read',
      refreshToken: 'rt-read',
      role: 'manager',
      userId: 'm-1',
      updatedAt: 3,
    });
    const req = new NextRequest('http://127.0.0.1:3000/api/v1/auth/session', {
      headers: { cookie: `${HTTP_SESSION_COOKIE_NAME}=${sealed}` },
    });
    const parsed = readSessionFromRequest(req);
    expect(parsed?.role).toBe('manager');
    expect(parsed?.accessToken).toBe('at-read');
  });

  it('validates same-origin and double-submit CSRF tokens', () => {
    const res = NextResponse.json({ ok: true });
    const reqInit = new NextRequest('http://127.0.0.1:3000/api/v1/auth/csrf');
    const csrfToken = ensureCsrfCookie(res, reqInit);
    expect(csrfToken).toMatch(/^[a-f0-9]{64}$/);

    const validReq = new NextRequest('http://127.0.0.1:3000/api/v1/farmer/crops', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'http://127.0.0.1:3000',
        cookie: `${CSRF_COOKIE_NAME}=${csrfToken}`,
        'x-csrf-token': csrfToken,
      },
    });
    expect(verifyOriginAndCsrf(validReq)).toEqual({ ok: true });

    const badOriginReq = new NextRequest('http://127.0.0.1:3000/api/v1/farmer/crops', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'https://evil.example.com',
        cookie: `${CSRF_COOKIE_NAME}=${csrfToken}`,
        'x-csrf-token': csrfToken,
      },
    });
    expect(verifyOriginAndCsrf(badOriginReq).ok).toBe(false);

    const badCsrfReq = new NextRequest('http://127.0.0.1:3000/api/v1/farmer/crops', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'http://127.0.0.1:3000',
        cookie: `${CSRF_COOKIE_NAME}=${csrfToken}`,
        'x-csrf-token': 'wrong-token',
      },
    });
    expect(verifyOriginAndCsrf(badCsrfReq).ok).toBe(false);
  });
});
