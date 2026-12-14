import type { Event } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import { toEatInput } from '@/lib/admin/forms';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Checkbox, Field, Select, TextInput } from '@/components/admin/ui';
import { deleteEvent, saveEvent } from './actions';

export default function EventForm({ event, user }: { event: Event | null; user: CurrentUser }) {
  const isAuthor = user.role === 'AUTHOR';
  return (
    <FormShell action={saveEvent.bind(null, event?.id ?? null)} extraActions={event && !isAuthor ? <DeleteButton action={deleteEvent.bind(null, event.id)} /> : null}>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          <LocaleTabs
            en={
              <>
                <Field label="Title *" htmlFor="titleEn">
                  <TextInput name="titleEn" defaultValue={event?.titleEn ?? ''} required />
                </Field>
                <Field label="Description">
                  <RichTextEditor name="bodyEn" defaultValue={event?.bodyEn} />
                </Field>
              </>
            }
            sw={
              <>
                <Field label="Kichwa (Title)" htmlFor="titleSw">
                  <TextInput name="titleSw" defaultValue={event?.titleSw ?? ''} />
                </Field>
                <Field label="Maelezo (Description)">
                  <RichTextEditor name="bodySw" defaultValue={event?.bodySw} />
                </Field>
              </>
            }
          />
        </Card>
        <div className="space-y-6">
          <Card title="When & where">
            <div className="space-y-4">
              <Field label="Starts *" hint="Zanzibar time" htmlFor="startsAt">
                <TextInput type="datetime-local" name="startsAt" required defaultValue={toEatInput(event?.startsAt)} />
              </Field>
              <Field label="Ends" htmlFor="endsAt">
                <TextInput type="datetime-local" name="endsAt" defaultValue={toEatInput(event?.endsAt)} />
              </Field>
              <Checkbox name="allDay" label="All-day event" defaultChecked={event?.allDay} />
              <Field label="Location" htmlFor="location">
                <TextInput name="location" defaultValue={event?.location ?? ''} placeholder="e.g. Tunguu Campus, Main Hall" />
              </Field>
            </div>
          </Card>
          <Card title="Publishing">
            <div className="space-y-4">
              <Select
                name="status"
                aria-label="Status"
                defaultValue={event?.status ?? 'DRAFT'}
                disabled={isAuthor}
                options={[
                  { value: 'DRAFT', label: 'Draft' },
                  { value: 'PUBLISHED', label: 'Published' },
                  { value: 'ARCHIVED', label: 'Archived' },
                ]}
              />
              <MediaPicker name="coverImage" label="Image" defaultValue={event?.coverImage} />
              <input type="hidden" name="slug" value={event?.slug ?? ''} />
            </div>
          </Card>
        </div>
      </div>
    </FormShell>
  );
}
