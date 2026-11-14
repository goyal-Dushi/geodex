import { useCallback } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { fetchAuthSession } from 'aws-amplify/auth';
import { apiClient } from '@/common/utils/apiClient';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Request options for cached GET queries managed by TanStack Query.
 */
export interface HttpGetOptions {
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  queryKey?: QueryKey;
  forceRefetch?: boolean;
  staleTime?: number;
  retry?: number | boolean;
  skipCache?: boolean;
}

/**
 * Mutation options for POST, PUT, and DELETE requests.
 */
export interface HttpMutationOptions {
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  invalidateKeys?: QueryKey[];
}

/**
 * Custom centralized HTTP hook exporting `get`, `post`, `put`, and `delete` methods.
 *
 * Capabilities:
 * - Powered by TanStack Query: GET operations deduplicate in-flight requests, cache
 *   results indefinitely (`staleTime: Infinity`), and retry at most twice on error.
 * - Automatic User ID Attachment: Every POST request automatically injects the authenticated
 *   operator's Cognito `sub` (or stored `userId`) into both the payload body (`user_id`)
 *   and the `X-User-ID` HTTP header for backend queries.
 * - Query Invalidation: Mutations automatically invalidate related TanStack query keys.
 *
 * @example
 * const { get, post, put, delete: del } = useHTTP();
 * const res = await get<ApiResponse<Geofence[]>>('/geofences');
 * await post<ApiResponse<Geofence>>('/geofences', payload, { invalidateKeys: [['geofences']] });
 */
export function useHTTP() {
  const queryClient = useQueryClient();

  /** Resolves the authenticated user ID from Zustand or Cognito session fallback. */
  const resolveUserId = useCallback(async (): Promise<string | null> => {
    const stored = useAuthStore.getState().userId;
    if (stored) return stored;
    try {
      const session = await fetchAuthSession();
      return (session.tokens?.accessToken?.payload?.sub as string | undefined) ?? null;
    } catch {
      return null;
    }
  }, []);

  const get = useCallback(
    async <T = unknown>(url: string, options?: HttpGetOptions): Promise<T> => {
      const fetchFn = async () => {
        const res = await apiClient.get<T>(url, {
          params: options?.params,
          headers: options?.headers,
        });
        return res.data;
      };

      if (options?.skipCache) {
        return fetchFn();
      }

      const qKey = options?.queryKey ?? [url, options?.params];

      if (options?.forceRefetch) {
        return queryClient.fetchQuery<T>({
          queryKey: qKey,
          queryFn: fetchFn,
          staleTime: options?.staleTime,
          retry: options?.retry ?? 2,
        });
      }

      return queryClient.ensureQueryData<T>({
        queryKey: qKey,
        queryFn: fetchFn,
        staleTime: options?.staleTime,
        retry: options?.retry ?? 2,
      });
    },
    [queryClient],
  );

  const post = useCallback(
    async <T = unknown, D = unknown>(
      url: string,
      data?: D,
      options?: HttpMutationOptions,
    ): Promise<T> => {
      const userId = await resolveUserId();

      let payload: unknown = data;
      if (
        userId &&
        payload &&
        typeof payload === 'object' &&
        !Array.isArray(payload) &&
        !(payload instanceof FormData)
      ) {
        payload = {
          user_id: userId,
          ...payload,
        };
      }

      const res = await apiClient.post<T>(url, payload, {
        params: options?.params,
        headers: {
          ...(userId ? { 'X-User-ID': userId } : {}),
          ...options?.headers,
        },
      });

      if (options?.invalidateKeys?.length) {
        await Promise.all(
          options.invalidateKeys.map((key) =>
            queryClient.invalidateQueries({ queryKey: key }),
          ),
        );
      }

      return res.data;
    },
    [queryClient, resolveUserId],
  );

  const put = useCallback(
    async <T = unknown, D = unknown>(
      url: string,
      data?: D,
      options?: HttpMutationOptions,
    ): Promise<T> => {
      const res = await apiClient.put<T>(url, data, {
        params: options?.params,
        headers: options?.headers,
      });

      if (options?.invalidateKeys?.length) {
        await Promise.all(
          options.invalidateKeys.map((key) =>
            queryClient.invalidateQueries({ queryKey: key }),
          ),
        );
      }

      return res.data;
    },
    [queryClient],
  );

  const del = useCallback(
    async <T = unknown>(url: string, options?: HttpMutationOptions): Promise<T> => {
      const res = await apiClient.delete<T>(url, {
        params: options?.params,
        headers: options?.headers,
      });

      if (options?.invalidateKeys?.length) {
        await Promise.all(
          options.invalidateKeys.map((key) =>
            queryClient.invalidateQueries({ queryKey: key }),
          ),
        );
      }

      return res.data;
    },
    [queryClient],
  );

  return {
    get,
    post,
    put,
    delete: del,
  };
}
