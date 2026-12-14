import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, canDelete } from '@/lib/admin/guard';
import { mediaUsage } from '@/lib/admin/media';
import FormShell from '@/components/admin/FormShell';
import DeleteButton from '@/components/admin/DeleteButton';
import { formatBytes } from '@/lib/admin/format';
import { Card, Field, PageHeader, TextInput } from '@/components/admin/ui';
import { deleteMedia, saveMediaAlt } from '../actions';

export const dynamic = 'force-dynamic';

export default async function MediaDetail({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const user = await actor('AUTHOR');
  const media = await db.media.findUnique({ where: { id: Number(params.id) || 0 }, include: { uploadedBy: { select: { name: true } } } });
  if (!media) notFound();
  const usage = await mediaUsage(media.path);
  const isImage = media.mimeType.startsWith('image/');

  return (
    <div>
      <PageHeader title={media.filename} back={{ href: '/admin/media', label: 'Media' }} />
      {searchParams.error === 'in-use' && (
        <p className="mb-4 bg-amber-50 px-4 py-2 text-sm text-amber-800">This file is still used on the website and cannot be deleted.</p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- full preview
            <img src={media.path} alt="" className="mx-auto max-h-[70vh] w-auto" />
          ) : (
            <a href={media.path} target="_blank" rel="noreferrer" className="text-brand-dark hover:underline">
              Open file ↗
            </a>
          )}
        </Card>
        <div className="space-y-6">
          <Card title="File">
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-neutral-500">Address (copy into links)</dt>
                <dd className="break-all font-mono text-xs">{media.path}</dd>
              </div>
              <div className="flex gap-6">
                <div>
                  <dt className="text-neutral-500">Size</dt>
                  <dd>{formatBytes(media.size)}</dd>
                </div>
                {media.width && (
                  <div>
                    <dt className="text-neutral-500">Dimensions</dt>
                    <dd>
                      {media.width} × {media.height}
                    </dd>
                  </div>
                )}
              </div>
              <div>
                <dt className="text-neutral-500">Uploaded</dt>
                <dd>
                  {media.createdAt.toLocaleDateString('en-GB')} · {media.uploadedBy?.name ?? (media.sourceUrl ? 'Imported from old website' : '—')}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Used in</dt>
                <dd>{usage === 0 ? 'Not used' : `${usage} place${usage === 1 ? '' : 's'}`}</dd>
              </div>
            </dl>
          </Card>
          {isImage && (
            <FormShell
              action={saveMediaAlt.bind(null, media.id)}
              extraActions={canDelete(user) && usage === 0 ? <DeleteButton action={deleteMedia.bind(null, media.id)} /> : null}
            >
              <Card title="Description (alt text)">
                <div className="space-y-4">
                  <Field label="English" hint="Describe the image for visitors using screen readers." htmlFor="altEn">
                    <TextInput name="altEn" defaultValue={media.altEn ?? ''} />
                  </Field>
                  <Field label="Kiswahili" htmlFor="altSw">
                    <TextInput name="altSw" defaultValue={media.altSw ?? ''} />
                  </Field>
                </div>
              </Card>
            </FormShell>
          )}
          {!isImage && canDelete(user) && usage === 0 && (
            <form>
              <DeleteButton action={deleteMedia.bind(null, media.id)} />
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
