import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { fetchAuthSession } from 'aws-amplify/auth';
import { useAuthStore } from '@/store/useAuthStore';
import { useAppStore } from '@/store/useAppStore';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/**
 * Resolves the REST API base URL from Vite environment variables.
 */
export function getApiBaseUrl(): string {
  const raw =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    'http://localhost:8080';
  return raw.replace(/\/+$/, '');
}

/**
 * Shared Axios HTTP client configured for the GEODEX Go backend.
 *
 * Middleware behavior:
 * 1. **Request**: Reads `accessToken` and `userId` (`cognito_sub`) from `useAuthStore`
 *    (falling back to `fetchAuthSession()`) and injects `Authorization: Bearer <token>`
 *    and `X-User-ID: <sub_id>` on every outgoing client request.
 * 2. **Response**: Captures `time_ns` from both success and error envelopes into `useAppStore`.
 * 3. **401 Recovery**: Forces a single Cognito token refresh and retries once; if refresh
 *    fails, clears the local session so `ProtectedRoute` redirects to `/auth`.
 *
 * @example
 * const res = await apiClient.get<ApiResponse<Geofence[]>>('/geofences');
 */
export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  let { accessToken, userId } = useAuthStore.getState();

  if (!accessToken || !userId) {
    try {
      const session = await fetchAuthSession();
      const token = session.tokens?.accessToken?.toString() ?? null;
      const sub = (session.tokens?.accessToken?.payload?.sub as string | undefined) ?? null;
      if (token && sub) {
        accessToken = token;
        userId = sub;
      }
    } catch {
      // Unauthenticated request (e.g., initial public health check before login)
    }
  }

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (userId) {
    config.headers['X-User-ID'] = userId;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const timeNs = (response.data as { time_ns?: string } | undefined)?.time_ns;
    if (timeNs) {
      useAppStore.getState().setLastTimeNs(timeNs);
    }
    return response;
  },
  async (error: AxiosError<{ time_ns?: string; error?: string }>) => {
    const timeNs = error.response?.data?.time_ns;
    if (timeNs) {
      useAppStore.getState().setLastTimeNs(timeNs);
    }

    const originalRequest = error.config as RetryableRequestConfig | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshed = await fetchAuthSession({ forceRefresh: true });
        const newToken = refreshed.tokens?.accessToken?.toString();
        const sub = refreshed.tokens?.accessToken?.payload?.sub as string | undefined;

        if (newToken && sub) {
          const authState = useAuthStore.getState();
          authState.setSession({
            userId: sub,
            email: authState.email,
            name: authState.name,
            accessToken: newToken,
          });
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          originalRequest.headers['X-User-ID'] = sub;
          return apiClient(originalRequest);
        }
      } catch {
        useAuthStore.getState().clearSession();
      }
      useAuthStore.getState().clearSession();
    }

    return Promise.reject(error);
  },
);

/**
 * Extracts a human-readable error message from an Axios or generic error.
 */
export function extractApiError(err: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError<{ error?: string }>(err)) {
    return err.response?.data?.error || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
