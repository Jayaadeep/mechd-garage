import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'ember'
  | 'plasma'
  | 'secondary'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--mf-text)] text-[var(--mf-void)] hover:opacity-90 border border-transparent shadow-[var(--mf-shadow-sm)]',
  ember:
    'bg-gradient-to-r from-[#f97316] to-[#f59e0b] text-slate-950 font-semibold border border-amber-300/30 shadow-[0_0_20px_-4px_var(--mf-ember-glow)] hover:brightness-110',
  plasma:
    'bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/35 hover:bg-[#38bdf8]/25 shadow-[0_0_18px_-4px_var(--mf-plasma-glow)]',
  secondary:
    'bg-[var(--mf-bg-2)] text-[var(--mf-text)] border border-[var(--mf-border-strong)] hover:bg-[var(--mf-bg-3)]',
  ghost:
    'bg-transparent text-[var(--mf-text-muted)] border border-transparent hover:bg-[var(--mf-bg-2)] hover:text-[var(--mf-text)]',
  danger:
    'bg-red-500/15 text-red-400 border border-red-500/35 hover:bg-red-500/25',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1.5 rounded-[var(--mf-radius-sm)]',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-[var(--mf-radius-md)]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[var(--mf-radius-md)]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 ease-[var(--mf-ease-expo)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
}
