import { useState } from 'react';
import type { VehicleType } from '@/common/types/api.types';

interface RegisterVehiclePanelProps {
  duplicateError: string | null;
  isSubmitting: boolean;
  onClearDuplicateError: () => void;
  onSubmit: (payload: {
    vehicle_number: string;
    driver_name: string;
    vehicle_type: VehicleType;
    phone: string;
  }) => Promise<boolean>;
  onCancel: () => void;
}

/**
 * Inline collapsible card for registering a new fleet vehicle (`POST /vehicles`),
 * displaying an inline error banner if the backend returns `409 DUPLICATE_VEHICLE`.
 */
export function RegisterVehiclePanel({
  duplicateError,
  isSubmitting,
  onClearDuplicateError,
  onSubmit,
  onCancel,
}: RegisterVehiclePanelProps) {
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('truck');
  const [phone, setPhone] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      vehicle_number: vehicleNumber.trim().toUpperCase(),
      driver_name: driverName.trim(),
      vehicle_type: vehicleType,
      phone: phone.trim(),
    });
    if (ok) {
      setVehicleNumber('');
      setDriverName('');
      setPhone('');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-primary/40 bg-surface-card p-4 shadow-lg"
    >
      <h2 className="text-sm font-semibold text-text-primary">Register New Fleet Vehicle</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="reg-vnum" className="block text-[11px] font-medium text-text-secondary">
            Vehicle Number
          </label>
          <input
            id="reg-vnum"
            type="text"
            required
            value={vehicleNumber}
            onChange={(e) => {
              onClearDuplicateError();
              setVehicleNumber(e.target.value);
            }}
            placeholder="KA-01-AB-1234"
            aria-invalid={Boolean(duplicateError)}
            className={`mt-1 w-full rounded-md border bg-bg-primary px-2.5 py-1.5 font-mono text-xs uppercase text-text-primary ${
              duplicateError ? 'border-red-500' : 'border-surface-stroke'
            }`}
          />
          {duplicateError && (
            <p role="alert" className="mt-1 text-[11px] text-[#FCA5A5]">
              {duplicateError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-driver" className="block text-[11px] font-medium text-text-secondary">
            Driver Name
          </label>
          <input
            id="reg-driver"
            type="text"
            required
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            placeholder="Rohan Verma"
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          />
        </div>

        <div>
          <label htmlFor="reg-type" className="block text-[11px] font-medium text-text-secondary">
            Vehicle Type
          </label>
          <select
            id="reg-type"
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="truck">Truck</option>
            <option value="van">Van</option>
            <option value="car">Car</option>
            <option value="motorcycle">Motorcycle</option>
          </select>
        </div>

        <div>
          <label htmlFor="reg-phone" className="block text-[11px] font-medium text-text-secondary">
            Phone Number
          </label>
          <input
            id="reg-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91-9876543210"
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary"
          />
        </div>
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-surface-stroke px-3 py-1.5 text-xs text-text-secondary hover:bg-surface-hover"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary disabled:opacity-50"
        >
          {isSubmitting ? 'Registering...' : 'Save Vehicle'}
        </button>
      </div>
    </form>
  );
}
