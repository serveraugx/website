'use client';

import { useFormStatus } from 'react-dom';

/**
 * Delete button placed inside an editor form: submits the same form to a different
 * server action (formAction) after a confirmation prompt.
 */
export default function DeleteButton({
  action,
  confirmText = 'Delete this item permanently? This cannot be undone.',
  label = 'Delete',
}: {
  action: (formData: FormData) => void | Promise<void>;
  confirmText?: string;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      formAction={action}
      formNoValidate
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
      className="px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
