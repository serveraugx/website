'use client';

import { useState } from 'react';
import { cn } from '@/utils/helpers';

/**
 * English / Kiswahili tabs. Both panels stay mounted (only hidden), so every
 * input is submitted with the form regardless of the visible tab.
 */
export default function LocaleTabs({ en, sw, swHint = true }: { en: React.ReactNode; sw: React.ReactNode; swHint?: boolean }) {
  const [tab, setTab] = useState<'en' | 'sw'>('en');
  return (
    <div>
      <div role="tablist" className="mb-4 flex gap-1 border-b border-neutral-200">
        {(
          [
            ['en', 'English'],
            ['sw', 'Kiswahili'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm font-semibold',
              tab === key ? 'border-brand text-brand-dark' : 'border-transparent text-neutral-500 hover:text-neutral-800',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div hidden={tab !== 'en'} className="space-y-4">
        {en}
      </div>
      <div hidden={tab !== 'sw'} className="space-y-4">
        {swHint && (
          <p className="bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
            Leave Kiswahili fields empty to show the English text on the Kiswahili site.
          </p>
        )}
        {sw}
      </div>
    </div>
  );
}
