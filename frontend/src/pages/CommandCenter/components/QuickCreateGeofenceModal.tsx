import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { ApiResponse, Geofence, GeofenceCategory, LatLonTuple } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { autoClosePolygon, validatePolygonCoordinates } from '@/common/utils/polygonValidation';
import { useAppStore } from '@/store/useAppStore';

interface QuickCreateGeofenceModalProps {
  coordinates: LatLonTuple[] | null;
  onClose: () => void;
}

/**
 * Native `<dialog>` modal opened right after drawing a polygon on the Command Center map.
 * Auto-closes `[lat, lon][]` coordinates, validates polygon geometry, and posts to `POST /geofences`.
 */
export function QuickCreateGeofenceModal({ coordinates, onClose }: QuickCreateGeofenceModalProps) {
  const { post } = useHTTP();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const addGeofence = useAppStore((s) => s.addGeofence);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GeofenceCategory>('delivery_zone');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const open = Boolean(coordinates && coordinates.length >= 3);
  const closedCoords = coordinates ? autoClosePolygon(coordinates) : [];
  const validation = validatePolygonCoordinates(closedCoords);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid || !name.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await post<ApiResponse<Geofence>>(
        '/geofences',
        {
          name: name.trim(),
          description: description.trim() || undefined,
          category,
          coordinates: closedCoords,
          status: 'active',
        },
        { invalidateKeys: [['geofences']] },
      );
      const created =
        (res as unknown as { data?: Geofence })?.data ?? (res as unknown as Geofence);
      addGeofence(created);
      toast.success(`Geofence "${created.name}" created.`);
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create geofence.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-full max-w-md rounded-lg border border-surface-stroke bg-surface-card p-5 text-on-surface shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-surface-stroke pb-3">
        <h2 id={titleId} className="text-sm font-semibold text-text-primary">
          Save Drawn Geofence ({closedCoords.length} vertices)
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label htmlFor="quick-gf-name" className="block text-xs font-medium text-text-secondary">
            Zone Name
          </label>
          <input
            id="quick-gf-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sector 18 Warehouse"
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs text-text-primary"
          />
        </div>

        <div>
          <label htmlFor="quick-gf-category" className="block text-xs font-medium text-text-secondary">
            Category
          </label>
          <select
            id="quick-gf-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as GeofenceCategory)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs text-text-primary"
          >
            <option value="delivery_zone">Delivery Zone</option>
            <option value="restricted_zone">Restricted Zone (No-Entry)</option>
            <option value="toll_zone">Toll Zone</option>
            <option value="customer_area">Customer Area</option>
          </select>
        </div>

        <div>
          <label htmlFor="quick-gf-desc" className="block text-xs font-medium text-text-secondary">
            Description (optional)
          </label>
          <input
            id="quick-gf-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes for fleet operators"
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs text-text-primary"
          />
        </div>

        {!validation.valid && (
          <p role="alert" className="text-xs text-[#FCA5A5]">
            {validation.errors[0]}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-surface-stroke px-3 py-1.5 text-xs text-text-secondary hover:bg-surface-hover"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={!validation.valid || !name.trim() || isSubmitting}
            className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Create Geofence'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
