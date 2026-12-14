import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, assertCanEdit, Forbidden } from '@/lib/admin/guard';
import { PageHeader, StatusBadge } from '@/components/admin/ui';
import EventForm from '../EventForm';

export const dynamic = 'force-dynamic';

export default async function EditEvent({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  const user = await actor('AUTHOR');
  const event = await db.event.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!event) notFound();
  let readOnly = '';
  try {
    assertCanEdit(user, event);
  } catch (e) {
    if (e instanceof Forbidden) readOnly = e.message;
    else throw e;
  }
  return (
    <div>
      <PageHeader title={event.titleEn} back={{ href: '/admin/events', label: 'Events' }} actions={<StatusBadge status={event.status} />} />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Event created.</p>}
      {readOnly ? <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">{readOnly}</p> : <EventForm event={event} user={user} />}
    </div>
  );
}
