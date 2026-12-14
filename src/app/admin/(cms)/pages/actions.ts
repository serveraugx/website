'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { Prisma, Status } from '@prisma/client';
import { db } from '@/lib/db';
import { blockSchema } from '@/lib/blocks/schema';
import { actor, allowedStatus, assertCanEdit, audit, canDelete, Forbidden, guarded, revalidateSite, scopedUnitId, type ActionState } from '@/lib/admin/guard';
import { int, optInt, optStr, required, slugPath, storeHtml, str, ValidationError } from '@/lib/admin/forms';

const STATUSES: Status[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
const RESERVED = ['news', 'events', 'search', 'people', 'academics', 'admin', 'api', 'uploads', 'home'];

function parseBlocks(raw: string) {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ValidationError('The blocks could not be read. Please reload the page.');
  }
  const result = z.array(blockSchema).safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const index = typeof issue.path[0] === 'number' ? issue.path[0] + 1 : '?';
    const field = issue.path.slice(1).filter((p) => p !== 'en').join(' › ');
    throw new ValidationError(`Block ${index}: “${field || 'block'}” is missing or invalid (${issue.message}).`);
  }
  return result.data;
}

export async function savePage(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('AUTHOR');
    const existing = id ? await db.page.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This page no longer exists.');
    assertCanEdit(user, existing);

    const titleEn = required(str(fd, 'titleEn'), 'English title');
    const isHome = existing?.slug === 'home';
    const slug = isHome ? 'home' : slugPath(str(fd, 'slug') || titleEn);
    if (!slug) throw new ValidationError('Please enter an address for the page.');
    if (!isHome && RESERVED.includes(slug.split('/')[0]) && slug.split('/').length === 1 && slug !== existing?.slug) {
      throw new ValidationError(`“/${slug}” is reserved by the website. Choose another address.`);
    }

    const status = allowedStatus(user, STATUSES.find((s) => s === str(fd, 'status')) ?? 'DRAFT', 'DRAFT');
    if (isHome && status !== 'PUBLISHED') throw new ValidationError('The homepage must stay published.');

    const data = {
      slug,
      titleEn,
      titleSw: optStr(fd, 'titleSw'),
      summaryEn: optStr(fd, 'summaryEn'),
      summarySw: optStr(fd, 'summarySw'),
      bodyEn: storeHtml(optStr(fd, 'bodyEn')),
      bodySw: storeHtml(optStr(fd, 'bodySw')),
      heroImage: optStr(fd, 'heroImage'),
      blocks: parseBlocks(str(fd, 'blocks')) as Prisma.InputJsonValue,
      status,
      sortOrder: int(fd, 'sortOrder'),
      unitId: scopedUnitId(user, optInt(fd, 'unitId')),
      publishedAt: status === 'PUBLISHED' ? existing?.publishedAt ?? new Date() : existing?.publishedAt ?? null,
    };

    if (existing) {
      await db.$transaction(async (tx) => {
        await tx.page.update({ where: { id: existing.id }, data });
        // Address changed: move sub-pages along and keep menu links working.
        if (existing.slug !== slug) {
          const children = await tx.page.findMany({ where: { slug: { startsWith: `${existing.slug}/` } } });
          for (const child of children) {
            await tx.page.update({ where: { id: child.id }, data: { slug: slug + child.slug.slice(existing.slug.length) } });
          }
          const menus = await tx.menuItem.findMany({ where: { OR: [{ url: `/${existing.slug}` }, { url: { startsWith: `/${existing.slug}/` } }] } });
          for (const m of menus) {
            await tx.menuItem.update({ where: { id: m.id }, data: { url: `/${slug}${m.url!.slice(existing.slug.length + 1)}` } });
          }
        }
      });
      await audit(user, 'page.update', 'Page', existing.id);
      revalidateSite();
      return { ok: user.role === 'AUTHOR' ? 'Saved as draft — an editor needs to publish it.' : 'Saved.' };
    }

    const created = await db.page.create({ data: { ...data, authorId: user.id } });
    await audit(user, 'page.create', 'Page', created.id);
    revalidateSite();
    redirect(`/admin/pages/${created.id}?created=1`);
  });
}

export async function deletePage(id: number) {
  const user = await actor('EDITOR');
  const page = await db.page.findUnique({ where: { id } });
  if (!page) redirect('/admin/pages');
  if (!canDelete(user) || page.slug === 'home') redirect(`/admin/pages/${id}`);
  assertCanEdit(user, page);
  const children = await db.page.count({ where: { slug: { startsWith: `${page.slug}/` } } });
  if (children > 0) redirect(`/admin/pages/${id}?error=children`);
  await db.page.delete({ where: { id } });
  await audit(user, 'page.delete', 'Page', id);
  revalidateSite();
  redirect('/admin/pages?deleted=1');
}
