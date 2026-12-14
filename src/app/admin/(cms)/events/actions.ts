'use server';

import { redirect } from 'next/navigation';
import type { Status } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, allowedStatus, assertCanEdit, audit, Forbidden, guarded, revalidateSite, type ActionState } from '@/lib/admin/guard';
import { bool, eatDate, optStr, required, slugPath, storeHtml, str, ValidationError } from '@/lib/admin/forms';

const STATUSES: Status[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

export async function saveEvent(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('AUTHOR');
    const existing = id ? await db.event.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This event no longer exists.');
    assertCanEdit(user, existing);

    const titleEn = required(str(fd, 'titleEn'), 'English title');
    const startsAt = eatDate(fd, 'startsAt');
    if (!startsAt) throw new ValidationError('Start date and time are required.');
    const endsAt = eatDate(fd, 'endsAt');
    if (endsAt && endsAt < startsAt) throw new ValidationError('The end must be after the start.');

    const data = {
      slug: slugPath(str(fd, 'slug') || `${titleEn}-${startsAt.toISOString().slice(0, 10)}`).replace(/\//g, '-').slice(0, 180),
      titleEn: titleEn.slice(0, 500),
      titleSw: optStr(fd, 'titleSw')?.slice(0, 500) ?? null,
      bodyEn: storeHtml(optStr(fd, 'bodyEn')),
      bodySw: storeHtml(optStr(fd, 'bodySw')),
      location: optStr(fd, 'location'),
      startsAt,
      endsAt,
      allDay: bool(fd, 'allDay'),
      coverImage: optStr(fd, 'coverImage'),
      status: allowedStatus(user, STATUSES.find((s) => s === str(fd, 'status')) ?? 'DRAFT', 'DRAFT'),
    };

    if (existing) {
      await db.event.update({ where: { id: existing.id }, data });
      await audit(user, 'event.update', 'Event', existing.id);
      revalidateSite();
      return { ok: user.role === 'AUTHOR' ? 'Saved as draft — an editor needs to publish it.' : 'Saved.' };
    }
    const created = await db.event.create({ data });
    await audit(user, 'event.create', 'Event', created.id);
    revalidateSite();
    redirect(`/admin/events/${created.id}?created=1`);
  });
}

export async function deleteEvent(id: number) {
  const user = await actor('EDITOR');
  await db.event.delete({ where: { id } }).catch(() => null);
  await audit(user, 'event.delete', 'Event', id);
  revalidateSite();
  redirect('/admin/events?deleted=1');
}
