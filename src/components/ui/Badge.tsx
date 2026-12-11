import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'ember' | 'plasma' | 'success' | 'warning' | 'danger';

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: 'border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)]',
  ember: 'border-[#f97316]/35 bg-[#f97316]/12 text-[#fb923c]',
  plasma: 'border-[#38bdf8]/35 bg-[#38bdf8]/12 text-[#38bdf8]',
  success: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400',
  warning: 'border-amber-500/35 bg-amber-500/12 text-amber-400',
  danger: 'border-red-500/35 bg-red-500/12 text-red-400',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  pulse = false,
  className = '',
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${TONE_MAP[tone]} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full bg-current ${
            pulse ? 'animate-pulse' : ''
          }`}
        />
      )}
      {children}
    </span>
  );
}
