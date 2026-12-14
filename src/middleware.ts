import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/session';

const LEGACY_KEYS = ['page_id', 'p', 'personnel', 'post_type'];

/**
 * Edge middleware:
 * 1. Old WordPress links ("/?page_id=6855") → /api/legacy-redirect (real 308 before any rendering).
 * 2. Gate the CMS (/admin) behind a valid session cookie. This is a fast first check only —
 *    pages and server actions re-validate the user against the database via requireUser().
 */
export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname === '/') {
    const key = LEGACY_KEYS.find((k) => searchParams.get(k));
    if (key) {
      // Passed as a header: query parameters on a rewrite target are merged with the original ones.
      const headers = new Headers(request.headers);
      headers.set('x-legacy-from', `${key}=${searchParams.get(key)}`);
      return NextResponse.rewrite(new URL('/api/legacy-redirect', request.url), { request: { headers } });
    }
    return NextResponse.next();
  }

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === '/admin/login') {
    if (session) return NextResponse.redirect(new URL('/admin', request.url));
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/admin/:path*'],
};
