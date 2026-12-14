import type { OrgUnit, Person } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Field, Select, TextInput } from '@/components/admin/ui';
import { deletePerson, savePerson } from './actions';

export const GROUPS = [
  { value: 'LEADERSHIP', label: 'University leadership' },
  { value: 'FORMER_VC', label: 'Former Vice Chancellor' },
  { value: 'STAFF', label: 'Staff' },
];

export default function PersonForm({ person, units, user }: { person: Person | null; units: OrgUnit[]; user: CurrentUser }) {
  const scoped = user.role !== 'ADMIN' && user.unitId != null;
  return (
    <FormShell action={savePerson.bind(null, person?.id ?? null)} extraActions={person ? <DeleteButton action={deletePerson.bind(null, person.id)} /> : null}>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
              <Field label="Title" htmlFor="title">
                <TextInput name="title" defaultValue={person?.title ?? ''} placeholder="Prof., Dr., Mr., Ms." />
              </Field>
              <Field label="Full name *" htmlFor="name">
                <TextInput name="name" defaultValue={person?.name ?? ''} required />
              </Field>
            </div>
          </Card>
          <Card>
            <LocaleTabs
              en={
                <>
                  <Field label="Position" htmlFor="positionEn">
                    <TextInput name="positionEn" defaultValue={person?.positionEn ?? ''} placeholder="e.g. Dean, School of Education" />
                  </Field>
                  <Field label="Biography">
                    <RichTextEditor name="bioEn" defaultValue={person?.bioEn} />
                  </Field>
                </>
              }
              sw={
                <>
                  <Field label="Cheo (Position)" htmlFor="positionSw">
                    <TextInput name="positionSw" defaultValue={person?.positionSw ?? ''} />
                  </Field>
                  <Field label="Wasifu (Biography)">
                    <RichTextEditor name="bioSw" defaultValue={person?.bioSw} />
                  </Field>
                </>
              }
            />
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Photo">
            <MediaPicker name="photo" label="Portrait" defaultValue={person?.photo} hint="Portrait format (taller than wide)." />
          </Card>
          <Card title="Placement">
            <div className="space-y-4">
              {!scoped && (
                <Field label="Group" htmlFor="group">
                  <Select name="group" defaultValue={person?.group ?? 'STAFF'} options={GROUPS} />
                </Field>
              )}
              <Field label="School / unit" htmlFor="unitId">
                <Select
                  name="unitId"
                  defaultValue={person?.unitId ?? (scoped ? user.unitId! : '')}
                  disabled={scoped}
                  options={[{ value: '', label: '—' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]}
                />
              </Field>
              <Field label="Order" hint="Lower numbers come first." htmlFor="sortOrder">
                <TextInput type="number" name="sortOrder" defaultValue={person?.sortOrder ?? 0} className="w-28" />
              </Field>
            </div>
          </Card>
          <Card title="Contact">
            <div className="space-y-4">
              <Field label="Email" htmlFor="email">
                <TextInput type="email" name="email" defaultValue={person?.email ?? ''} />
              </Field>
              <Field label="Phone" htmlFor="phone">
                <TextInput name="phone" defaultValue={person?.phone ?? ''} />
              </Field>
            </div>
          </Card>
        </div>
      </div>
    </FormShell>
  );
}
