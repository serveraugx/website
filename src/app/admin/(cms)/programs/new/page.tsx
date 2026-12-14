import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import ProgramForm from '../ProgramForm';

export default async function NewProgram() {
  const user = await actor('EDITOR');
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title="New programme" back={{ href: '/admin/programs', label: 'Programmes' }} />
      <ProgramForm program={null} units={units} user={user} />
    </div>
  );
}
