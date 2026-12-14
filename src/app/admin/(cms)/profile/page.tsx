import { actor } from '@/lib/admin/guard';
import FormShell from '@/components/admin/FormShell';
import { Card, Field, PageHeader, TextInput } from '@/components/admin/ui';
import { changeOwnPassword } from '../users/actions';

export default async function Profile() {
  const me = await actor('AUTHOR');
  return (
    <div>
      <PageHeader title="My account" description={`${me.name} · ${me.email} · ${me.role.toLowerCase()}`} />
      <FormShell action={changeOwnPassword} saveLabel="Change password">
        <Card title="Change password" className="max-w-lg">
          <div className="space-y-4">
            <Field label="Current password" htmlFor="current">
              <TextInput type="password" name="current" autoComplete="current-password" required />
            </Field>
            <Field label="New password" hint="At least 10 characters, letters and numbers." htmlFor="password">
              <TextInput type="password" name="password" autoComplete="new-password" required minLength={10} />
            </Field>
            <Field label="Repeat new password" htmlFor="confirm">
              <TextInput type="password" name="confirm" autoComplete="new-password" required minLength={10} />
            </Field>
          </div>
        </Card>
      </FormShell>
    </div>
  );
}
