import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import PersonForm from '../PersonForm';

export default async function NewPerson() {
  const user = await actor('EDITOR');
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title="New person" back={{ href: '/admin/people', label: 'People' }} />
      <PersonForm person={null} units={units} user={user} />
    </div>
  );
}
