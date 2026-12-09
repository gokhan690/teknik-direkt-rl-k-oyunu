import type { ReactNode } from 'react';

interface CheckRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  testId?: string;
}

/**
 * Onay kutulu satır. Gerçek `input` görünmez ve bütün satırı kaplar: dokunma hedefi satırın tamamıdır
 * (≥ 44 px), görünen kutu yalnızca durumu gösterir.
 */
export function CheckRow({ checked, onChange, children, testId }: CheckRowProps) {
  return (
    <label className="relative flex min-h-11 items-center gap-3 text-[15px]">
      <input
        type="checkbox"
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        data-testid={testId}
      />
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center rounded-md border peer-focus-visible:outline-2 peer-focus-visible:outline-accent ${checked ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface-2'}`}
      >
        {checked && (
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5 6.5 12 13 4.5" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}
