import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import UserForm from '../UserForm';

export const dynamic = 'force-dynamic';

export default async function EditUser({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  await actor('ADMIN');
  const user = await db.user.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!user) notFound();
  const [units, activity] = await Promise.all([
    db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } }),
    db.auditLog.findMany({ where: { userId: user.id }, orderBy: { id: 'desc' }, take: 15 }),
  ]);
  return (
    <div>
      <PageHeader title={user.name} description={user.email} back={{ href: '/admin/users', label: 'Users' }} />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">User created. Share the password with them securely.</p>}
      <UserForm user={user} units={units} />
      <section className="mt-8 max-w-4xl">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-neutral-500">No activity yet.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 border border-neutral-200 bg-white text-sm">
            {activity.map((a) => (
              <li key={a.id} className="flex justify-between px-4 py-2">
                <span>
                  {a.action} <span className="text-neutral-500">#{a.entityId}</span>
                </span>
                <span className="text-neutral-500">{a.createdAt.toLocaleString('en-GB', { timeZone: 'Africa/Dar_es_Salaam' })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
