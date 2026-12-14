import type { OrgUnit, User } from '@prisma/client';
import FormShell from '@/components/admin/FormShell';
import { Card, Checkbox, Field, Select, TextInput } from '@/components/admin/ui';
import { saveUser } from './actions';

export const ROLES = [
  { value: 'AUTHOR', label: 'Author — writes drafts of pages, news and events' },
  { value: 'EDITOR', label: 'Editor — edits and publishes all content' },
  { value: 'ADMIN', label: 'Administrator — everything, incl. menus, settings, users' },
];

export default function UserForm({ user, units }: { user: User | null; units: OrgUnit[] }) {
  return (
    <FormShell action={saveUser.bind(null, user?.id ?? null)} saveLabel={user ? 'Save' : 'Create user'}>
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <Card title="Account">
          <div className="space-y-4">
            <Field label="Full name *" htmlFor="name">
              <TextInput name="name" defaultValue={user?.name ?? ''} required />
            </Field>
            <Field label="Email *" htmlFor="email">
              <TextInput type="email" name="email" defaultValue={user?.email ?? ''} required autoComplete="off" />
            </Field>
            <Field
              label={user ? 'New password' : 'Password *'}
              hint={user ? 'Leave empty to keep the current password. At least 10 characters, letters and numbers.' : 'At least 10 characters, letters and numbers. Share it securely.'}
              htmlFor="password"
            >
              <TextInput type="password" name="password" autoComplete="new-password" required={!user} minLength={10} />
            </Field>
            {user && <Checkbox name="active" label="Active (can sign in)" defaultChecked={user.active} />}
          </div>
        </Card>
        <Card title="Access">
          <div className="space-y-4">
            <Field label="Role" htmlFor="role">
              <Select name="role" defaultValue={user?.role ?? 'AUTHOR'} options={ROLES} />
            </Field>
            <Field label="Limit to school / unit" hint="Editors and authors with a unit can only manage that unit's content. Ignored for administrators." htmlFor="unitId">
              <Select name="unitId" defaultValue={user?.unitId ?? ''} options={[{ value: '', label: 'No limit — whole university' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]} />
            </Field>
          </div>
        </Card>
      </div>
    </FormShell>
  );
}
