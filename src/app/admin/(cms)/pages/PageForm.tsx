import type { OrgUnit, Page } from '@prisma/client';
import type { CurrentUser } from '@/lib/auth';
import { parseBlocks } from '@/lib/blocks/schema';
import FormShell from '@/components/admin/FormShell';
import LocaleTabs from '@/components/admin/LocaleTabs';
import RichTextEditor from '@/components/admin/RichTextEditor';
import BlockEditor from '@/components/admin/BlockEditor';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import DeleteButton from '@/components/admin/DeleteButton';
import { Card, Field, Select, TextArea, TextInput } from '@/components/admin/ui';
import { deletePage, savePage } from './actions';

export default function PageForm({ page, units, user, parentSlug }: { page: Page | null; units: OrgUnit[]; user: CurrentUser; parentSlug?: string }) {
  const isHome = page?.slug === 'home';
  const isAuthor = user.role === 'AUTHOR';
  const unitLocked = user.role !== 'ADMIN' && user.unitId != null;

  return (
    <FormShell
      action={savePage.bind(null, page?.id ?? null)}
      extraActions={
        page && !isHome && !isAuthor ? (
          <DeleteButton action={deletePage.bind(null, page.id)} confirmText="Delete this page permanently? Menu links to it will stop working." />
        ) : null
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <LocaleTabs
              en={
                <>
                  <Field label="Title *" htmlFor="titleEn">
                    <TextInput name="titleEn" defaultValue={page?.titleEn ?? ''} required />
                  </Field>
                  <Field label="Summary" hint="Used in search results and for search engines." htmlFor="summaryEn">
                    <TextArea name="summaryEn" defaultValue={page?.summaryEn ?? ''} />
                  </Field>
                  {!isHome && (
                    <Field label="Text">
                      <RichTextEditor name="bodyEn" defaultValue={page?.bodyEn} minHeight={300} />
                    </Field>
                  )}
                </>
              }
              sw={
                <>
                  <Field label="Kichwa (Title)" htmlFor="titleSw">
                    <TextInput name="titleSw" defaultValue={page?.titleSw ?? ''} />
                  </Field>
                  <Field label="Muhtasari (Summary)" htmlFor="summarySw">
                    <TextArea name="summarySw" defaultValue={page?.summarySw ?? ''} />
                  </Field>
                  {!isHome && (
                    <Field label="Maandishi (Text)">
                      <RichTextEditor name="bodySw" defaultValue={page?.bodySw} minHeight={300} />
                    </Field>
                  )}
                </>
              }
            />
          </Card>

          <Card title={isHome ? 'Homepage blocks' : 'Blocks (optional)'}>
            <BlockEditor name="blocks" defaultValue={parseBlocks(page?.blocks) as unknown as Record<string, unknown>[]} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Publishing">
            <div className="space-y-4">
              <Field label="Status" htmlFor="status" hint={isAuthor ? 'Authors save drafts; an editor publishes them.' : undefined}>
                <Select
                  name="status"
                  defaultValue={page?.status ?? 'DRAFT'}
                  disabled={isAuthor || isHome}
                  options={[
                    { value: 'DRAFT', label: 'Draft' },
                    { value: 'PUBLISHED', label: 'Published' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ]}
                />
                {isHome && <input type="hidden" name="status" value="PUBLISHED" />}
              </Field>
              {!isHome && (
                <>
                  <Field
                    label="Address"
                    htmlFor="slug"
                    hint="Path after /en/ — use slashes for sub-pages, e.g. about/history. Changing it updates sub-pages and menu links."
                  >
                    <TextInput name="slug" defaultValue={page?.slug ?? (parentSlug ? `${parentSlug}/` : '')} placeholder="about/our-history" />
                  </Field>
                  <Field label="Order in section menu" hint="Lower numbers come first." htmlFor="sortOrder">
                    <TextInput type="number" name="sortOrder" defaultValue={page?.sortOrder ?? 0} className="w-28" />
                  </Field>
                </>
              )}
            </div>
          </Card>

          {!isHome && (
            <Card title="Banner">
              <MediaPicker name="heroImage" label="Banner photo" defaultValue={page?.heroImage} hint="Wide photo at the top. Empty = default campus photo." />
            </Card>
          )}

          <Card title="School / unit">
            <Select
              name="unitId"
              aria-label="School or unit"
              defaultValue={page?.unitId ?? (unitLocked ? user.unitId! : '')}
              disabled={unitLocked}
              options={[{ value: '', label: 'Whole university' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]}
            />
          </Card>
        </div>
      </div>
    </FormShell>
  );
}
