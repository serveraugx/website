import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, assertCanEdit, Forbidden } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import ProgramForm from '../ProgramForm';

export const dynamic = 'force-dynamic';

export default async function EditProgram({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  const user = await actor('EDITOR');
  const program = await db.program.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!program) notFound();
  let readOnly = '';
  try {
    assertCanEdit(user, program);
  } catch (e) {
    if (e instanceof Forbidden) readOnly = e.message;
    else throw e;
  }
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title={program.nameEn} back={{ href: '/admin/programs', label: 'Programmes' }} />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Programme added.</p>}
      {readOnly ? <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">{readOnly}</p> : <ProgramForm program={program} units={units} user={user} />}
    </div>
  );
}
