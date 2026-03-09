import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Next.js middleware runs on the Edge runtime and cannot access localStorage.
 * Auth enforcement is handled client-side via AuthGuard for dashboard routes.
 *
 * This middleware is kept as the canonical extension point for future
 * cookie-based session validation or rate limiting.
 */
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
