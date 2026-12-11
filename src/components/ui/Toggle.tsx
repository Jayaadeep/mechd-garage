import { motion } from 'motion/react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  accent?: 'ember' | 'plasma';
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  accent = 'plasma',
}: ToggleProps) {
  const activeBg =
    accent === 'ember' ? 'bg-[#f97316]' : 'bg-[#38bdf8]';

  return (
    <div className="flex items-center justify-between gap-3">
      {(label || description) && (
        <div className="min-w-0">
          {label && (
            <div className="text-[12px] font-medium text-[var(--mf-text)]">{label}</div>
          )}
          {description && (
            <div className="text-[11px] text-[var(--mf-text-muted)]">{description}</div>
          )}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? 'Toggle switch'}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 ${
          checked
            ? `${activeBg} border-transparent`
            : 'border-[var(--mf-border-strong)] bg-[var(--mf-bg-3)]'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 34 }}
          className={`h-3.5 w-3.5 rounded-full bg-white shadow-xs ${
            checked ? 'ml-auto' : 'mr-auto'
          }`}
        />
      </button>
    </div>
  );
}
