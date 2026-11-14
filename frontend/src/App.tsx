import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppShell } from '@/common/components/AppShell';
import { ProtectedRoute } from '@/common/components/ProtectedRoute';
import { useAuth } from '@/common/hooks/useAuth';
import { configureAmplify } from '@/common/utils/amplifyConfig';
import { queryClient } from '@/common/utils/queryClient';
import { AlertRulesPage } from '@/pages/AlertRules/AlertRulesPage';
import { AuthPage } from '@/pages/Auth/AuthPage';
import { CommandCenterPage } from '@/pages/CommandCenter/CommandCenterPage';
import { GeofencesPage } from '@/pages/Geofences/GeofencesPage';
import { VehiclesPage } from '@/pages/Vehicles/VehiclesPage';
import { ViolationsPage } from '@/pages/Violations/ViolationsPage';

configureAmplify();

/**
 * Root application router configuring AWS Cognito session hydration, dark Sonner toasts,
 * TanStack Query provider, public `/auth` entry, and the 5 protected console pages.
 */
export function App() {
  useAuth();

  return (
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <Toaster theme="dark" position="top-right" richColors />
            <Routes>
              <Route path="/auth" element={<AuthPage />} />

                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/" element={<CommandCenterPage />} />
                      <Route path="/geofences" element={<GeofencesPage />} />
                      <Route path="/vehicles" element={<VehiclesPage />} />
                      <Route path="/alerts" element={<AlertRulesPage />} />
                      <Route path="/violations" element={<ViolationsPage />} />
                    </Route>
                  </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </QueryClientProvider >
  );
}

export default App;
