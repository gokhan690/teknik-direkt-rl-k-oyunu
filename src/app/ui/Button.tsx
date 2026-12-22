import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
}

const variants: Record<Variant, string> = {
  primary: 'border border-white/30 bg-cta text-on-cta active:bg-cta-strong font-semibold',
  secondary: 'bg-surface-2 text-ink border border-line active:bg-line',
  ghost: 'text-ink active:bg-surface-2',
  danger: 'bg-surface-2 text-danger border border-line active:bg-line',
};

/** Dokunma hedefi her zaman en az 44 px yüksekliğindedir. */
export function Button({ variant = 'secondary', block = false, className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-base transition-colors disabled:opacity-50 ${variants[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    />
  );
}
