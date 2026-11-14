import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { LiveAlertDrawer } from '@/common/components/LiveAlertDrawer';
import { SidebarNav } from '@/common/components/SidebarNav';
import { TelemetryHeader } from '@/common/components/TelemetryHeader';
import { useAlertSocket } from '@/common/hooks/useAlertSocket';
import { useFleetData } from '@/common/hooks/useFleetData';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Command Center & Simulation',
  '/geofences': 'Geofences & Safety Zones',
  '/vehicles': 'Vehicle Fleet & Routes',
  '/alerts': 'Alert Configuration Rules',
  '/violations': 'Violation & Event History',
};

/**
 * Global authenticated application shell wrapping all 5 operational console routes.
 * Initializes the WebSocket alert stream (`useAlertSocket`), loads shared fleet state
 * (`useFleetData`), updates the document `<title>`, and provides responsive navigation.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useAlertSocket();
  useFleetData(true);

  const pageTitle = ROUTE_TITLES[pathname] ?? 'Operations Console';

  useEffect(() => {
    document.title = `${pageTitle} | GEODEX`;
  }, [pageTitle]);

  return (
    <div className="flex min-h-screen bg-canvas-base text-on-surface">
      <a
        href="#main-content"
        className="visually-hidden fixed top-2 left-2 z-50 rounded-sm bg-primary-accent px-3 py-1.5 text-xs font-semibold text-white"
      >
        Skip to main content
      </a>

      {/* Desktop fixed left rail */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block">
        <SidebarNav />
      </div>

      {/* Mobile off-canvas sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="relative flex">
            <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 rounded-sm p-1 text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <TelemetryHeader
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main id="main-content" tabIndex={-1} className="flex-1">
          <Outlet />
        </main>
      </div>

      <LiveAlertDrawer />
    </div>
  );
}
