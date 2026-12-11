import type { ReactNode } from 'react';
import { motion } from 'motion/react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  accent?: 'neutral' | 'ember' | 'plasma';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  accent = 'neutral',
  className = '',
}: SegmentedControlProps<T>) {
  const pillColor =
    accent === 'ember'
      ? 'bg-gradient-to-r from-[#f97316] to-[#f59e0b] text-slate-950'
      : accent === 'plasma'
        ? 'bg-[#38bdf8] text-slate-950'
        : 'bg-[var(--mf-bg-3)] text-[var(--mf-text)] border border-[var(--mf-border-strong)]';

  const pad = size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]';

  return (
    <div
      role="radiogroup"
      className={`inline-flex items-center gap-0.5 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] p-0.5 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.id)}
            className={`relative flex items-center justify-center gap-1.5 rounded-[calc(var(--mf-radius-md)-3px)] font-medium transition-colors duration-150 cursor-pointer ${pad} ${
              active
                ? accent === 'neutral'
                  ? 'text-[var(--mf-text)]'
                  : 'text-slate-950 font-semibold'
                : 'text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className={`absolute inset-0 rounded-[calc(var(--mf-radius-md)-3px)] ${pillColor}`}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
              {opt.icon}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
