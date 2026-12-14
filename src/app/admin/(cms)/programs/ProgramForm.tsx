import type { OrgUnit, Program } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Checkbox, Field, Select, TextInput } from '@/components/admin/ui';
import { deleteProgram, saveProgram } from './actions';

export const LEVELS = [
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'DIPLOMA', label: 'Diploma' },
  { value: 'BACHELOR', label: "Bachelor's degree" },
  { value: 'MASTER', label: "Master's degree" },
  { value: 'PHD', label: 'PhD' },
  { value: 'SHORT_COURSE', label: 'Short course' },
];

export default function ProgramForm({ program, units, user }: { program: Program | null; units: OrgUnit[]; user: CurrentUser }) {
  const scoped = user.role !== 'ADMIN' && user.unitId != null;
  return (
    <FormShell action={saveProgram.bind(null, program?.id ?? null)} extraActions={program ? <DeleteButton action={deleteProgram.bind(null, program.id)} /> : null}>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          <LocaleTabs
            en={
              <>
                <Field label="Programme name *" htmlFor="nameEn">
                  <TextInput name="nameEn" defaultValue={program?.nameEn ?? ''} required placeholder="e.g. Bachelor of Science in Computer Science" />
                </Field>
                <Field label="Description">
                  <RichTextEditor name="descriptionEn" defaultValue={program?.descriptionEn} />
                </Field>
              </>
            }
            sw={
              <>
                <Field label="Jina la programu" htmlFor="nameSw">
                  <TextInput name="nameSw" defaultValue={program?.nameSw ?? ''} />
                </Field>
                <Field label="Maelezo">
                  <RichTextEditor name="descriptionSw" defaultValue={program?.descriptionSw} />
                </Field>
              </>
            }
          />
        </Card>
        <Card title="Details">
          <div className="space-y-4">
            <Field label="Level" htmlFor="level">
              <Select name="level" defaultValue={program?.level ?? 'BACHELOR'} options={LEVELS} />
            </Field>
            <Field label="Duration" htmlFor="duration">
              <TextInput name="duration" defaultValue={program?.duration ?? ''} placeholder="e.g. 3 years" />
            </Field>
            <Field label="School / unit" htmlFor="unitId">
              <Select
                name="unitId"
                defaultValue={program?.unitId ?? (scoped ? user.unitId! : '')}
                disabled={scoped}
                options={[{ value: '', label: '—' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]}
              />
            </Field>
            <Checkbox name="active" label="Currently offered (shown on the website)" defaultChecked={program?.active ?? true} />
          </div>
        </Card>
      </div>
    </FormShell>
  );
}
