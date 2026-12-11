import type { ReactNode } from 'react';

export function Kbd({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={`inline-flex min-w-[20px] items-center justify-center rounded border border-[var(--mf-border-strong)] bg-[var(--mf-bg-2)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--mf-text-muted)] shadow-[0_1px_0_rgba(255,255,255,0.06)] ${className}`}
    >
      {children}
    </kbd>
  );
}
