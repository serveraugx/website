import type { OrgUnit, Post } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import { toEatInput } from '@/lib/admin/forms';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Checkbox, Field, Select, TextArea, TextInput } from '@/components/admin/ui';
import { deletePost, savePost } from './actions';

export default function PostForm({ post, units, user }: { post: Post | null; units: OrgUnit[]; user: CurrentUser }) {
  const isAuthor = user.role === 'AUTHOR';
  const unitLocked = user.role !== 'ADMIN' && user.unitId != null;

  return (
    <FormShell
      action={savePost.bind(null, post?.id ?? null)}
      extraActions={post && !isAuthor ? <DeleteButton action={deletePost.bind(null, post.id)} /> : null}
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          <LocaleTabs
            en={
              <>
                <Field label="Title *" htmlFor="titleEn">
                  <TextInput name="titleEn" defaultValue={post?.titleEn ?? ''} required maxLength={500} />
                </Field>
                <Field label="Teaser" hint="Short summary shown on news tiles (1–2 sentences)." htmlFor="excerptEn">
                  <TextArea name="excerptEn" defaultValue={post?.excerptEn ?? ''} />
                </Field>
                <Field label="Text">
                  <RichTextEditor name="bodyEn" defaultValue={post?.bodyEn} minHeight={320} />
                </Field>
              </>
            }
            sw={
              <>
                <Field label="Kichwa (Title)" htmlFor="titleSw">
                  <TextInput name="titleSw" defaultValue={post?.titleSw ?? ''} maxLength={500} />
                </Field>
                <Field label="Muhtasari (Teaser)" htmlFor="excerptSw">
                  <TextArea name="excerptSw" defaultValue={post?.excerptSw ?? ''} />
                </Field>
                <Field label="Maandishi (Text)">
                  <RichTextEditor name="bodySw" defaultValue={post?.bodySw} minHeight={320} />
                </Field>
              </>
            }
          />
        </Card>

        <div className="space-y-6">
          <Card title="Publishing">
            <div className="space-y-4">
              <Field label="Type" htmlFor="type">
                <Select
                  name="type"
                  defaultValue={post?.type ?? 'NEWS'}
                  options={[
                    { value: 'NEWS', label: 'News' },
                    { value: 'ANNOUNCEMENT', label: 'Announcement' },
                  ]}
                />
              </Field>
              <Field
                label="Status"
                htmlFor="status"
                hint={isAuthor ? 'Authors save drafts; an editor publishes them.' : undefined}
              >
                <Select
                  name="status"
                  defaultValue={post?.status ?? 'DRAFT'}
                  disabled={isAuthor}
                  options={[
                    { value: 'DRAFT', label: 'Draft' },
                    { value: 'PUBLISHED', label: 'Published' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ]}
                />
              </Field>
              <Field label="Publication date" hint="Zanzibar time. A future date schedules the post." htmlFor="publishedAt">
                <TextInput type="datetime-local" name="publishedAt" defaultValue={toEatInput(post?.publishedAt)} />
              </Field>
              {!isAuthor && <Checkbox name="featured" label="Pin to the top of the news list" defaultChecked={post?.featured} />}
              <Field label="Address (slug)" hint="Leave empty to create it from the title." htmlFor="slug">
                <TextInput name="slug" defaultValue={post?.slug ?? ''} placeholder="e.g. suza-graduation-2026" />
              </Field>
            </div>
          </Card>

          <Card title="Media">
            <div className="space-y-5">
              <MediaPicker name="coverImage" label="Cover image" defaultValue={post?.coverImage} hint="Shown on news tiles. Landscape photos work best." />
              <MediaPicker name="attachment" kind="file" label="Attachment (PDF)" defaultValue={post?.attachment} />
            </div>
          </Card>

          <Card title="School / unit">
            <Select
              name="unitId"
              aria-label="School or unit"
              defaultValue={post?.unitId ?? (unitLocked ? user.unitId! : '')}
              disabled={unitLocked}
              options={[{ value: '', label: 'Whole university' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]}
            />
          </Card>
        </div>
      </div>
    </FormShell>
  );
}
