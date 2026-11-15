import axios from 'axios';
import type { ApiResponse, CreateGeofenceRequest, Geofence } from '@/common/types/api.types';

export interface HttpMutationClient {
  post: <T = unknown, D = unknown>(url: string, data?: D, options?: any) => Promise<T>;
  put: <T = unknown, D = unknown>(url: string, data?: D, options?: any) => Promise<T>;
  delete: <T = unknown>(url: string, options?: any) => Promise<T>;
}

/**
 * Executes create or update geofence requests via `useHTTP` methods, returning whether
 * persistence occurred on the backend (`persisted: true`) or fell back to session-local state on HTTP 404/405.
 */
export async function persistGeofenceMutation(
  http: Pick<HttpMutationClient, 'post' | 'put'>,
  mode: 'create' | 'edit',
  payload: CreateGeofenceRequest,
  existing: Geofence | null,
): Promise<{ geofence: Geofence; localOnly: boolean }> {
  if (mode === 'edit' && existing) {
    try {
      const res = await http.put<ApiResponse<Geofence>>(
        `/geofences/${existing.id}`,
        payload,
        { invalidateKeys: [['geofences']] },
      );
      const gf = (res as unknown as { data?: Geofence })?.data ?? (res as unknown as Geofence);
      return { geofence: gf, localOnly: false };
    } catch (err) {
      if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
        return {
          geofence: { ...existing, ...payload, description: payload.description ?? '' },
          localOnly: true,
        };
      }
      throw err;
    }
  }

  const res = await http.post<ApiResponse<Geofence>>('/geofences', payload, {
    invalidateKeys: [['geofences']],
  });
  const gf = (res as unknown as { data?: Geofence })?.data ?? (res as unknown as Geofence);
  return { geofence: gf, localOnly: false };
}

/**
 * Calls `DELETE /geofences/{id}` via `useHTTP` and reports whether the deletion was session-local (404/405).
 */
export async function persistGeofenceDelete(
  http: Pick<HttpMutationClient, 'delete'>,
  id: string,
): Promise<{ localOnly: boolean }> {
  try {
    await http.delete(`/geofences/${id}`, {
      invalidateKeys: [['geofences']],
    });
    return { localOnly: false };
  } catch (err) {
    if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
      return { localOnly: true };
    }
    throw err;
  }
}
