import axios from 'axios';
import type { CreateGeofenceRequest, Geofence } from '@/common/types/api.types';
import { createGeofence, deleteGeofence, updateGeofence } from '@/common/utils/apiServices';

/**
 * Executes create or update geofence requests, returning whether persistence occurred
 * on the backend (`persisted: true`) or fell back to session-local state on HTTP 404/405.
 */
export async function persistGeofenceMutation(
  mode: 'create' | 'edit',
  payload: CreateGeofenceRequest,
  existing: Geofence | null,
): Promise<{ geofence: Geofence; localOnly: boolean }> {
  if (mode === 'edit' && existing) {
    try {
      const res = await updateGeofence(existing.id, payload);
      return { geofence: res.data, localOnly: false };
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

  const res = await createGeofence(payload);
  return { geofence: res.data, localOnly: false };
}

/**
 * Calls `DELETE /geofences/{id}` and reports whether the deletion was session-local (404/405).
 */
export async function persistGeofenceDelete(id: string): Promise<{ localOnly: boolean }> {
  try {
    await deleteGeofence(id);
    return { localOnly: false };
  } catch (err) {
    if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
      return { localOnly: true };
    }
    throw err;
  }
}
