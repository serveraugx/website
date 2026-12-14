'use server';

import { redirect } from 'next/navigation';
import type { PostType, Status } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, allowedStatus, assertCanEdit, audit, canDelete, Forbidden, guarded, revalidateSite, scopedUnitId, type ActionState } from '@/lib/admin/guard';
import { bool, eatDate, optInt, optStr, required, slugPath, storeHtml, str } from '@/lib/admin/forms';

const TYPES: PostType[] = ['NEWS', 'ANNOUNCEMENT'];
const STATUSES: Status[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

export async function savePost(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('AUTHOR');
    const existing = id ? await db.post.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This item no longer exists.');
    assertCanEdit(user, existing);

    const titleEn = required(str(fd, 'titleEn'), 'English title');
    const type = TYPES.find((t) => t === str(fd, 'type')) ?? 'NEWS';
    const requested = STATUSES.find((s) => s === str(fd, 'status')) ?? 'DRAFT';
    const status = allowedStatus(user, requested, 'DRAFT');
    const publishedAt = eatDate(fd, 'publishedAt') ?? (status === 'PUBLISHED' ? existing?.publishedAt ?? new Date() : null);

    let slug = slugPath(str(fd, 'slug') || titleEn).replace(/\//g, '-').slice(0, 180);
    if (!slug) slug = `post-${Date.now()}`;

    const data = {
      type,
      slug,
      titleEn: titleEn.slice(0, 500),
      titleSw: optStr(fd, 'titleSw')?.slice(0, 500) ?? null,
      excerptEn: optStr(fd, 'excerptEn'),
      excerptSw: optStr(fd, 'excerptSw'),
      bodyEn: storeHtml(optStr(fd, 'bodyEn')),
      bodySw: storeHtml(optStr(fd, 'bodySw')),
      coverImage: optStr(fd, 'coverImage'),
      attachment: optStr(fd, 'attachment'),
      featured: user.role === 'AUTHOR' ? existing?.featured ?? false : bool(fd, 'featured'),
      status,
      publishedAt,
      unitId: scopedUnitId(user, optInt(fd, 'unitId')),
    };

    if (existing) {
      await db.post.update({ where: { id: existing.id }, data });
      await audit(user, status === 'PUBLISHED' && existing.status !== 'PUBLISHED' ? 'post.publish' : 'post.update', 'Post', existing.id);
      revalidateSite();
      return { ok: user.role === 'AUTHOR' ? 'Saved as draft — an editor needs to publish it.' : 'Saved.' };
    }
    const created = await db.post.create({ data: { ...data, authorId: user.id } });
    await audit(user, 'post.create', 'Post', created.id);
    revalidateSite();
    redirect(`/admin/posts/${created.id}?created=1`);
  });
}

export async function deletePost(id: number) {
  const user = await actor('EDITOR');
  const post = await db.post.findUnique({ where: { id } });
  if (!post) redirect('/admin/posts');
  if (!canDelete(user)) redirect(`/admin/posts/${id}`);
  assertCanEdit(user, post);
  await db.post.delete({ where: { id } });
  await audit(user, 'post.delete', 'Post', id);
  revalidateSite();
  redirect('/admin/posts?deleted=1');
}
