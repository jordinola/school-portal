'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';

interface AuthGuardProps {
  children: React.ReactNode;
}

/**
 * AuthGuard wraps dashboard routes and redirects unauthenticated users to /login.
 *
 * Since Zustand persist uses localStorage (not readable in Next.js middleware),
 * authentication is enforced on the client side here.
 *
 * IMPORTANT — hydration guard:
 * Zustand's `persist` middleware rehydrates from localStorage asynchronously.
 * On the very first render `isAuthenticated` is `false` (the store default),
 * even for users with a valid stored session. We must wait until `_hasHydrated`
 * is `true` before acting on `isAuthenticated`; otherwise every page refresh
 * triggers a spurious redirect to /login.
 */
export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);

  useEffect(() => {
    // Only redirect after hydration is complete — avoids false redirects
    // on the first render before localStorage has been read.
    if (hasHydrated && !isAuthenticated) {
      router.replace('/login');
    }
  }, [hasHydrated, isAuthenticated, router]);

  // Render a centered spinner while waiting for the real auth state.
  // Returning null here would cause a flash of the protected content or a
  // blank screen; a spinner gives users clear feedback.
  if (!hasHydrated) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Hydration is complete but the user is not authenticated — render nothing
  // while the router.replace('/login') in the effect above takes effect.
  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
