import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Route guard protecting authenticated console pages.
 * Renders a minimal loading indicator during initial Cognito session hydration,
 * and redirects unauthenticated visitors to `/auth`.
 */
export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitializing = useAuthStore((s) => s.isInitializing);

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas-base text-xs text-text-secondary">
        <div className="flex items-center gap-2.5 rounded-lg border border-surface-stroke bg-surface-card px-4 py-3">
          <span className="h-2 w-2 animate-pulse rounded-full bg-primary-accent" />
          <span className="font-mono">Verifying Cognito session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  return <Outlet />;
}
