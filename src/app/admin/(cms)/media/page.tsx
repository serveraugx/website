import Link from 'next/link';
import { FileText } from 'lucide-react';
import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { FilterBar, PageHeader, Pagination, Select, TextInput } from '@/components/admin/ui';
import Uploader from './Uploader';

export const dynamic = 'force-dynamic';
const PER_PAGE = 48;

export default async function MediaAdmin({ searchParams }: { searchParams: { q?: string; kind?: string; page?: string; deleted?: string } }) {
  await actor('AUTHOR');
  const q = (searchParams.q ?? '').trim();
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where = {
    ...(q ? { OR: [{ filename: { contains: q } }, { altEn: { contains: q } }] } : {}),
    ...(searchParams.kind === 'image'
      ? { mimeType: { startsWith: 'image/' } }
      : searchParams.kind === 'file'
        ? { NOT: { mimeType: { startsWith: 'image/' } } }
        : {}),
  };
  const [items, total] = await Promise.all([
    db.media.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.media.count({ where }),
  ]);
  return (
    <div>
      <PageHeader title="Media" description={`${total} files`} />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The file was deleted.</p>}
      <Uploader />
      <FilterBar>
        <TextInput name="q" defaultValue={q} placeholder="Search file names…" className="w-64" aria-label="Search" />
        <Select
          name="kind"
          aria-label="Kind"
          defaultValue={searchParams.kind ?? ''}
          className="w-40"
          options={[
            { value: '', label: 'All files' },
            { value: 'image', label: 'Images' },
            { value: 'file', label: 'Documents' },
          ]}
        />
        <button className="border border-neutral-300 bg-white px-4 py-2 text-sm hover:bg-neutral-50">Filter</button>
      </FilterBar>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
        {items.map((m) => (
          <li key={m.id}>
            <Link href={`/admin/media/${m.id}`} className="block border border-neutral-200 bg-white hover:border-brand" title={m.filename}>
              <span className="flex aspect-square items-center justify-center overflow-hidden bg-neutral-100">
                {m.mimeType.startsWith('image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                  <img src={m.path} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <FileText className="h-10 w-10 text-neutral-400" />
                )}
              </span>
              <span className="block truncate px-2 py-1 text-xs text-neutral-600">{m.filename}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} href={(n) => `?${new URLSearchParams({ ...searchParams, page: String(n) } as Record<string, string>)}`} />
    </div>
  );
}
