import { useCallback, useEffect } from 'react';
import {
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resendSignUpCode,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';
import { useAuthStore } from '@/store/useAuthStore';
import { useAppStore } from '@/store/useAppStore';

/**
 * Wraps `aws-amplify/auth` Cognito flows and synchronizes the active operator's
 * `userId` (`sub`), `email`, `name`, and `accessToken` into `useAuthStore`.
 *
 * @example
 * const { isAuthenticated, login, register, confirmRegistration, logout } = useAuth();
 */
export function useAuth() {
  const auth = useAuthStore();

  const hydrateSession = useCallback(async () => {
    useAuthStore.getState().setInitializing(true);
    try {
      await getCurrentUser();
      const session = await fetchAuthSession();
      const accessToken = session.tokens?.accessToken?.toString();
      const sub = session.tokens?.accessToken?.payload?.sub as string | undefined;
      const idPayload = session.tokens?.idToken?.payload;
      const email = (idPayload?.email as string | undefined) ?? null;
      const name = (idPayload?.name as string | undefined) ?? null;

      if (accessToken && sub) {
        useAuthStore.getState().setSession({
          userId: sub,
          email,
          name,
          accessToken,
        });
        return;
      }
      useAuthStore.getState().clearSession();
    } catch {
      useAuthStore.getState().clearSession();
    }
  }, []);

  useEffect(() => {
    if (useAuthStore.getState().isInitializing) {
      void hydrateSession();
    }
  }, [hydrateSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await signIn({ username: email, password });
      if (result.nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        return { requiresConfirmation: true };
      }
      if (!result.isSignedIn) {
        throw new Error(`Additional verification required: ${result.nextStep.signInStep}`);
      }
      await hydrateSession();
      return { requiresConfirmation: false };
    },
    [hydrateSession],
  );

  const register = useCallback(
    async (params: { name: string; email: string; password: string }) => {
      const result = await signUp({
        username: params.email,
        password: params.password,
        options: {
          userAttributes: {
            email: params.email,
            name: params.name,
          },
        },
      });
      return {
        isComplete: result.isSignUpComplete,
        nextStep: result.nextStep.signUpStep,
      };
    },
    [],
  );

  const confirmRegistration = useCallback(
    async (email: string, code: string) => {
      await confirmSignUp({ username: email, confirmationCode: code });
    },
    [],
  );

  const resendOtp = useCallback(async (email: string) => {
    await resendSignUpCode({ username: email });
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut();
    } finally {
      useAuthStore.getState().clearSession();
      useAppStore.getState().resetAppData();
    }
  }, []);

  return {
    ...auth,
    hydrateSession,
    login,
    register,
    confirmRegistration,
    resendOtp,
    logout,
  };
}
