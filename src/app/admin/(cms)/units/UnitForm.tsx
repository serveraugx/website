import type { OrgUnit } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Checkbox, Field, Select, TextArea, TextInput } from '@/components/admin/ui';
import { deleteUnit, saveUnit } from './actions';

export const UNIT_TYPES = [
  { value: 'SCHOOL', label: 'School' },
  { value: 'INSTITUTE', label: 'Institute' },
  { value: 'CENTRE', label: 'Centre' },
  { value: 'DIRECTORATE', label: 'Directorate' },
  { value: 'OFFICE', label: 'Office' },
];

export default function UnitForm({ unit, user }: { unit: OrgUnit | null; user: CurrentUser }) {
  const isAdmin = user.role === 'ADMIN';
  return (
    <FormShell
      action={saveUnit.bind(null, unit?.id ?? null)}
      extraActions={
        unit && isAdmin ? (
          <DeleteButton action={deleteUnit.bind(null, unit.id)} confirmText="Delete this unit? Its pages, posts and people stay but lose their unit." />
        ) : null
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          <LocaleTabs
            en={
              <>
                <Field label="Name *" htmlFor="nameEn">
                  <TextInput name="nameEn" defaultValue={unit?.nameEn ?? ''} required />
                </Field>
                <Field label="Short description" hint="Shown on the school tiles (2–3 sentences)." htmlFor="summaryEn">
                  <TextArea name="summaryEn" defaultValue={unit?.summaryEn ?? ''} />
                </Field>
                <Field label="Page text">
                  <RichTextEditor name="bodyEn" defaultValue={unit?.bodyEn} minHeight={320} />
                </Field>
              </>
            }
            sw={
              <>
                <Field label="Jina (Name)" htmlFor="nameSw">
                  <TextInput name="nameSw" defaultValue={unit?.nameSw ?? ''} />
                </Field>
                <Field label="Maelezo mafupi (Short description)" htmlFor="summarySw">
                  <TextArea name="summarySw" defaultValue={unit?.summarySw ?? ''} />
                </Field>
                <Field label="Maandishi (Page text)">
                  <RichTextEditor name="bodySw" defaultValue={unit?.bodySw} minHeight={320} />
                </Field>
              </>
            }
          />
        </Card>
        <div className="space-y-6">
          <Card title="Details">
            <div className="space-y-4">
              <Field label="Abbreviation" htmlFor="abbreviation">
                <TextInput name="abbreviation" defaultValue={unit?.abbreviation ?? ''} placeholder="e.g. SoE" />
              </Field>
              {isAdmin && (
                <>
                  <Field label="Type" htmlFor="type">
                    <Select name="type" defaultValue={unit?.type ?? 'SCHOOL'} options={UNIT_TYPES} />
                  </Field>
                  <Field label="Address" hint="/en/academics/<address>" htmlFor="slug">
                    <TextInput name="slug" defaultValue={unit?.slug ?? ''} />
                  </Field>
                  <Field label="Order" htmlFor="sortOrder">
                    <TextInput type="number" name="sortOrder" defaultValue={unit?.sortOrder ?? 0} className="w-28" />
                  </Field>
                  <Checkbox name="showOnHome" label="Show on the homepage tiles" defaultChecked={unit?.showOnHome ?? true} />
                </>
              )}
            </div>
          </Card>
          <Card title="Contact">
            <div className="space-y-4">
              <Field label="Email" htmlFor="email">
                <TextInput type="email" name="email" defaultValue={unit?.email ?? ''} />
              </Field>
              <Field label="Phone" htmlFor="phone">
                <TextInput name="phone" defaultValue={unit?.phone ?? ''} />
              </Field>
              <Field label="Website" htmlFor="website">
                <TextInput type="url" name="website" defaultValue={unit?.website ?? ''} placeholder="https://" />
              </Field>
            </div>
          </Card>
          <Card title="Banner">
            <MediaPicker name="imageUrl" label="Banner photo" defaultValue={unit?.imageUrl} hint="A wide campus/building photo. Avoid portraits." />
          </Card>
        </div>
      </div>
    </FormShell>
  );
}
