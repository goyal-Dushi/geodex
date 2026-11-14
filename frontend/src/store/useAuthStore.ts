import { create } from 'zustand';

/**
 * Global authentication state synced from AWS Amplify Cognito sessions.
 *
 * @example
 * const { userId, accessToken, isAuthenticated } = useAuthStore();
 */
interface AuthState {
  userId: string | null;
  email: string | null;
  name: string | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  setSession: (payload: {
    userId: string;
    email: string | null;
    name: string | null;
    accessToken: string;
  }) => void;
  clearSession: () => void;
  setInitializing: (isInitializing: boolean) => void;
}

/**
 * Zustand store managing the active Cognito operator session.
 * Read directly inside Axios interceptors via `useAuthStore.getState()`.
 */
export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  email: null,
  name: null,
  accessToken: null,
  isAuthenticated: false,
  isInitializing: true,

  setSession: ({ userId, email, name, accessToken }) =>
    set({
      userId,
      email,
      name,
      accessToken,
      isAuthenticated: true,
      isInitializing: false,
    }),

  clearSession: () =>
    set({
      userId: null,
      email: null,
      name: null,
      accessToken: null,
      isAuthenticated: false,
      isInitializing: false,
    }),

  setInitializing: (isInitializing) => set({ isInitializing }),
}));
