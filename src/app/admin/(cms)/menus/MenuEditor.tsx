'use client';

import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { MediaField, markDirty } from '@/components/admin/MediaLibrary';
import { cn } from '@/utils/helpers';
import type { MenuNodeInput } from './actions';

type Node = MenuNodeInput & { key: string };
const key = () => Math.random().toString(36).slice(2, 10);
const withKeys = (nodes: MenuNodeInput[]): Node[] => nodes.map((n) => ({ ...n, key: key(), children: withKeys(n.children) }));
const strip = (nodes: Node[]): MenuNodeInput[] => nodes.map(({ key: _k, children, ...rest }) => ({ ...rest, children: strip(children as Node[]) }));

const input = 'w-full border border-neutral-300 bg-white px-2 py-1 text-sm focus:border-brand focus:outline-none';

/** Tree editor for one menu. Operations work on a path of indexes into the tree. */
export default function MenuEditor({
  initial,
  pages,
  showRows,
  showTeasers,
}: {
  initial: MenuNodeInput[];
  pages: { slug: string; title: string }[];
  showRows: boolean;
  showTeasers: boolean;
}) {
  const [tree, setTree] = useState<Node[]>(() => withKeys(initial));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = (next: Node[]) => {
    setTree(next);
    requestAnimationFrame(() => markDirty(inputRef.current));
  };

  // Helpers operating on the sibling list that contains `path`.
  const edit = (path: number[], fn: (siblings: Node[], index: number) => Node[]) => {
    const rec = (list: Node[], depth: number): Node[] =>
      depth === path.length - 1
        ? fn([...list], path[depth])
        : list.map((n, i) => (i === path[depth] ? { ...n, children: rec(n.children as Node[], depth + 1) } : n));
    commit(rec(tree, 0));
  };
  const update = (path: number[], patch: Partial<Node>) => edit(path, (s, i) => s.map((n, j) => (j === i ? { ...n, ...patch } : n)));
  const remove = (path: number[]) => edit(path, (s, i) => s.filter((_, j) => j !== i));
  const moveBy = (path: number[], dir: -1 | 1) =>
    edit(path, (s, i) => {
      if (i + dir < 0 || i + dir >= s.length) return s;
      [s[i], s[i + dir]] = [s[i + dir], s[i]];
      return s;
    });
  // Indent: become the last child of the previous sibling.
  const indent = (path: number[]) =>
    edit(path, (s, i) => {
      if (i === 0) return s;
      const item = s[i];
      const prev = { ...s[i - 1], children: [...(s[i - 1].children as Node[]), item] };
      return s.filter((_, j) => j !== i).map((n, j) => (j === i - 1 ? prev : n));
    });
  // Outdent: move after the parent.
  const outdent = (path: number[]) => {
    if (path.length < 2) return;
    const parentPath = path.slice(0, -1);
    const childIndex = path[path.length - 1];
    edit(parentPath, (s, pi) => {
      const parent = s[pi];
      const children = [...(parent.children as Node[])];
      const [item] = children.splice(childIndex, 1);
      const next = [...s];
      next[pi] = { ...parent, children };
      next.splice(pi + 1, 0, item);
      return next;
    });
  };
  const addChild = (path: number[]) => {
    const item: Node = { key: key(), labelEn: 'New item', children: [] };
    if (path.length === 0) {
      commit([...tree, item]);
    } else {
      edit(path, (s, i) => s.map((n, j) => (j === i ? { ...n, children: [...(n.children as Node[]), item] } : n)));
    }
    setOpenKey(item.key);
  };

  const renderList = (nodes: Node[], parentPath: number[]) => (
    <ul className={cn('space-y-1', parentPath.length > 0 && 'ml-6 mt-1 border-l-2 border-neutral-200 pl-3')}>
      {nodes.map((n, i) => {
        const path = [...parentPath, i];
        const depth = path.length;
        const open = openKey === n.key;
        const top = depth === 1;
        return (
          <li key={n.key}>
            <div className={cn('flex items-center gap-1 border bg-white px-2 py-1.5', open ? 'border-brand' : 'border-neutral-200')}>
              <button type="button" className="min-w-0 flex-1 truncate text-left text-sm" onClick={() => setOpenKey(open ? null : n.key)} aria-expanded={open}>
                <span className="font-medium">{n.labelEn || '(no label)'}</span>
                <span className="ml-2 font-mono text-xs text-neutral-400">{n.url || (n.children.length ? '' : 'no link')}</span>
                {top && showRows && <span className="ml-2 text-xs text-neutral-500">{n.navRow === 1 ? 'white row' : 'green row'}</span>}
              </button>
              <Btn label="Move up" onClick={() => moveBy(path, -1)} disabled={i === 0}><ChevronUp className="h-4 w-4" /></Btn>
              <Btn label="Move down" onClick={() => moveBy(path, 1)} disabled={i === nodes.length - 1}><ChevronDown className="h-4 w-4" /></Btn>
              <Btn label="Move out one level" onClick={() => outdent(path)} disabled={depth === 1}><ArrowLeft className="h-4 w-4" /></Btn>
              <Btn label="Move into the item above" onClick={() => indent(path)} disabled={i === 0 || depth >= 3}><ArrowRight className="h-4 w-4" /></Btn>
              {depth < 3 && <Btn label="Add sub-item" onClick={() => addChild(path)}><Plus className="h-4 w-4" /></Btn>}
              <Btn
                label="Delete"
                onClick={() => {
                  if (window.confirm(n.children.length ? 'Delete this item and all its sub-items?' : 'Delete this item?')) remove(path);
                }}
              >
                <Trash2 className="h-4 w-4 text-red-700" />
              </Btn>
            </div>
            {open && (
              <div className="grid gap-3 border border-t-0 border-brand bg-neutral-50 p-3 md:grid-cols-2">
                <label className="block text-sm">
                  English label *
                  <input className={input} value={n.labelEn} onChange={(e) => update(path, { labelEn: e.target.value })} />
                </label>
                <label className="block text-sm">
                  Kiswahili label
                  <input className={input} value={n.labelSw ?? ''} onChange={(e) => update(path, { labelSw: e.target.value })} />
                </label>
                <label className="block text-sm md:col-span-2">
                  Link
                  <input
                    className={input}
                    list="menu-pages"
                    value={n.url ?? ''}
                    placeholder="/about/vision, /news, https://… — leave empty for a heading that only opens sub-items"
                    onChange={(e) => update(path, { url: e.target.value })}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-brand" checked={!!n.newTab} onChange={(e) => update(path, { newTab: e.target.checked })} />
                  Open in a new tab (external sites)
                </label>
                {top && showRows && (
                  <label className="block text-sm">
                    Navigation row
                    <select className={input} value={n.navRow ?? 2} onChange={(e) => update(path, { navRow: Number(e.target.value) })}>
                      <option value={1}>White row (target groups)</option>
                      <option value={2}>Green row (topics)</option>
                    </select>
                  </label>
                )}
                {top && showTeasers && (
                  <div className="space-y-3 md:col-span-2">
                    <p className="text-xs font-semibold uppercase text-neutral-500">Mega-menu teaser (left side of the opened menu)</p>
                    <MediaField label="Teaser photo" value={n.teaserImage ?? ''} onChange={(v) => update(path, { teaserImage: v })} />
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="block text-sm">
                        Teaser text (English)
                        <textarea className={input} rows={2} value={n.teaserTextEn ?? ''} onChange={(e) => update(path, { teaserTextEn: e.target.value })} />
                      </label>
                      <label className="block text-sm">
                        Teaser text (Kiswahili)
                        <textarea className={input} rows={2} value={n.teaserTextSw ?? ''} onChange={(e) => update(path, { teaserTextSw: e.target.value })} />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
            {n.children.length > 0 && renderList(n.children as Node[], path)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div>
      <input ref={inputRef} type="hidden" name="tree" value={JSON.stringify(strip(tree))} />
      <datalist id="menu-pages">
        {pages.map((p) => (
          <option key={p.slug} value={`/${p.slug}`}>
            {p.title}
          </option>
        ))}
        <option value="/news">News</option>
        <option value="/news?type=announcements">Announcements</option>
        <option value="/events">Events</option>
      </datalist>
      {renderList(tree, [])}
      <button
        type="button"
        onClick={() => addChild([])}
        className="mt-3 flex items-center gap-1 border border-dashed border-neutral-400 px-4 py-2 text-sm font-semibold text-neutral-700 hover:border-brand hover:text-brand-dark"
      >
        <Plus className="h-4 w-4" /> Add top-level item
      </button>
    </div>
  );
}

function Btn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="p-1 text-neutral-600 hover:bg-neutral-100 disabled:opacity-25">
      {children}
    </button>
  );
}
