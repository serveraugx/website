'use server';

import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, audit, guarded, revalidateSite, type ActionState } from '@/lib/admin/guard';
import { optStr } from '@/lib/admin/forms';
import { mediaUsage, UPLOAD_DIR } from '@/lib/admin/media';

export async function saveMediaAlt(id: number, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('AUTHOR');
    await db.media.update({ where: { id }, data: { altEn: optStr(fd, 'altEn'), altSw: optStr(fd, 'altSw') } });
    await audit(user, 'media.update', 'Media', id);
    return { ok: 'Saved.' };
  });
}

export async function deleteMedia(id: number) {
  const user = await actor('EDITOR');
  const media = await db.media.findUnique({ where: { id } });
  if (!media) redirect('/admin/media');
  if ((await mediaUsage(media.path)) > 0) redirect(`/admin/media/${id}?error=in-use`);

  // Remove the file itself (CMS uploads live in UPLOAD_DIR, imported files in /public).
  const file = media.path.startsWith('/uploads/cms/')
    ? path.join(UPLOAD_DIR, media.path.slice('/uploads/'.length))
    : path.join(process.cwd(), 'public', media.path);
  const root = media.path.startsWith('/uploads/cms/') ? UPLOAD_DIR : path.join(process.cwd(), 'public', 'uploads');
  if (path.resolve(file).startsWith(root + path.sep)) await unlink(file).catch(() => {});

  await db.media.delete({ where: { id } });
  await audit(user, 'media.delete', 'Media', id);
  revalidateSite();
  redirect('/admin/media?deleted=1');
}
