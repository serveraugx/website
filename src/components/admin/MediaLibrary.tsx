'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, ImageIcon, Upload, X } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface MediaItem {
  id: number;
  path: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  altEn: string | null;
}

/** Notify the surrounding <form> that a hidden input changed (FormShell tracks unsaved changes). */
export function markDirty(el: HTMLElement | null) {
  el?.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Upload one file to the media library; returns the stored item. */
export async function uploadFile(file: File, alt?: string): Promise<MediaItem> {
  const body = new FormData();
  body.append('file', file);
  if (alt) body.append('altEn', alt);
  const res = await fetch('/api/admin/media', { method: 'POST', body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? 'Upload failed.');
  return json.item;
}

/** Modal: browse, search and upload media; calls onSelect with the chosen item. */
export function MediaLibraryDialog({
  open,
  kind,
  onClose,
  onSelect,
}: {
  open: boolean;
  kind: 'image' | 'file' | 'any';
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
}) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: MediaItem[]; pages: number }>({ items: [], pages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ q, page: String(page), ...(kind !== 'any' ? { kind } : {}) });
    const res = await fetch(`/api/admin/media?${params}`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [q, page, kind]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setError('');
    try {
      let last: MediaItem | null = null;
      for (const f of Array.from(files)) last = await uploadFile(f);
      if (files.length === 1 && last) onSelect(last);
      else {
        setPage(1);
        await load();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Media library"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 p-4">
          <h2 className="font-semibold">Media library</h2>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by file name…"
            className="ml-auto w-64 border border-neutral-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            <Upload className="h-4 w-4" /> {uploading ? 'Uploading…' : 'Upload'}
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            accept={kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : undefined}
            onChange={(e) => onUpload(e.target.files)}
          />
          <button type="button" onClick={onClose} className="p-1 text-neutral-500 hover:text-neutral-900" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

        <div className="flex-1 overflow-y-auto p-4">
          {loading && data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">Loading…</p>
          ) : data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">No files found.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {data.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="group block w-full border border-neutral-200 text-left hover:border-brand focus:border-brand"
                    title={item.filename}
                  >
                    <span className="flex aspect-square items-center justify-center overflow-hidden bg-neutral-100">
                      {item.mimeType.startsWith('image/') ? (
                        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnails, any size
                        <img src={item.path} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <FileText className="h-10 w-10 text-neutral-400" />
                      )}
                    </span>
                    <span className="block truncate px-2 py-1 text-xs text-neutral-600">{item.filename}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {data.pages > 1 && (
          <div className="flex items-center justify-end gap-3 border-t border-neutral-200 p-3 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1 disabled:opacity-40">
              ← Previous
            </button>
            <span>
              {page} / {data.pages}
            </span>
            <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="px-3 py-1 disabled:opacity-40">
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Controlled media field (used directly inside the block editor). */
export function MediaField({
  value,
  onChange,
  kind = 'image',
  label,
  hint,
}: {
  value: string;
  onChange: (path: string) => void;
  kind?: 'image' | 'file';
  label: string;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-neutral-800">{label}</p>
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex shrink-0 items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-100',
            kind === 'image' ? 'h-24 w-36' : 'h-12 w-12',
          )}
        >
          {value && kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of an arbitrary path
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : kind === 'image' ? (
            <ImageIcon className="h-8 w-8 text-neutral-300" />
          ) : (
            <FileText className={cn('h-6 w-6', value ? 'text-brand' : 'text-neutral-300')} />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          {value && <p className="truncate text-xs text-neutral-500">{value}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(true)} className="border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-50">
              {value ? 'Change' : 'Choose'}
            </button>
            {value && (
              <button type="button" onClick={() => onChange('')} className="px-3 py-1.5 text-sm text-red-700 hover:underline">
                Remove
              </button>
            )}
          </div>
          {hint && <p className="text-xs text-neutral-500">{hint}</p>}
        </div>
      </div>
      <MediaLibraryDialog
        open={open}
        kind={kind}
        onClose={() => setOpen(false)}
        onSelect={(item) => {
          onChange(item.path);
          setOpen(false);
        }}
      />
    </div>
  );
}

/** Form field: pick an image/file from the media library (stores its path in a hidden input). */
export function MediaPicker({
  name,
  defaultValue,
  kind = 'image',
  label,
  hint,
}: {
  name: string;
  defaultValue?: string | null;
  kind?: 'image' | 'file';
  label: string;
  hint?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={inputRef} type="hidden" name={name} value={value} />
      <MediaField
        value={value}
        kind={kind}
        label={label}
        hint={hint}
        onChange={(v) => {
          setValue(v);
          // Wait for React to write the hidden input's value, then notify the form.
          requestAnimationFrame(() => markDirty(inputRef.current));
        }}
      />
    </div>
  );
}
