import type { ViolationRecord } from '@/common/types/api.types';

/**
 * Triggers a client-side file download for the currently loaded violation history records.
 *
 * @example
 * exportViolationsAsCsv(violations);
 */
export function exportViolationsAsCsv(records: ViolationRecord[]): void {
  const headers = [
    'id',
    'event_id',
    'vehicle_number',
    'driver_name',
    'vehicle_type',
    'geofence_name',
    'geofence_category',
    'event_type',
    'latitude',
    'longitude',
    'timestamp',
  ];
  const rows = records.map((r) =>
    [
      r.id,
      r.event_id,
      r.vehicle_number,
      r.driver_name ?? '',
      r.vehicle_type ?? '',
      r.geofence_name,
      r.geofence_category ?? '',
      r.event_type,
      r.latitude,
      r.longitude,
      r.timestamp || r.recorded_at || '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(','),
  );
  triggerBlobDownload([headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8;', 'csv');
}

/**
 * Downloads loaded violation records formatted as pretty-printed JSON.
 */
export function exportViolationsAsJson(records: ViolationRecord[]): void {
  triggerBlobDownload(JSON.stringify(records, null, 2), 'application/json', 'json');
}

function triggerBlobDownload(content: string, mimeType: string, ext: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `geodex-violations-${Date.now()}.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}
