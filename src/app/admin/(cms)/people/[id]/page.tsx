import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, assertCanEdit, Forbidden } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import PersonForm from '../PersonForm';

export const dynamic = 'force-dynamic';

export default async function EditPerson({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  const user = await actor('EDITOR');
  const person = await db.person.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!person) notFound();
  let readOnly = '';
  try {
    assertCanEdit(user, person);
  } catch (e) {
    if (e instanceof Forbidden) readOnly = e.message;
    else throw e;
  }
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader
        title={[person.title, person.name].filter(Boolean).join(' ')}
        back={{ href: '/admin/people', label: 'People' }}
        actions={
          <a href={`/en/people/${person.slug}`} target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:underline">
            View on website ↗
          </a>
        }
      />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Person added.</p>}
      {readOnly ? <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">{readOnly}</p> : <PersonForm person={person} units={units} user={user} />}
    </div>
  );
}
