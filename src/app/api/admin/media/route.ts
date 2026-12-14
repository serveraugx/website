import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { saveUpload } from '@/lib/admin/media';
import { audit, revalidateSite } from '@/lib/admin/guard';
import { ValidationError } from '@/lib/admin/forms';

export const dynamic = 'force-dynamic';

/** GET /api/admin/media?q=&kind=image|file&page= — media library for the picker. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const sp = request.nextUrl.searchParams;
  const q = (sp.get('q') ?? '').trim().slice(0, 100);
  const kind = sp.get('kind');
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const take = 36;
  const where = {
    ...(q ? { OR: [{ filename: { contains: q } }, { altEn: { contains: q } }, { path: { contains: q } }] } : {}),
    ...(kind === 'image' ? { mimeType: { startsWith: 'image/' } } : kind === 'file' ? { NOT: { mimeType: { startsWith: 'image/' } } } : {}),
  };
  const [items, total] = await Promise.all([
    db.media.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * take, take }),
    db.media.count({ where }),
  ]);
  return NextResponse.json({ items, total, pages: Math.max(1, Math.ceil(total / take)) });
}

/** POST /api/admin/media (multipart: file, altEn?, altSw?) — upload. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  // Same-origin check (server actions do this automatically; route handlers don't).
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: 'No file received.' }, { status: 400 });

  try {
    const media = await saveUpload(file, user, {
      en: String(form?.get('altEn') ?? '').slice(0, 190),
      sw: String(form?.get('altSw') ?? '').slice(0, 190),
    });
    await audit(user, 'media.upload', 'Media', media.id);
    revalidateSite();
    return NextResponse.json({ item: media }, { status: 201 });
  } catch (e) {
    if (e instanceof ValidationError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('[upload]', e);
    return NextResponse.json({ error: 'Upload failed.' }, { status: 500 });
  }
}
