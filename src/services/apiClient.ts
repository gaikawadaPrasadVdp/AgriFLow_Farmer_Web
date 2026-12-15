import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const RAW_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  '/api/v1'
).replace(/\/+$/, '');

export const API_BASE_URL =
  RAW_API_BASE_URL.endsWith('/api/v1') || RAW_API_BASE_URL === '/api/v1'
    ? RAW_API_BASE_URL
    : `${RAW_API_BASE_URL}/api/v1`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
  withCredentials: true, // HttpOnly cookie session handling
});

const LEGACY_TOKEN_KEY = 'agriflow_access_token';
const LEGACY_REFRESH_TOKEN_KEY = 'agriflow_refresh_token';
const LEGACY_USER_KEY = 'agriflow_farmer_user';
const LEGACY_PROFILE_KEY = 'agriflow_farmer_profile';

export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('agriflow_csrf_token='));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

let csrfPromise: Promise<string | null> | null = null;

export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfToken();
  if (existing) return existing;
  if (typeof window === 'undefined') return null;

  if (!csrfPromise) {
    csrfPromise = axios
      .get<{ data?: { csrf_token?: string } }>(`${API_BASE_URL}/auth/csrf`, {
        withCredentials: true,
      })
      .then((res) => getCsrfToken() || res.data?.data?.csrf_token || null)
      .catch(() => getCsrfToken())
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

export const clearStoredAuth = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
  localStorage.removeItem(LEGACY_USER_KEY);
  localStorage.removeItem(LEGACY_PROFILE_KEY);
};

// Request Interceptor: rely on HttpOnly cookies + attach double-submit CSRF token on mutations
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }
    const method = (config.method || 'get').toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const csrf = getCsrfToken() || (await ensureCsrfToken());
      if (csrf && config.headers) {
        config.headers['X-CSRF-Token'] = csrf;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401 & Silent HttpOnly Cookie Refresh
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(true);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      if (
        originalRequest.url?.includes('/auth/login') ||
        originalRequest.url?.includes('/auth/refresh') ||
        originalRequest.url?.includes('/auth/session') ||
        originalRequest.url?.includes('/auth/csrf')
      ) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => apiClient(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const csrf = getCsrfToken() || (await ensureCsrfToken());
        await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          {
            withCredentials: true,
            headers: {
              'Content-Type': 'application/json',
              ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
            },
          }
        );

        processQueue(null);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr);
        clearStoredAuth();
        if (typeof window !== 'undefined') {
          const path = window.location.pathname;
          const publicPaths = new Set([
            '/',
            '/about',
            '/contact',
            '/seeds',
            '/seeds-catalog',
            '/market-rates',
            '/help',
            '/privacy',
            '/terms',
            '/services',
            '/register',
            '/forgot-password',
            '/login',
          ]);
          if (!publicPaths.has(path) && !path.startsWith('/login')) {
            window.location.href = '/login?session_expired=true';
          }
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
