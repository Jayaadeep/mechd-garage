import type { ReactNode } from 'react';
import { motion } from 'motion/react';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  layoutId = 'mf-tabs',
  className = '',
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 border-b border-[var(--mf-border)] ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium transition-colors cursor-pointer ${
              active
                ? 'text-[var(--mf-text)]'
                : 'text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-[var(--mf-plasma)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
