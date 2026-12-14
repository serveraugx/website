import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import UnitForm from '../UnitForm';

export default async function NewUnit() {
  const user = await actor('ADMIN');
  return (
    <div>
      <PageHeader title="New school or unit" back={{ href: '/admin/units', label: 'Schools & Centres' }} />
      <UnitForm unit={null} user={user} />
    </div>
  );
}
