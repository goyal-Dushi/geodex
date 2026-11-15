import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useGeofencesQuery } from '@/common/hooks/useFleetQueries';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { EntityStatus, Geofence, GeofenceCategory, LatLonTuple } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { autoClosePolygon, validatePolygonCoordinates } from '@/common/utils/polygonValidation';
import { persistGeofenceDelete, persistGeofenceMutation } from '@/pages/Geofences/utils/geofenceMutations';
import { useAppStore } from '@/store/useAppStore';

export type GeofencePanelMode = 'view' | 'create' | 'edit';
export type CategoryFilter = 'all' | GeofenceCategory;

/**
 * Page-scoped hook encapsulating filter, selection, polygon editing, and CRUD state
 * for the Geofences & No-Entry Blockers Manager (`/geofences`).
 */
export function useGeofencesPage() {
  const { post, put, delete: del } = useHTTP();
  const { data: queryGeofences, isLoading } = useGeofencesQuery();
  const storeGeofences = useAppStore((s) => s.geofences);
  const geofences = queryGeofences ?? storeGeofences;
  const autoDeflectBlockers = useAppStore((s) => s.autoDeflectBlockers);
  const setAutoDeflectBlocker = useAppStore((s) => s.setAutoDeflectBlocker);
  const addGeofence = useAppStore((s) => s.addGeofence);
  const updateGeofenceLocal = useAppStore((s) => s.updateGeofenceLocal);
  const removeGeofenceLocal = useAppStore((s) => s.removeGeofenceLocal);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [panelMode, setPanelMode] = useState<GeofencePanelMode>('create');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Geofence | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GeofenceCategory>('delivery_zone');
  const [status, setStatus] = useState<EntityStatus>('active');
  const [draftCoords, setDraftCoords] = useState<LatLonTuple[]>([]);
  const [draftAutoDeflect, setDraftAutoDeflect] = useState(false);

  const filteredGeofences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return geofences.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
    });
  }, [geofences, categoryFilter, searchQuery]);

  const selectedGeofence = useMemo(
    () => geofences.find((g) => g.id === selectedId) ?? null,
    [geofences, selectedId],
  );

  const validation = useMemo(() => validatePolygonCoordinates(draftCoords), [draftCoords]);

  const startView = useCallback((gf: Geofence) => {
    setSelectedId(gf.id);
    setPanelMode('view');
  }, []);

  const startCreate = useCallback(() => {
    setSelectedId(null);
    setPanelMode('create');
    setName('');
    setDescription('');
    setCategory('delivery_zone');
    setStatus('active');
    setDraftCoords([]);
    setDraftAutoDeflect(false);
  }, []);

  const startEdit = useCallback(
    (gf: Geofence) => {
      setSelectedId(gf.id);
      setPanelMode('edit');
      setName(gf.name);
      setDescription(gf.description);
      setCategory(gf.category);
      setStatus(gf.status);
      setDraftCoords(gf.coordinates.map((pt) => [...pt] as LatLonTuple));
      setDraftAutoDeflect(Boolean(autoDeflectBlockers[gf.id]));
    },
    [autoDeflectBlockers],
  );

  const handleAutoClose = useCallback(() => {
    setDraftCoords((prev) => autoClosePolygon(prev));
  }, []);

  const saveGeofence = useCallback(async () => {
    if (!name.trim()) {
      toast.error('Zone name is required.');
      return;
    }
    const closed = autoClosePolygon(draftCoords);
    setDraftCoords(closed);
    const check = validatePolygonCoordinates(closed);
    if (!check.valid) {
      toast.error(check.errors[0] ?? 'Polygon geometry is invalid.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        category,
        coordinates: closed,
        status,
      };
      const result = await persistGeofenceMutation(
        { post, put },
        panelMode === 'edit' ? 'edit' : 'create',
        payload,
        selectedGeofence,
      );
      if (panelMode === 'edit') updateGeofenceLocal(result.geofence);
      else addGeofence(result.geofence);

      setAutoDeflectBlocker(result.geofence.id, category === 'restricted_zone' && draftAutoDeflect);
      setSelectedId(result.geofence.id);
      setPanelMode('view');
      if (result.localOnly) {
        toast.warning('Updated in local session only — implement PUT /geofences/{id} on backend.');
      } else {
        toast.success(`Geofence "${result.geofence.name}" saved.`);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save geofence.'));
    } finally {
      setIsSubmitting(false);
    }
  }, [name, description, category, status, draftCoords, draftAutoDeflect, panelMode, selectedGeofence, addGeofence, updateGeofenceLocal, setAutoDeflectBlocker]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      const { localOnly } = await persistGeofenceDelete({ delete: del }, deleteTarget.id);
      removeGeofenceLocal(deleteTarget.id);
      if (selectedId === deleteTarget.id) startCreate();
      if (localOnly) {
        toast.warning('Removed in local session only — implement DELETE /geofences/{id} on backend.');
      } else {
        toast.success(`Deleted "${deleteTarget.name}".`);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete geofence.'));
    } finally {
      setIsSubmitting(false);
      setDeleteTarget(null);
    }
  }, [deleteTarget, selectedId, removeGeofenceLocal, startCreate]);

  return {
    geofences, filteredGeofences, isLoading, categoryFilter, setCategoryFilter, searchQuery,
    setSearchQuery, panelMode, selectedGeofence, deleteTarget, setDeleteTarget, isSubmitting,
    name, setName, description, setDescription, category, setCategory, status, setStatus,
    draftCoords, setDraftCoords, draftAutoDeflect, setDraftAutoDeflect, validation,
    autoDeflectBlockers, setAutoDeflectBlocker, startView, startCreate, startEdit,
    handleAutoClose, saveGeofence, confirmDelete,
  };
}
