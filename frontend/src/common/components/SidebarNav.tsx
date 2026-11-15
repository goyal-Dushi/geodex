import { useState } from 'react';
import {
  History,
  LogOut,
  Radar,
  Shield,
  Truck,
  User,
  Zap,
} from 'lucide-react';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { SidebarNavItem } from '@/common/components/SidebarNavItem';
import { useAuth } from '@/common/hooks/useAuth';
import { useAppStore } from '@/store/useAppStore';

interface SidebarNavProps {
  onNavigate?: () => void;
}

/**
 * Persistent left navigation rail matching the Stitch GEODEX console layout.
 * Displays live entity counts from `useAppStore` and operator sign-out controls.
 */
export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const { email, name, logout } = useAuth();
  const wsConnected = useAppStore((s) => s.wsConnected);
  const geofenceCount = useAppStore((s) => s.geofences.length);
  const vehicleCount = useAppStore((s) => s.vehicles.length);
  const alertRuleCount = useAppStore((s) => s.alertRules.length);
  const unreadAlertCount = useAppStore((s) => s.unreadAlertCount);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
    } finally {
      setIsSigningOut(false);
      setConfirmSignOutOpen(false);
    }
  };

  return (
    <aside className="flex h-full w-64 flex-col border-r border-surface-stroke bg-surface-container-lowest">
      <div className="flex h-14 items-center gap-3 border-b border-surface-stroke bg-surface-container-low px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high text-primary">
          <Radar className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-wide text-text-primary uppercase">
            GEODEX
          </p>
          <p className="truncate text-[11px] text-text-secondary">
            Geofence Intelligence
          </p>
        </div>
      </div>

      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between rounded-lg border border-surface-stroke bg-surface-container-low px-2.5 py-1.5">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-tertiary animate-pulse' : 'bg-amber-400'
                }`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-on-surface-variant">
              {wsConnected ? 'System Online' : 'Stream Standby'}
            </span>
          </div>
          <span
            className={`font-mono text-[10px] font-semibold ${wsConnected ? 'text-tertiary' : 'text-amber-400'
              }`}
          >
            {wsConnected ? 'LIVE' : 'CONNECTING'}
          </span>
        </div>
      </div>

      <nav aria-label="Primary" className="flex-1 space-y-1 px-3 py-1">
        <SidebarNavItem
          to="/"
          label="Command Center"
          icon={Radar}
          onNavigate={onNavigate}
        />
        <SidebarNavItem
          to="/geofences"
          label="Geofences & Zones"
          icon={Shield}
          badgeText={String(geofenceCount)}
          badgeVariant="tertiary"
          onNavigate={onNavigate}
        />
        <SidebarNavItem
          to="/vehicles"
          label="Vehicle Fleet"
          icon={Truck}
          badgeText={String(vehicleCount)}
          badgeVariant="secondary"
          onNavigate={onNavigate}
        />
        <SidebarNavItem
          to="/alerts"
          label="Alert Rules"
          icon={Zap}
          badgeText={String(alertRuleCount)}
          badgeVariant="neutral"
          onNavigate={onNavigate}
        />
        <SidebarNavItem
          to="/violations"
          label="Violation History"
          icon={History}
          showAlertDot={unreadAlertCount > 0}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="border-t border-surface-stroke p-3">
        <div className="flex flex-col gap-2.5 rounded-lg border border-surface-stroke bg-surface-container-low p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-text-primary">
                {name || email || 'Operator'}
              </p>
              <p className="truncate font-mono text-[10px] text-text-secondary">
                {email || 'Cognito Session'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-surface-stroke pt-2">
            <button
              type="button"
              onClick={() => setConfirmSignOutOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-text-secondary transition-colors hover:text-text-primary"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOutOpen}
        title="Sign out of GEODEX?"
        description="You will be disconnected from the live telemetry stream and returned to the sign-in screen."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        isSubmitting={isSigningOut}
        onConfirm={() => void handleConfirmSignOut()}
        onCancel={() => {
          if (!isSigningOut) setConfirmSignOutOpen(false);
        }}
      />
    </aside>
  );
}
