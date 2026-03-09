import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { disconnectSocket } from '@/lib/socket';

export interface User {
  id: number;
  username: string;
  email: string;
  name: string;
  roles: string[];
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  /**
   * Flips to `true` once Zustand's `persist` middleware has finished
   * rehydrating from localStorage. Any code that gates on `isAuthenticated`
   * must wait for this flag before making decisions — otherwise it reads the
   * default `false` value before the real stored value is available.
   */
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  login: (token: string, user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      _hasHydrated: false,
      setHasHydrated: (state) => set({ _hasHydrated: state }),
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => {
        // Tear down the socket connection before clearing auth state
        disconnectSocket();
        set({ token: null, user: null, isAuthenticated: false });
      },
    }),
    {
      name: 'auth-storage',
      // Only persist auth fields — not the hydration flag or actions.
      // The hydration flag is runtime-only and must start as `false` every
      // page load so that AuthGuard waits for the rehydration callback.
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
