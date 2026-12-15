import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

export const DEFAULT_BACKEND_API_URL = 'https://agriflow-backend-760e.onrender.com';

export const CSRF_COOKIE_NAME = 'agriflow_csrf_token';
export const HTTPS_SESSION_COOKIE_NAME = '__Host-agriflow_session';
export const HTTP_SESSION_COOKIE_NAME = 'agriflow_session';

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const CSRF_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  role: string;
  userId: string;
  updatedAt: number;
}

declare global {
  var __agriflowEphemeralSessionKey: Buffer | undefined;
}

export function getBackendBaseUrl(): string {
  const raw = process.env.BACKEND_API_URL || DEFAULT_BACKEND_API_URL;
  return raw.replace(/\/+$/, '');
}

function getSessionKey(): Buffer {
  const configured = process.env.SESSION_COOKIE_SECRET?.trim();
  if (configured) {
    return crypto.createHash('sha256').update(configured, 'utf8').digest();
  }
  if (!globalThis.__agriflowEphemeralSessionKey) {
    globalThis.__agriflowEphemeralSessionKey = crypto.randomBytes(32);
  }
  return globalThis.__agriflowEphemeralSessionKey;
}

export function isHttpsRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto) {
    return forwardedProto === 'https';
  }
  return req.nextUrl.protocol === 'https:';
}

export function getSessionCookieName(req: NextRequest): string {
  return isHttpsRequest(req) ? HTTPS_SESSION_COOKIE_NAME : HTTP_SESSION_COOKIE_NAME;
}

export function encryptSession(session: StoredSession): string {
  const key = getSessionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(session), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSession(token: string | undefined): StoredSession | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const authTag = Buffer.from(parts[1], 'base64url');
    const ciphertext = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return null;
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', getSessionKey(), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted) as Partial<StoredSession>;

    if (
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken ||
      typeof parsed.refreshToken !== 'string' ||
      !parsed.refreshToken ||
      typeof parsed.role !== 'string' ||
      typeof parsed.userId !== 'string'
    ) {
      return null;
    }

    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      role: parsed.role,
      userId: parsed.userId,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function readSessionFromRequest(req: NextRequest): StoredSession | null {
  const primary = req.cookies.get(HTTPS_SESSION_COOKIE_NAME)?.value;
  const fallback = req.cookies.get(HTTP_SESSION_COOKIE_NAME)?.value;
  return decryptSession(primary) ?? decryptSession(fallback);
}

export function writeSessionCookie(res: NextResponse, req: NextRequest, session: StoredSession): void {
  const secure = isHttpsRequest(req);
  const name = getSessionCookieName(req);
  res.cookies.set(name, encryptSession(session), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookies(res: NextResponse, req: NextRequest): void {
  const secure = isHttpsRequest(req);
  if (secure) {
    res.cookies.set(HTTPS_SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 0,
    });
  }
  res.cookies.set(HTTP_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
}

export function ensureCsrfCookie(res: NextResponse, req: NextRequest): string {
  const existing = req.cookies.get(CSRF_COOKIE_NAME)?.value;
  if (existing && /^[a-f0-9]{32,128}$/i.test(existing)) {
    return existing;
  }
  const fresh = crypto.randomBytes(32).toString('hex');
  res.cookies.set(CSRF_COOKIE_NAME, fresh, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: CSRF_MAX_AGE_SECONDS,
  });
  return fresh;
}

export function verifyOriginAndCsrf(req: NextRequest): { ok: boolean; reason?: string } {
  const expectedHost = (
    req.headers.get('x-forwarded-host') ||
    req.headers.get('host') ||
    req.nextUrl.host
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  const originHeader = req.headers.get('origin');
  if (originHeader && originHeader !== 'null') {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return { ok: false, reason: 'Origin mismatch' };
      }
    } catch {
      return { ok: false, reason: 'Invalid Origin header' };
    }
  } else {
    const refererHeader = req.headers.get('referer');
    if (refererHeader) {
      try {
        const refererHost = new URL(refererHeader).host.toLowerCase();
        if (expectedHost && refererHost !== expectedHost) {
          return { ok: false, reason: 'Referer mismatch' };
        }
      } catch {
        return { ok: false, reason: 'Invalid Referer header' };
      }
    }
  }

  const cookieToken = req.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = req.headers.get('x-csrf-token');
  if (!cookieToken || !headerToken) {
    return { ok: false, reason: 'Missing CSRF token' };
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return { ok: false, reason: 'CSRF token mismatch' };
  }

  return { ok: true };
}
