interface TabsProps<T extends string> {
  value: T;
  options: readonly { value: T; label: string; badge?: number }[];
  onChange: (value: T) => void;
  label: string;
}

/** Ekran içi sekmeler (en çok 5): genişlik ada göre paylaşılır, 4 ve üzerinde yazı 13 px; yatay kaydırma yok. */
export function Tabs<T extends string>({ value, options, onChange, label }: TabsProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={`flex shrink-0 border-b border-line bg-surface ${options.length >= 4 ? 'px-1 text-[13px]' : 'gap-1 px-2 text-sm'}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            data-testid={`tab-${option.value}`}
            className={`relative flex min-h-11 min-w-0 flex-auto items-center justify-center gap-1 px-0.5 ${active ? 'font-semibold text-accent' : 'text-muted'}`}
          >
            <span className="truncate">{option.label}</span>
            {option.badge !== undefined && option.badge > 0 && (
              <span className="min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-bold text-bg">{option.badge}</span>
            )}
            {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded bg-accent" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

interface SegmentProps<T extends string | number> {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  testId?: string;
}

/** Tek satırlık seçim düğmeleri (1–5 arası ayar, sütun seti…). */
export function Segment<T extends string | number>({ value, options, onChange, label, testId }: SegmentProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl bg-surface-2 p-1" data-testid={testId}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-11 min-w-11 flex-auto rounded-lg px-0.5 text-[13px] ${active ? 'bg-accent font-semibold text-on-accent' : 'text-ink active:bg-line'}`}
          >
            <span className="block truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
