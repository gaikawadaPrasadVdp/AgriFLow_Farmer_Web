import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookies,
  ensureCsrfCookie,
  getBackendBaseUrl,
  readSessionFromRequest,
  StoredSession,
  verifyOriginAndCsrf,
  writeSessionCookie,
} from '@/lib/serverSession';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_ROOT_PREFIXES = new Set(['auth', 'farmer', 'users', 'public', 'events']);
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const UPSTREAM_TIMEOUT_MS = 30000;

interface BackendEnvelope<T = Record<string, unknown>> {
  success?: boolean;
  data?: T;
  message?: string;
  detail?: unknown;
}

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function sanitizePathSegments(segments: string[]): string | null {
  if (!Array.isArray(segments) || segments.length === 0) {
    return null;
  }
  for (const segment of segments) {
    if (
      !segment ||
      segment === '.' ||
      segment === '..' ||
      segment.includes('/') ||
      segment.includes('\\') ||
      segment.includes('://') ||
      /[\r\n\0]/.test(segment)
    ) {
      return null;
    }
  }
  if (!ALLOWED_ROOT_PREFIXES.has(segments[0])) {
    return null;
  }
  return segments.join('/');
}

function noStoreJson(
  body: unknown,
  init?: { status?: number }
): NextResponse {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
    },
  });
}

async function fetchBackend(
  pathWithQuery: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const targetUrl = `${getBackendBaseUrl()}/api/v1/${pathWithQuery}`;
    return await fetch(targetUrl, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function parseJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function refreshBackendSession(
  session: StoredSession
): Promise<StoredSession | null> {
  const refreshEndpoint =
    session.role === 'farmer' ? 'farmer/auth/refresh' : 'auth/refresh';
  try {
    const res = await fetchBackend(refreshEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (!res.ok) {
      return null;
    }
    const json = await parseJsonSafe<
      BackendEnvelope<{ access_token?: string; refresh_token?: string }>
    >(res);
    const accessToken = json?.data?.access_token;
    if (!accessToken) {
      return null;
    }
    return {
      accessToken,
      refreshToken: json?.data?.refresh_token || session.refreshToken,
      role: session.role,
      userId: session.userId,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

async function fetchUserAndFarmerProfile(
  session: StoredSession
): Promise<{
  user: Record<string, unknown> | null;
  farmerProfile: Record<string, unknown> | null;
  activeSession: StoredSession | null;
}> {
  let currentSession = session;

  let meRes = await fetchBackend('users/me', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${currentSession.accessToken}`,
      Accept: 'application/json',
    },
  });

  if (meRes.status === 401) {
    const refreshed = await refreshBackendSession(currentSession);
    if (!refreshed) {
      return { user: null, farmerProfile: null, activeSession: null };
    }
    currentSession = refreshed;
    meRes = await fetchBackend('users/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${currentSession.accessToken}`,
        Accept: 'application/json',
      },
    });
  }

  if (!meRes.ok) {
    return { user: null, farmerProfile: null, activeSession: null };
  }

  const meJson = await parseJsonSafe<BackendEnvelope<Record<string, unknown>>>(meRes);
  const user = meJson?.data ?? null;
  if (!user) {
    return { user: null, farmerProfile: null, activeSession: null };
  }

  const resolvedRole = typeof user.role === 'string' ? user.role : currentSession.role;
  const resolvedId = typeof user.id === 'string' ? user.id : currentSession.userId;
  currentSession = {
    ...currentSession,
    role: resolvedRole,
    userId: resolvedId,
  };

  let farmerProfile: Record<string, unknown> | null = null;
  if (resolvedRole === 'farmer') {
    const profileRes = await fetchBackend('farmer/profile', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${currentSession.accessToken}`,
        Accept: 'application/json',
      },
    });
    if (profileRes.ok) {
      const profileJson =
        await parseJsonSafe<BackendEnvelope<Record<string, unknown>>>(profileRes);
      farmerProfile = profileJson?.data ?? null;
    }
  }

  return {
    user,
    farmerProfile,
    activeSession: currentSession,
  };
}

async function handleCsrf(req: NextRequest): Promise<NextResponse> {
  const res = noStoreJson({
    success: true,
    data: { csrf_token: '' },
    message: 'CSRF token ready',
  });
  const token = ensureCsrfCookie(res, req);
  return NextResponse.json(
    {
      success: true,
      data: { csrf_token: token },
      message: 'CSRF token ready',
    },
    {
      status: 200,
      headers: res.headers,
    }
  );
}

async function handleSession(req: NextRequest): Promise<NextResponse> {
  const session = readSessionFromRequest(req);
  if (!session) {
    const res = noStoreJson({
      success: true,
      data: {
        authenticated: false,
        user: null,
        farmer_profile: null,
      },
      message: 'No active session',
    });
    ensureCsrfCookie(res, req);
    return res;
  }

  try {
    const { user, farmerProfile, activeSession } =
      await fetchUserAndFarmerProfile(session);
    if (!user || !activeSession) {
      const res = noStoreJson({
        success: true,
        data: {
          authenticated: false,
          user: null,
          farmer_profile: null,
        },
        message: 'Session expired',
      });
      clearSessionCookies(res, req);
      ensureCsrfCookie(res, req);
      return res;
    }

    const res = noStoreJson({
      success: true,
      data: {
        authenticated: true,
        user,
        farmer_profile: farmerProfile,
      },
      message: 'Authenticated session active',
    });
    if (activeSession.accessToken !== session.accessToken) {
      writeSessionCookie(res, req, activeSession);
    }
    ensureCsrfCookie(res, req);
    return res;
  } catch {
    return noStoreJson(
      {
        success: false,
        message: 'Unable to verify session with backend service.',
      },
      { status: 502 }
    );
  }
}

async function handleLogin(
  req: NextRequest,
  endpointPath: 'auth/login' | 'farmer/auth/login'
): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson(
      { success: false, message: 'Invalid login payload.' },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetchBackend(endpointPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    const parsed = await parseJsonSafe<
      BackendEnvelope<{
        access_token?: string;
        refresh_token?: string;
        token_type?: string;
        expires_in?: number;
        user?: Record<string, unknown>;
        farmer_profile?: Record<string, unknown> | null;
      }>
    >(upstream);

    if (!upstream.ok) {
      return noStoreJson(
        parsed ?? { success: false, message: 'Login failed.' },
        { status: upstream.status }
      );
    }

    const accessToken = parsed?.data?.access_token;
    const refreshToken = parsed?.data?.refresh_token || '';
    const user = parsed?.data?.user;

    if (!accessToken || !user) {
      return noStoreJson(
        { success: false, message: 'Unexpected authentication response.' },
        { status: 502 }
      );
    }

    const role = typeof user.role === 'string' ? user.role : 'farmer';
    const userId = typeof user.id === 'string' ? user.id : '';

    let farmerProfile = parsed?.data?.farmer_profile ?? null;
    if (role === 'farmer' && !farmerProfile) {
      try {
        const profileRes = await fetchBackend('farmer/profile', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        });
        if (profileRes.ok) {
          const profileJson =
            await parseJsonSafe<BackendEnvelope<Record<string, unknown>>>(profileRes);
          farmerProfile = profileJson?.data ?? null;
        }
      } catch {
        farmerProfile = null;
      }
    }

    const sanitizedResponse = {
      success: parsed?.success ?? true,
      message: parsed?.message ?? 'Login successful',
      data: {
        token_type: parsed?.data?.token_type || 'bearer',
        expires_in: parsed?.data?.expires_in ?? 3600,
        user,
        farmer_profile: role === 'farmer' ? farmerProfile : null,
      },
    };

    const res = noStoreJson(sanitizedResponse, { status: 200 });
    writeSessionCookie(res, req, {
      accessToken,
      refreshToken,
      role,
      userId,
      updatedAt: Date.now(),
    });
    ensureCsrfCookie(res, req);
    return res;
  } catch {
    return noStoreJson(
      { success: false, message: 'Unable to reach authentication service.' },
      { status: 502 }
    );
  }
}

async function handleRefresh(req: NextRequest): Promise<NextResponse> {
  const session = readSessionFromRequest(req);
  if (!session) {
    const res = noStoreJson(
      { success: false, message: 'Session expired. Please sign in again.' },
      { status: 401 }
    );
    clearSessionCookies(res, req);
    return res;
  }

  const refreshed = await refreshBackendSession(session);
  if (!refreshed) {
    const res = noStoreJson(
      { success: false, message: 'Session expired. Please sign in again.' },
      { status: 401 }
    );
    clearSessionCookies(res, req);
    return res;
  }

  const res = noStoreJson({
    success: true,
    data: { refreshed: true },
    message: 'Token refreshed',
  });
  writeSessionCookie(res, req, refreshed);
  ensureCsrfCookie(res, req);
  return res;
}

async function handleLogout(req: NextRequest): Promise<NextResponse> {
  const session = readSessionFromRequest(req);
  if (session) {
    const logoutPath =
      session.role === 'farmer' ? 'farmer/auth/logout' : 'auth/logout';
    try {
      await fetchBackend(logoutPath, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
    } catch {
      // Clear browser session cookies even if upstream revoke fails
    }
  }

  const res = noStoreJson({
    success: true,
    data: { message: 'Logged out successfully' },
    message: 'Logged out successfully',
  });
  clearSessionCookies(res, req);
  ensureCsrfCookie(res, req);
  return res;
}

async function forwardProxy(
  req: NextRequest,
  joinedPath: string,
  rootPrefix: string
): Promise<NextResponse> {
  const session = readSessionFromRequest(req);

  if (rootPrefix === 'farmer') {
    if (!session) {
      return noStoreJson(
        { success: false, message: 'Authentication required. Please sign in.' },
        { status: 401 }
      );
    }
    if (session.role !== 'farmer') {
      return noStoreJson(
        {
          success: false,
          message: 'Access Denied: Farmer resources are restricted to farmer accounts.',
        },
        { status: 403 }
      );
    }
  } else if (
    rootPrefix === 'users' ||
    rootPrefix === 'events' ||
    joinedPath === 'auth/change-password'
  ) {
    if (!session) {
      return noStoreJson(
        { success: false, message: 'Authentication required. Please sign in.' },
        { status: 401 }
      );
    }
  }

  const query = req.nextUrl.search || '';
  const pathWithQuery = `${joinedPath}${query}`;

  let rawBody: ArrayBuffer | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 0) {
      rawBody = buf;
    }
  }

  const buildUpstreamHeaders = (accessToken?: string): HeadersInit => {
    const headers: Record<string, string> = {
      Accept: req.headers.get('accept') || 'application/json',
    };
    const contentType = req.headers.get('content-type');
    if (contentType) {
      headers['Content-Type'] = contentType;
    }
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }
    return headers;
  };

  try {
    let activeSession = session;
    let upstream = await fetchBackend(pathWithQuery, {
      method: req.method,
      headers: buildUpstreamHeaders(activeSession?.accessToken),
      body: rawBody,
    });

    if (upstream.status === 401 && activeSession?.refreshToken) {
      const refreshed = await refreshBackendSession(activeSession);
      if (refreshed) {
        activeSession = refreshed;
        upstream = await fetchBackend(pathWithQuery, {
          method: req.method,
          headers: buildUpstreamHeaders(activeSession.accessToken),
          body: rawBody,
        });
      } else {
        const res = noStoreJson(
          { success: false, message: 'Session expired. Please sign in again.' },
          { status: 401 }
        );
        clearSessionCookies(res, req);
        return res;
      }
    }

    const upstreamContentType = upstream.headers.get('content-type') || '';
    const isSseStream = upstreamContentType.includes('text/event-stream');

    const responseBody =
      upstream.status === 204
        ? undefined
        : isSseStream
        ? upstream.body
        : await upstream.arrayBuffer();

    const res = new NextResponse(responseBody, {
      status: upstream.status,
      headers: {
        ...(upstreamContentType ? { 'Content-Type': upstreamContentType } : {}),
        ...(isSseStream ? { Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } : {}),
        'Cache-Control':
          rootPrefix === 'public'
            ? upstream.headers.get('cache-control') || 'no-cache'
            : 'no-store, no-cache, must-revalidate',
      },
    });

    if (
      activeSession &&
      session &&
      activeSession.accessToken !== session.accessToken
    ) {
      writeSessionCookie(res, req, activeSession);
    }

    return res;
  } catch {
    return noStoreJson(
      {
        success: false,
        message: 'Unable to reach backend service. Please try again.',
      },
      { status: 502 }
    );
  }
}

async function handleRequest(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  const { path: segments } = await context.params;
  const joinedPath = sanitizePathSegments(segments);
  if (!joinedPath) {
    return noStoreJson(
      { success: false, message: 'Invalid or unsupported API path.' },
      { status: 404 }
    );
  }

  if (MUTATING_METHODS.has(req.method)) {
    const csrf = verifyOriginAndCsrf(req);
    if (!csrf.ok) {
      return noStoreJson(
        {
          success: false,
          message: 'CSRF validation failed. Please refresh and try again.',
        },
        { status: 403 }
      );
    }
  }

  if (req.method === 'GET' && joinedPath === 'auth/csrf') {
    return handleCsrf(req);
  }
  if (req.method === 'GET' && joinedPath === 'auth/session') {
    return handleSession(req);
  }
  if (
    req.method === 'POST' &&
    (joinedPath === 'auth/login' || joinedPath === 'farmer/auth/login')
  ) {
    return handleLogin(req, joinedPath);
  }
  if (
    req.method === 'POST' &&
    (joinedPath === 'auth/refresh' || joinedPath === 'farmer/auth/refresh')
  ) {
    return handleRefresh(req);
  }
  if (
    req.method === 'POST' &&
    (joinedPath === 'auth/logout' || joinedPath === 'farmer/auth/logout')
  ) {
    return handleLogout(req);
  }

  return forwardProxy(req, joinedPath, segments[0]);
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
export const HEAD = handleRequest;
