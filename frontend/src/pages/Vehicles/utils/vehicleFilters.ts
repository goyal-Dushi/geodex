import type { EntityStatus, Vehicle, VehicleType } from '@/common/types/api.types';

/**
 * Filters a vehicle roster by type, status, and free-text query across plate number,
 * driver name, and phone number.
 *
 * @example
 * const visible = filterVehicles(vehicles, 'truck', 'active', 'ramesh');
 */
export function filterVehicles(
  vehicles: Vehicle[],
  typeFilter: 'all' | VehicleType,
  statusFilter: 'all' | EntityStatus,
  searchQuery: string,
): Vehicle[] {
  const q = searchQuery.trim().toLowerCase();
  return vehicles.filter((v) => {
    if (typeFilter !== 'all' && v.vehicle_type !== typeFilter) return false;
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (!q) return true;
    return (
      v.vehicle_number.toLowerCase().includes(q) ||
      v.driver_name.toLowerCase().includes(q) ||
      v.phone.toLowerCase().includes(q)
    );
  });
}
