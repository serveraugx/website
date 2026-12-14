import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import UserForm from '../UserForm';

export default async function NewUser() {
  await actor('ADMIN');
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title="New user" back={{ href: '/admin/users', label: 'Users' }} />
      <UserForm user={null} units={units} />
    </div>
  );
}
