import Link from 'next/link';
import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { ButtonLink, PageHeader, Pagination, StatusBadge, Table } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';
const PER_PAGE = 30;

export default async function EventsAdmin({ searchParams }: { searchParams: { past?: string; page?: string; deleted?: string } }) {
  await actor('AUTHOR');
  const past = searchParams.past === '1';
  const page = Math.max(1, Number(searchParams.page) || 1);
  const now = new Date();
  const where = past ? { startsAt: { lt: now } } : { startsAt: { gte: now } };
  const [events, total] = await Promise.all([
    db.event.findMany({ where, orderBy: { startsAt: past ? 'desc' : 'asc' }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.event.count({ where }),
  ]);
  const fmt = (d: Date) => d.toLocaleString('en-GB', { timeZone: 'Africa/Dar_es_Salaam', dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div>
      <PageHeader title="Events" description={`${total} ${past ? 'past' : 'upcoming'} events`} actions={<ButtonLink href="/admin/events/new">+ New event</ButtonLink>} />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The event was deleted.</p>}
      <div className="mb-4 flex gap-4 text-sm">
        <Link href="/admin/events" className={!past ? 'font-semibold text-brand-dark' : 'text-neutral-600'}>Upcoming</Link>
        <Link href="/admin/events?past=1" className={past ? 'font-semibold text-brand-dark' : 'text-neutral-600'}>Past</Link>
      </div>
      <Table head={['Title', 'Starts', 'Location', 'Status']} empty={events.length === 0}>
        {events.map((e) => (
          <tr key={e.id} className="hover:bg-neutral-50">
            <td className="px-4 py-3">
              <Link href={`/admin/events/${e.id}`} className="font-medium hover:text-brand-dark">{e.titleEn}</Link>
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-neutral-600">{fmt(e.startsAt)}</td>
            <td className="px-4 py-3 text-neutral-600">{e.location ?? '—'}</td>
            <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} href={(p) => `?${past ? 'past=1&' : ''}page=${p}`} />
    </div>
  );
}
