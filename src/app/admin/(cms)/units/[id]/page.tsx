import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { canManageUnit } from '@/lib/auth';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import UnitForm from '../UnitForm';

export const dynamic = 'force-dynamic';

export default async function EditUnit({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  const user = await actor('EDITOR');
  const unit = await db.orgUnit.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!unit) notFound();
  return (
    <div>
      <PageHeader
        title={unit.nameEn}
        back={{ href: '/admin/units', label: 'Schools & Centres' }}
        actions={
          <a href={`/en/academics/${unit.slug}`} target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:underline">
            View on website ↗
          </a>
        }
      />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Unit created.</p>}
      {canManageUnit(user, unit.id) ? (
        <UnitForm unit={unit} user={user} />
      ) : (
        <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">You can only edit your own school or unit.</p>
      )}
    </div>
  );
}
