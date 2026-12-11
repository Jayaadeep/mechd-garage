import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Tooltip } from './Tooltip';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  accent?: 'neutral' | 'ember' | 'plasma';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function IconButton({
  label,
  active = false,
  accent = 'neutral',
  size = 'md',
  className = '',
  children,
  ...rest
}: IconButtonProps) {
  const activeStyle =
    accent === 'ember'
      ? 'border-[#f97316]/50 bg-[#f97316]/15 text-[#fb923c]'
      : accent === 'plasma'
        ? 'border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#38bdf8]'
        : 'border-[var(--mf-border-strong)] bg-[var(--mf-bg-3)] text-[var(--mf-text)]';

  const sizeClass = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';

  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        className={`inline-flex items-center justify-center rounded-[var(--mf-radius-sm)] border transition-all duration-200 cursor-pointer active:scale-95 ${sizeClass} ${
          active
            ? activeStyle
            : 'border-[var(--mf-border)] bg-[var(--mf-bg-2)]/80 text-[var(--mf-text-muted)] hover:border-[var(--mf-border-strong)] hover:text-[var(--mf-text)]'
        } ${className}`}
        {...rest}
      >
        {children}
      </button>
    </Tooltip>
  );
}
