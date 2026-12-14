'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/admin/guard';
import { cn } from '@/utils/helpers';

function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
    >
      {pending ? 'Saving…' : label}
    </button>
  );
}

/**
 * Form wrapper for CMS editors: runs a server action, shows success/error messages,
 * keeps a sticky save bar, and warns before leaving with unsaved changes.
 */
export default function FormShell({
  action,
  children,
  saveLabel = 'Save',
  extraActions,
  className,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  saveLabel?: string;
  extraActions?: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useFormState(action, {});
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <form
      ref={formRef}
      action={formAction}
      onChange={() => setDirty(true)}
      // Custom editors (rich text, blocks, media) dispatch this event when they change hidden inputs.
      onInput={() => setDirty(true)}
      className={cn('space-y-6', className)}
    >
      {state.error && (
        <p role="alert" className="border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.ok && !dirty && (
        <p role="status" className="border-l-4 border-green-600 bg-green-50 px-4 py-3 text-sm text-green-800">
          {state.ok}
        </p>
      )}

      {children}

      <div className="sticky bottom-0 z-10 -mx-6 flex items-center justify-between gap-3 border-t border-neutral-200 bg-white/95 px-6 py-3 backdrop-blur">
        <span className="text-xs text-neutral-500">{dirty ? 'Unsaved changes' : ''}</span>
        <div className="flex items-center gap-3">
          {extraActions}
          <SaveButton label={saveLabel} />
        </div>
      </div>
    </form>
  );
}
