import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Resolves old WordPress links (/?page_id=6855, /?p=20999, /?personnel=...) to their new
 * pages with a permanent redirect, so bookmarks and search rankings carry over.
 * Called via a middleware rewrite of "/" (with the x-legacy-from header) when one of these query parameters is present.
 */
export async function GET(request: NextRequest) {
  const from = request.headers.get('x-legacy-from') ?? '';
  const match = from ? await db.redirect.findUnique({ where: { from } }) : null;
  const target = new URL(match?.to ?? '/en', request.nextUrl.origin);
  return NextResponse.redirect(target, match?.permanent === false ? 307 : 308);
}
