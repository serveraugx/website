'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import { uploadFile } from '@/components/admin/MediaLibrary';
import { cn } from '@/utils/helpers';

/** Drag-and-drop / click uploader for the media page. */
export default function Uploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const errs: string[] = [];
    const list = Array.from(files);
    for (const [i, f] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${list.length}: ${f.name}`);
      try {
        await uploadFile(f);
      } catch (e) {
        errs.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy('');
    setErrors(errs);
    if (inputRef.current) inputRef.current.value = '';
    router.refresh();
  };

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files);
        }}
        disabled={!!busy}
        className={cn(
          'flex w-full flex-col items-center gap-2 border-2 border-dashed bg-white px-4 py-8 text-sm text-neutral-600',
          over ? 'border-brand bg-brand-light' : 'border-neutral-300 hover:border-brand',
        )}
      >
        <Upload className="h-6 w-6 text-brand" />
        {busy || 'Drop images or documents here, or click to choose files'}
        <span className="text-xs text-neutral-500">JPG, PNG, WebP, GIF (max 15 MB) · PDF, Word, Excel, PowerPoint (max 30 MB). Large photos are resized automatically.</span>
      </button>
      <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      {errors.length > 0 && (
        <ul className="mt-2 space-y-1 bg-red-50 px-4 py-2 text-sm text-red-700">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
