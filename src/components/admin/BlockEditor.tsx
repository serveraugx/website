'use client';

import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react';
import { ICONS } from '@/lib/blocks/schema';
import { cn } from '@/utils/helpers';
import { MediaField, markDirty } from './MediaLibrary';
import RichTextEditor from './RichTextEditor';

/* ───────────── Field descriptors ─────────────
 * Each block type is described by a list of fields; the editor renders forms from these.
 * Keep in sync with src/lib/blocks/schema.ts (the server validates every save against it).
 */
type L10n = { en: string; sw?: string };
type Json = Record<string, unknown>;

type FieldDef =
  | { key: string; label: string; kind: 'l10n' | 'l10nText' | 'l10nHtml'; optional?: boolean; hint?: string }
  | { key: string; label: string; kind: 'text' | 'href'; optional?: boolean; hint?: string }
  | { key: string; label: string; kind: 'image'; optional?: boolean; hint?: string }
  | { key: string; label: string; kind: 'number'; min: number; max: number }
  | { key: string; label: string; kind: 'select'; options: { value: string | number; label: string }[]; numeric?: boolean }
  | { key: string; label: string; kind: 'multi'; options: { value: string; label: string }[] }
  | { key: string; label: string; kind: 'items'; max: number; itemLabel: string; fields: FieldDef[] }
  | { key: string; label: string; kind: 'group'; optional: true; fields: FieldDef[] };

const ICON_OPTIONS = ICONS.map((i) => ({ value: i, label: i }));

const BLOCKS: Record<string, { label: string; description: string; fields: FieldDef[]; create: () => Json }> = {
  stage: {
    label: 'Hero (photo + claim)',
    description: 'Large photo with a white text box and a green button. Use once, at the top of the homepage.',
    fields: [
      { key: 'image', label: 'Photo', kind: 'image', hint: 'Wide landscape photo, at least 1600 px wide.' },
      { key: 'imageAlt', label: 'Photo description (for screen readers)', kind: 'l10n', optional: true },
      { key: 'credit', label: 'Photo credit', kind: 'text', optional: true },
      { key: 'title', label: 'Title', kind: 'l10n' },
      { key: 'text', label: 'Text', kind: 'l10nText' },
      { key: 'buttonLabel', label: 'Button label', kind: 'l10n' },
      { key: 'href', label: 'Button link', kind: 'href' },
    ],
    create: () => ({ image: '', title: { en: '' }, text: { en: '' }, buttonLabel: { en: 'Read more' }, href: '/' }),
  },
  heading: {
    label: 'Section heading',
    description: 'Small uppercase label with a large green title.',
    fields: [
      { key: 'kicker', label: 'Label above the title', kind: 'l10n', optional: true },
      { key: 'title', label: 'Title', kind: 'l10n' },
      { key: 'level', label: 'Heading level', kind: 'select', numeric: true, options: [{ value: 2, label: 'Section (H2)' }, { value: 1, label: 'Main page title (H1)' }] },
    ],
    create: () => ({ title: { en: '' }, level: 2 }),
  },
  postList: {
    label: 'News / announcements tiles',
    description: 'Shows the latest published posts automatically.',
    fields: [
      { key: 'postType', label: 'Show', kind: 'select', options: [{ value: 'NEWS', label: 'News' }, { value: 'ANNOUNCEMENT', label: 'Announcements' }] },
      { key: 'limit', label: 'Number of tiles', kind: 'number', min: 1, max: 12 },
      { key: 'buttonLabel', label: 'Button label', kind: 'l10n', optional: true },
      { key: 'buttonHref', label: 'Button link', kind: 'href', optional: true },
    ],
    create: () => ({ postType: 'NEWS', limit: 8 }),
  },
  iconLinks: {
    label: 'Icon links ("Current topics")',
    description: 'A centered row of links with icons.',
    fields: [
      { key: 'title', label: 'Title', kind: 'l10n' },
      {
        key: 'items', label: 'Links', kind: 'items', max: 8, itemLabel: 'Link',
        fields: [
          { key: 'icon', label: 'Icon', kind: 'select', options: ICON_OPTIONS },
          { key: 'label', label: 'Label', kind: 'l10n' },
          { key: 'href', label: 'Link', kind: 'href' },
        ],
      },
    ],
    create: () => ({ title: { en: 'Current Topics:' }, items: [] }),
  },
  topicTiles: {
    label: 'Topic tiles (photos)',
    description: 'Up to three photo tiles with captions; optionally a green tile first.',
    fields: [
      {
        key: 'highlight', label: 'Green highlight tile', kind: 'group', optional: true,
        fields: [
          { key: 'title', label: 'Big text (use new lines)', kind: 'l10nText' },
          { key: 'linkLabel', label: 'Link label', kind: 'l10n' },
          { key: 'href', label: 'Link', kind: 'href' },
        ],
      },
      {
        key: 'items', label: 'Tiles', kind: 'items', max: 6, itemLabel: 'Tile',
        fields: [
          { key: 'category', label: 'Category (small green text)', kind: 'l10n' },
          { key: 'title', label: 'Title', kind: 'l10n' },
          { key: 'image', label: 'Photo', kind: 'image' },
          { key: 'href', label: 'Link', kind: 'href' },
        ],
      },
    ],
    create: () => ({ items: [] }),
  },
  unitTiles: {
    label: 'Schools & institutes tiles',
    description: 'Lists schools/centres from "Schools & Centres" automatically.',
    fields: [
      {
        key: 'unitTypes', label: 'Include', kind: 'multi',
        options: [
          { value: 'SCHOOL', label: 'Schools' },
          { value: 'INSTITUTE', label: 'Institutes' },
          { value: 'CENTRE', label: 'Centres' },
          { value: 'DIRECTORATE', label: 'Directorates' },
          { value: 'OFFICE', label: 'Offices' },
        ],
      },
    ],
    create: () => ({ unitTypes: ['SCHOOL', 'INSTITUTE'] }),
  },
  text: {
    label: 'Text',
    description: 'Formatted text, in one or two columns.',
    fields: [
      { key: 'title', label: 'Title', kind: 'l10n', optional: true },
      { key: 'html', label: 'Text', kind: 'l10nHtml' },
      { key: 'columns', label: 'Columns', kind: 'select', numeric: true, options: [{ value: 1, label: 'One column' }, { value: 2, label: 'Two columns' }] },
    ],
    create: () => ({ html: { en: '' }, columns: 1 }),
  },
  statistics: {
    label: 'Big numbers',
    description: 'Large green numbers with a label (max. 4).',
    fields: [
      {
        key: 'items', label: 'Numbers', kind: 'items', max: 4, itemLabel: 'Number',
        fields: [
          { key: 'value', label: 'Number', kind: 'text' },
          { key: 'label', label: 'Label', kind: 'l10n' },
          { key: 'href', label: 'Link', kind: 'href', optional: true },
        ],
      },
    ],
    create: () => ({ items: [] }),
  },
  figures: {
    label: 'Figures (orange tiles)',
    description: 'Orange tiles with key figures (max. 4).',
    fields: [
      { key: 'title', label: 'Title', kind: 'l10n' },
      {
        key: 'items', label: 'Figures', kind: 'items', max: 4, itemLabel: 'Figure',
        fields: [
          { key: 'value', label: 'Number', kind: 'text' },
          { key: 'label', label: 'Label', kind: 'l10n' },
          { key: 'href', label: 'Link', kind: 'href', optional: true },
        ],
      },
    ],
    create: () => ({ title: { en: 'SUZA in Figures' }, items: [] }),
  },
  video: {
    label: 'Video (YouTube)',
    description: 'Green panel with a photo; the YouTube video loads only when played.',
    fields: [
      { key: 'title', label: 'Title', kind: 'l10n' },
      { key: 'image', label: 'Preview photo', kind: 'image' },
      { key: 'youtubeId', label: 'YouTube video ID or link', kind: 'text', hint: 'e.g. https://youtu.be/RU8ZxLn2qGE' },
    ],
    create: () => ({ title: { en: '' }, image: '', youtubeId: '' }),
  },
  textImage: {
    label: 'Text with image',
    description: 'Text on the left, image on the right, optional button.',
    fields: [
      { key: 'title', label: 'Title', kind: 'l10n' },
      { key: 'html', label: 'Text', kind: 'l10nHtml' },
      { key: 'image', label: 'Image', kind: 'image' },
      { key: 'imageAlt', label: 'Image description', kind: 'l10n', optional: true },
      { key: 'buttonLabel', label: 'Button label', kind: 'l10n', optional: true },
      { key: 'href', label: 'Button link', kind: 'href', optional: true },
    ],
    create: () => ({ title: { en: '' }, html: { en: '' }, image: '' }),
  },
  people: {
    label: 'People list',
    description: 'Shows people from "People" with photos.',
    fields: [
      { key: 'group', label: 'Group', kind: 'select', options: [{ value: 'LEADERSHIP', label: 'University leadership' }, { value: 'FORMER_VC', label: 'Former Vice Chancellors' }, { value: 'STAFF', label: 'Staff' }] },
      { key: 'filter', label: 'Show', kind: 'select', options: [{ value: 'all', label: 'Everyone in the group (photo cards)' }, { value: 'directory', label: 'Staff directory (people with a position, with phone and email)' }] },
    ],
    create: () => ({ group: 'LEADERSHIP', filter: 'all' }),
  },
  button: {
    label: 'Button',
    description: 'A centered green button.',
    fields: [
      { key: 'label', label: 'Label', kind: 'l10n' },
      { key: 'href', label: 'Link', kind: 'href' },
    ],
    create: () => ({ label: { en: '' }, href: '/' }),
  },
};

/* ───────────── Inputs ───────────── */

const input = 'w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand focus:outline-none';

function L10nInput({ label, value, onChange, kind, hint }: { label: string; value?: L10n; onChange: (v: L10n) => void; kind: 'l10n' | 'l10nText' | 'l10nHtml'; hint?: string }) {
  const v = value ?? { en: '' };
  if (kind === 'l10nHtml') {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-800">{label}</p>
        <p className="text-xs font-semibold uppercase text-neutral-500">English</p>
        <RichTextEditor defaultValue={v.en} onChange={(en) => onChange({ ...v, en })} minHeight={120} />
        <p className="text-xs font-semibold uppercase text-neutral-500">Kiswahili</p>
        <RichTextEditor defaultValue={v.sw} onChange={(sw) => onChange({ ...v, sw })} minHeight={120} />
      </div>
    );
  }
  const Tag = kind === 'l10nText' ? 'textarea' : 'input';
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-neutral-800">{label}</p>
      <div className="grid gap-2 md:grid-cols-2">
        {(['en', 'sw'] as const).map((lang) => (
          <label key={lang} className="block">
            <span className="mb-0.5 block text-[0.7rem] font-semibold uppercase text-neutral-500">{lang === 'en' ? 'English' : 'Kiswahili'}</span>
            <Tag
              className={input}
              rows={kind === 'l10nText' ? 3 : undefined}
              value={v[lang] ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...v, [lang]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

function FieldInput({ def, value, onChange }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  switch (def.kind) {
    case 'l10n':
    case 'l10nText':
    case 'l10nHtml':
      return <L10nInput label={def.label + ('optional' in def && def.optional ? ' (optional)' : '')} kind={def.kind} value={value as L10n} onChange={onChange} hint={'hint' in def ? def.hint : undefined} />;
    case 'text':
    case 'href':
      return (
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-neutral-800">
            {def.label}
            {def.optional ? ' (optional)' : ''}
          </span>
          <input
            className={input}
            value={(value as string) ?? ''}
            placeholder={def.kind === 'href' ? '/admission/fees or https://…' : undefined}
            onChange={(e) => onChange(e.target.value)}
          />
          {def.hint ? (
            <span className="mt-1 block text-xs text-neutral-500">{def.hint}</span>
          ) : def.kind === 'href' ? (
            <span className="mt-1 block text-xs text-neutral-500">Internal links without /en or /sw, e.g. /about/vision</span>
          ) : null}
        </label>
      );
    case 'image':
      return <MediaField label={def.label + (def.optional ? ' (optional)' : '')} value={(value as string) ?? ''} onChange={onChange} hint={def.hint} />;
    case 'number':
      return (
        <label className="block w-40">
          <span className="mb-1 block text-sm font-medium text-neutral-800">{def.label}</span>
          <input type="number" min={def.min} max={def.max} className={input} value={(value as number) ?? def.min} onChange={(e) => onChange(Number(e.target.value))} />
        </label>
      );
    case 'select':
      return (
        <label className="block max-w-xs">
          <span className="mb-1 block text-sm font-medium text-neutral-800">{def.label}</span>
          <select className={input} value={String(value ?? def.options[0].value)} onChange={(e) => onChange(def.numeric ? Number(e.target.value) : e.target.value)}>
            {def.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      );
    case 'multi': {
      const selected = (value as string[]) ?? [];
      return (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-neutral-800">{def.label}</legend>
          <div className="flex flex-wrap gap-4">
            {def.options.map((o) => (
              <label key={o.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-brand"
                  checked={selected.includes(o.value)}
                  onChange={(e) => onChange(e.target.checked ? [...selected, o.value] : selected.filter((s) => s !== o.value))}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      );
    }
    case 'group': {
      const enabled = value != null;
      return (
        <div className="border border-dashed border-neutral-300 p-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="accent-brand" checked={enabled} onChange={(e) => onChange(e.target.checked ? {} : undefined)} />
            {def.label}
          </label>
          {enabled && (
            <div className="mt-3 space-y-3">
              <Fields defs={def.fields} value={value as Json} onChange={onChange} />
            </div>
          )}
        </div>
      );
    }
    case 'items': {
      const items = (value as Json[]) ?? [];
      const set = (next: Json[]) => onChange(next);
      return (
        <div>
          <p className="mb-2 text-sm font-medium text-neutral-800">
            {def.label} <span className="text-neutral-500">({items.length}/{def.max})</span>
          </p>
          <ol className="space-y-3">
            {items.map((item, i) => (
              <li key={i} className="border border-neutral-200 bg-neutral-50 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase text-neutral-500">
                  {def.itemLabel} {i + 1}
                  <span className="flex gap-1">
                    <IconBtn label="Move up" disabled={i === 0} onClick={() => set(move(items, i, -1))}>
                      <ChevronUp className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn label="Move down" disabled={i === items.length - 1} onClick={() => set(move(items, i, 1))}>
                      <ChevronDown className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn label="Remove" onClick={() => set(items.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4 text-red-700" />
                    </IconBtn>
                  </span>
                </div>
                <div className="space-y-3">
                  <Fields defs={def.fields} value={item} onChange={(v) => set(items.map((it, j) => (j === i ? v : it)))} />
                </div>
              </li>
            ))}
          </ol>
          {items.length < def.max && (
            <button type="button" onClick={() => set([...items, {}])} className="mt-2 flex items-center gap-1 text-sm font-semibold text-brand-dark hover:underline">
              <Plus className="h-4 w-4" /> Add {def.itemLabel.toLowerCase()}
            </button>
          )}
        </div>
      );
    }
  }
}

function Fields({ defs, value, onChange }: { defs: FieldDef[]; value: Json; onChange: (v: Json) => void }) {
  return (
    <>
      {defs.map((def) => (
        <FieldInput key={def.key} def={def} value={value?.[def.key]} onChange={(v) => onChange({ ...value, [def.key]: v })} />
      ))}
    </>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className="p-1 hover:bg-neutral-200 disabled:opacity-30">
      {children}
    </button>
  );
}

function move<T>(list: T[], i: number, dir: -1 | 1) {
  const next = [...list];
  [next[i], next[i + dir]] = [next[i + dir], next[i]];
  return next;
}

/* ───────────── Serialization ───────────── */

/** Drop empty optional values so they validate as "absent"; normalize YouTube links to IDs. */
function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    // Localized text { en, sw }: keep `en` (required by the schema) even when only Kiswahili is filled in.
    const keys = Object.keys(value as Json);
    if (keys.length > 0 && keys.every((k) => k === 'en' || k === 'sw')) {
      const { en = '', sw = '' } = value as L10n;
      if (!en.trim() && !sw.trim()) return undefined;
      return sw.trim() ? { en, sw } : { en };
    }
    const out: Json = {};
    for (const [k, v] of Object.entries(value as Json)) {
      const c = clean(v);
      if (c === undefined || c === '') continue;
      out[k] = c;
    }
    return out;
  }
  return value;
}

function youtubeId(v: string) {
  const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{6,20})/);
  return m ? m[1] : v.trim();
}

function serialize(blocks: Json[]) {
  return JSON.stringify(
    blocks.map((b) => {
      const c = clean(b) as Json;
      if (c.type === 'video' && typeof c.youtubeId === 'string') c.youtubeId = youtubeId(c.youtubeId);
      // Required l10n fields must exist even if empty, so the server can report a clear error.
      for (const def of BLOCKS[String(c.type)]?.fields ?? []) {
        if (['l10n', 'l10nText', 'l10nHtml'].includes(def.kind) && !('optional' in def && def.optional) && !c[def.key]) c[def.key] = { en: '' };
      }
      return c;
    }),
  );
}

const newId = () => Math.random().toString(36).slice(2, 10);

/* ───────────── Editor ───────────── */

export default function BlockEditor({ name, defaultValue }: { name: string; defaultValue: Json[] }) {
  const [blocks, setBlocks] = useState<Json[]>(defaultValue);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (next: Json[]) => {
    setBlocks(next);
    requestAnimationFrame(() => markDirty(inputRef.current));
  };

  const add = (type: string) => {
    const block = { id: newId(), type, background: 'white', ...BLOCKS[type].create() };
    update([...blocks, block]);
    setOpenId(block.id);
    setAdding(false);
  };

  return (
    <div>
      <input ref={inputRef} type="hidden" name={name} value={serialize(blocks)} />
      {blocks.length === 0 && <p className="mb-3 text-sm text-neutral-500">No blocks yet. Blocks are shown below the page text.</p>}
      <ol className="space-y-2">
        {blocks.map((block, i) => {
          const def = BLOCKS[String(block.type)];
          const id = String(block.id);
          const open = openId === id;
          const summary =
            (block.title as L10n)?.en || (block.label as L10n)?.en || (block.kicker as L10n)?.en || (block.postType as string) || '';
          return (
            <li key={id} className={cn('border bg-white', open ? 'border-brand' : 'border-neutral-200')}>
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" onClick={() => setOpenId(open ? null : id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open}>
                  <span className="shrink-0 bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-700">{def?.label ?? String(block.type)}</span>
                  <span className="truncate text-sm text-neutral-600">{summary}</span>
                  {block.background === 'gray' && <span className="shrink-0 text-xs text-neutral-400">gray band</span>}
                </button>
                <IconBtn label="Move up" disabled={i === 0} onClick={() => update(move(blocks, i, -1))}>
                  <ChevronUp className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Move down" disabled={i === blocks.length - 1} onClick={() => update(move(blocks, i, 1))}>
                  <ChevronDown className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Duplicate" onClick={() => update([...blocks.slice(0, i + 1), { ...structuredClone(block), id: newId() }, ...blocks.slice(i + 1)])}>
                  <Copy className="h-4 w-4" />
                </IconBtn>
                <IconBtn
                  label="Delete block"
                  onClick={() => {
                    if (window.confirm('Remove this block?')) update(blocks.filter((_, j) => j !== i));
                  }}
                >
                  <Trash2 className="h-4 w-4 text-red-700" />
                </IconBtn>
              </div>
              {open && def && (
                <div className="space-y-4 border-t border-neutral-200 p-4">
                  <p className="text-xs text-neutral-500">{def.description}</p>
                  <label className="block max-w-xs">
                    <span className="mb-1 block text-sm font-medium text-neutral-800">Background</span>
                    <select
                      className={input}
                      value={String(block.background ?? 'white')}
                      onChange={(e) => update(blocks.map((b, j) => (j === i ? { ...b, background: e.target.value } : b)))}
                    >
                      <option value="white">White</option>
                      <option value="gray">Light gray band</option>
                    </select>
                  </label>
                  <Fields defs={def.fields} value={block} onChange={(v) => update(blocks.map((b, j) => (j === i ? v : b)))} />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-3">
        {adding ? (
          <div className="border border-neutral-200 bg-white p-3">
            <p className="mb-2 text-sm font-medium">Add a block</p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(BLOCKS).map(([type, def]) => (
                <li key={type}>
                  <button type="button" onClick={() => add(type)} className="block h-full w-full border border-neutral-200 p-3 text-left hover:border-brand">
                    <span className="block text-sm font-semibold">{def.label}</span>
                    <span className="block text-xs text-neutral-500">{def.description}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setAdding(false)} className="mt-2 text-sm text-neutral-600 hover:underline">
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1 border border-dashed border-neutral-400 px-4 py-2 text-sm font-semibold text-neutral-700 hover:border-brand hover:text-brand-dark">
            <Plus className="h-4 w-4" /> Add block
          </button>
        )}
      </div>
    </div>
  );
}
