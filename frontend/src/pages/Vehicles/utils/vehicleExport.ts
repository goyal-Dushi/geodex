import type { Vehicle } from '@/common/types/api.types';

/**
 * Exports filtered fleet vehicles to a timestamped CSV file.
 */
export function exportVehiclesCsv(vehicles: Vehicle[]): void {
  const headers = [
    'id',
    'vehicle_number',
    'driver_name',
    'vehicle_type',
    'phone',
    'status',
    'last_latitude',
    'last_longitude',
    'last_updated_at',
  ];
  const rows = vehicles.map((v) =>
    [
      v.id,
      v.vehicle_number,
      v.driver_name,
      v.vehicle_type,
      v.phone,
      v.status,
      v.last_latitude ?? '',
      v.last_longitude ?? '',
      v.last_updated_at ?? '',
    ]
      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
      .join(','),
  );
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `geodex-vehicles-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
